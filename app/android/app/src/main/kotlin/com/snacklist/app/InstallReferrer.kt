package com.snacklist.app

import android.content.Context
import android.os.Handler
import android.os.HandlerThread
import android.os.Looper
import com.android.installreferrer.api.InstallReferrerClient
import com.android.installreferrer.api.InstallReferrerStateListener
import com.posthog.flutter.PosthogFlutterPlugin
import io.flutter.plugin.common.BinaryMessenger
import io.flutter.plugin.common.MethodChannel
import java.io.File
import java.util.concurrent.CompletableFuture
import java.util.concurrent.Executor
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicReference

// Serialize claims across engines, including a cancellation racing file creation.
private val worker = Executors.newSingleThreadExecutor()

// One background looper orders cancellation and Binder entry across engines.
// Keep the disk worker separate: it waits for this looper during a claim.
private val play by lazy {
    Handler(HandlerThread("InstallReferrer").apply { start() }.looper)
}

// Play-looper confined. A new engine may load a
// stored yes, but withdrawal fences even engines created during the disk write.
// Only an explicit yes can join the new generation.
internal class ReferrerConsent {
    private var generation: Any? = Any()
    private val pending = mutableSetOf<Engine>()

    // Play can return a value only once per installation. A later yes must
    // never revive that value while the SDK is building the event.
    @Volatile var canSend = false
        private set

    inner class Engine(private val cancel: () -> Unit) {
        private var token = generation

        fun grant() {
            if (generation == null) generation = Any()
            token = generation
        }

        fun begin(): Boolean = token != null && token === generation && pending.add(this)

        fun finish(delivered: Boolean) {
            if (pending.remove(this) && delivered) canSend = true
        }

        fun withdraw() {
            generation = null
            canSend = false
            pending.toList().forEach { it.cancel() }
        }
    }
}

internal class InstallReferrer(private val context: Context, messenger: BinaryMessenger) {
    private companion object {
        private val consent = ReferrerConsent().also { shared ->
            // PostHog builds asynchronously after Dart's last check. This native
            // hook runs at queue admission, after the Dart allowlist.
            PosthogFlutterPlugin.addBeforeSend { event ->
                event.takeUnless { it.event == "install_attribution" && !shared.canSend }
            }
        }
    }

    private val channel = MethodChannel(messenger, "familygroceries/install_referrer")
    private val main = Handler(Looper.getMainLooper())
    private var pending: Request? = null

    private lateinit var engine: ReferrerConsent.Engine

    init {
        play.post { engine = consent.Engine { pending?.finish(null) } }
        channel.setMethodCallHandler { call, result ->
            play.post { handle(call.method, result) }
        }
    }

    private fun handle(method: String, result: MethodChannel.Result) {
        when (method) {
            "grant" -> {
                engine.grant()
                result.success(null)
            }
            "withdraw" -> {
                engine.withdraw()
                result.success(null)
            }
            "current" -> result.success(consent.canSend)
            "read" -> {
                pending?.finish(null)
                if (!engine.begin()) {
                    result.success(null)
                    return
                }
                val request = Request(result)
                pending = request
                request.start()
            }
            "cancel" -> {
                val request = pending
                if (request == null) result.success(null) else request.finish(null, result)
            }
            else -> result.notImplemented()
        }
    }

    fun close() {
        channel.setMethodCallHandler(null)
        play.post { pending?.finish(null) }
    }

    private inner class Request(private val result: MethodChannel.Result) : InstallReferrerStateListener {
        private val gate = ReadGate { check(play.post(it)) }
        private lateinit var marker: File
        private var client: InstallReferrerClient? = null
        // The watchdog must still reply if Play blocks its own looper. It
        // never touches clients or consent state, and late replies are dropped.
        private val replied = AtomicBoolean()
        private val timeout = Runnable {
            if (replied.compareAndSet(false, true)) {
                gate.finish()
                result.success(null)
                play.post { finish(null) }
            }
        }

        fun start() {
            main.postDelayed(timeout, 10_000L)
            worker.execute {
                val needed = runCatching {
                    marker = File(context.noBackupFilesDir, "install-referrer-read")
                    !marker.exists()
                }.getOrDefault(false)
                play.post {
                    if (gate.state.get() == ReadState.PENDING && needed) {
                        try {
                            client = InstallReferrerClient.newBuilder(context).build()
                            client?.startConnection(this)
                        } catch (_: Exception) {
                            finish(null)
                        }
                    } else {
                        finish(null)
                    }
                }
            }
        }

        override fun onInstallReferrerSetupFinished(code: Int) {
            if (code != InstallReferrerClient.InstallReferrerResponse.OK) {
                play.post { finish(null) }
                return
            }
            worker.execute {
                val raw = readOnce(
                    marker,
                    gate,
                    read = { client?.installReferrer?.installReferrer },
                )
                play.post { finish(raw) }
            }
        }

        override fun onInstallReferrerServiceDisconnected() {
            play.post { finish(null) }
        }

        // The Play looper owns connection cleanup, including after a timeout.
        fun finish(raw: String?, cancel: MethodChannel.Result? = null) {
            if (pending !== this) return
            gate.finish()
            val deliver = replied.compareAndSet(false, true)
            engine.finish(delivered = deliver && raw != null)
            main.removeCallbacks(timeout)
            pending = null
            disconnect()
            cancel?.success(null)
            if (deliver) result.success(raw)
        }

        private fun disconnect() {
            runCatching { client?.endConnection() }
            client = null
        }
    }
}

internal enum class ReadState { PENDING, CLAIMED, READING, FINISHED }

internal class ReadGate(val dispatcher: Executor) {
    val state = AtomicReference(ReadState.PENDING)

    fun finish() {
        state.set(ReadState.FINISHED)
    }
}

// Claim only after setup succeeds. A Binder failure still counts as a read.
internal fun readOnce(
    marker: File,
    gate: ReadGate,
    afterClaim: () -> Unit = {},
    read: () -> String?,
): String? {
    return try {
        val state = gate.state
        if (state.get() != ReadState.PENDING || !marker.createNewFile()) {
            null
        } else {
            var started = false
            try {
                if (!state.compareAndSet(ReadState.PENDING, ReadState.CLAIMED)) return null
                afterClaim()
                // Only the serial worker waits, keeping retries behind marker cleanup.
                // The final check and synchronous Play call run in one background looper turn.
                // Channel cancellation cannot interleave between them.
                CompletableFuture.supplyAsync({
                    if (!state.compareAndSet(ReadState.CLAIMED, ReadState.READING)) {
                        null
                    } else {
                        started = true
                        read().takeIf { state.get() == ReadState.READING }
                    }
                }, gate.dispatcher).join()
            } finally {
                if (!started) releaseMarker(marker)
            }
        }
    } catch (_: Exception) {
        null
    }
}

private fun releaseMarker(marker: File) {
    // Only the serial worker touches this empty reservation. Move it out of the
    // way if unlink fails so the next eligible request can reserve the read.
    if (!marker.delete()) {
        marker.renameTo(File(marker.parentFile, "${marker.name}.cancelled"))
    }
}
