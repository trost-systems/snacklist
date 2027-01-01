package com.snacklist.app

import android.content.Context
import android.os.Handler
import android.os.Looper
import com.android.installreferrer.api.InstallReferrerClient
import com.android.installreferrer.api.InstallReferrerStateListener
import com.posthog.PostHog
import com.posthog.PostHogEvent
import com.posthog.flutter.PosthogFlutterPlugin
import io.flutter.plugin.common.BinaryMessenger
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel
import java.io.File
import java.util.concurrent.Executor
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicReference

// Serialize claims across engines, including a cancellation racing file creation.
private val worker = Executors.newSingleThreadExecutor()

// Main-looper confined, like the channel handlers. A new engine may load a
// stored yes, but withdrawal fences even engines created during the disk write.
// Only an explicit yes can join the new generation.
internal class ReferrerConsent {
    private var generation: Any? = Any()
    private val pending = mutableSetOf<Engine>()

    private var delivery: Engine? = null

    inner class Engine(private val stopRead: () -> Unit) {
        private var token = generation

        // The channel runs on main. Consume the grant and enter the SDK
        // synchronously, so no engine can withdraw between those steps.
        fun capture(deliver: () -> Unit) {
            if (delivery !== this) return
            delivery = null
            deliver()
        }

        fun cancel() {
            if (delivery === this) delivery = null
            if (this in pending) stopRead()
        }

        fun grant() {
            if (generation == null) generation = Any()
            token = generation
        }

        fun begin(): Boolean = token != null && token === generation && pending.add(this)

        fun finish(delivered: Boolean) {
            if (pending.remove(this) && delivered) delivery = this
        }

        fun withdraw() {
            generation = null
            delivery?.cancel()
            pending.toList().forEach { it.cancel() }
        }
    }
}

private const val EVENT = "install_attribution"

// Native capture skips Dart beforeSend. Keep only the map Dart checked,
// dropping SDK additions such as the current screen.
internal fun attributionProperties(event: PostHogEvent): PostHogEvent? {
    if (event.event != EVENT) return event
    val checked = event.properties?.get(EVENT) as? Map<*, *> ?: return null
    return event.copy(properties = checked.entries.associateTo(mutableMapOf()) {
        it.key as String to checkNotNull(it.value)
    })
}

internal class InstallReferrer(private val context: Context, messenger: BinaryMessenger) {
    private companion object {
        private val consent = ReferrerConsent()

        init {
            PosthogFlutterPlugin.addBeforeSend(::attributionProperties)
        }
    }

    private val channel = MethodChannel(messenger, "familygroceries/install_referrer")
    private val main = Handler(Looper.getMainLooper())
    private var pending: Request? = null

    private val engine = consent.Engine { pending?.finish(null) }

    private val play = PlayQueue(worker) { check(main.post(it)) }

    init {
        channel.setMethodCallHandler(ReferrerHandler(engine, ::read, ::capture, play))
    }

    private fun read(result: MethodChannel.Result) {
        pending?.finish(null)
        if (!engine.begin()) {
            result.success(null)
            return
        }
        val request = Request(result)
        pending = request
        request.start()
    }

    private fun capture(call: MethodCall) {
        PostHog.capture(
            EVENT,
            distinctId = call.argument<String>("distinctId")!!,
            properties = mapOf(EVENT to call.argument<Map<String, Any>>("properties")!!),
        )
    }

    fun close() {
        channel.setMethodCallHandler(null)
        engine.cancel()
    }

    private inner class Request(private val result: MethodChannel.Result) {
        private val gate = ReadGate(play)
        private val timeout = Runnable { finish(null) }

        fun start() {
            main.postDelayed(timeout, 10_000L)
            gate.start(
                markerFile = { File(context.noBackupFilesDir, "install-referrer-read") },
                build = { InstallReferrerClient.newBuilder(context).build() },
                complete = ::finish,
            )
        }

        // All completion paths run on main. Late callbacks never reply twice.
        fun finish(raw: String?) {
            if (pending !== this) return
            gate.finish()
            engine.finish(delivered = raw != null)
            main.removeCallbacks(timeout)
            pending = null
            result.success(raw)
        }
    }
}

// Invalidate on Flutter's main queue immediately. A worker barrier before
// acknowledgement covers cancellation between a state check and a Play call.
// Neither thread waits for the other, even during synchronous SDK callbacks.
internal class PlayQueue(val worker: Executor, val main: Executor) {
    fun acknowledge(result: MethodChannel.Result) {
        worker.execute { main.execute { result.success(null) } }
    }
}

internal class ReferrerHandler(
    private val engine: ReferrerConsent.Engine,
    private val read: (MethodChannel.Result) -> Unit,
    private val capture: (MethodCall) -> Unit,
    private val play: PlayQueue,
) : MethodChannel.MethodCallHandler {
    override fun onMethodCall(call: MethodCall, result: MethodChannel.Result) {
        when (call.method) {
            "grant" -> engine.grant()
            "withdraw", "cancel" -> {
                if (call.method == "withdraw") engine.withdraw() else engine.cancel()
                return play.acknowledge(result)
            }
            "read" -> return read(result)
            "capture" -> engine.capture { capture(call) }
            else -> return result.notImplemented()
        }
        result.success(null)
    }
}

internal enum class ReadState { PENDING, CLAIMED, READING, FINISHED }

internal class ReadGate(private val play: PlayQueue) : InstallReferrerStateListener {
    val state = AtomicReference(ReadState.PENDING)

    // Only the serial worker touches the client, including teardown.
    private var client: InstallReferrerClient? = null
    private lateinit var marker: File
    private lateinit var complete: (String?) -> Unit

    fun start(markerFile: () -> File, build: () -> InstallReferrerClient, complete: (String?) -> Unit) {
        this.complete = complete
        play.worker.execute {
            try {
                marker = markerFile()
                if (marker.exists() || state.get() != ReadState.PENDING) {
                    play.main.execute { complete(null) }
                    return@execute
                }
                client = build()
                if (state.get() == ReadState.PENDING) client?.startConnection(this)
            } catch (_: Exception) {
                play.main.execute { complete(null) }
            }
        }
    }

    override fun onInstallReferrerSetupFinished(code: Int) {
        if (code != InstallReferrerClient.InstallReferrerResponse.OK) {
            play.main.execute { complete(null) }
            return
        }
        play.worker.execute {
            val raw = readOnce(marker, this) { client?.installReferrer?.installReferrer }
            play.main.execute { complete(raw) }
        }
    }

    override fun onInstallReferrerServiceDisconnected() {
        play.main.execute { complete(null) }
    }

    fun finish() {
        if (state.getAndSet(ReadState.FINISHED) == ReadState.FINISHED) return
        play.worker.execute {
            runCatching { client?.endConnection() }
            client = null
        }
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
                if (!state.compareAndSet(ReadState.CLAIMED, ReadState.READING)) return null
                started = true
                read().takeIf { state.get() == ReadState.READING }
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
