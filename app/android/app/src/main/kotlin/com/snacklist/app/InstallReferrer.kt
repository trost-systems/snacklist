package com.snacklist.app

import android.content.Context
import android.os.Handler
import android.os.Looper
import com.android.installreferrer.api.InstallReferrerClient
import com.android.installreferrer.api.InstallReferrerStateListener
import io.flutter.plugin.common.BinaryMessenger
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel
import java.io.File
import java.io.IOException
import java.util.concurrent.CompletableFuture
import java.util.concurrent.Executor
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference
import okhttp3.Call
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.RequestBody
import okio.BufferedSink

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
        private var body: AttributionBody? = null

        val canSend get() = delivery === this && body == null

        fun prepare(bytes: ByteArray, main: Executor): AttributionBody? {
            if (!canSend) return null
            return AttributionBody(bytes, main).also { body = it }
        }

        fun cancel() {
            if (delivery === this) delivery = null
            body?.cancel()
            body = null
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

// PostHog SDK capture can persist an event after beforeSend returns. Use a
// one-shot streaming body instead. Connect and wait for the response off main.
// Only the small, write-timeout-bounded flush shares a turn with the last
// consent check. The network thread never waits for main while main waits for it.
internal class AttributionBody(payload: ByteArray, private val main: Executor) : RequestBody() {
    private var bytes: ByteArray? = payload
    private val size = payload.size.toLong()

    private var call: Call? = null
    private var cancelled = false

    // Call creation runs off main and may finish after withdrawal.
    @Synchronized
    fun attach(next: Call): Boolean {
        if (cancelled) {
            next.cancel()
            return false
        }
        call = next
        return true
    }

    @Synchronized
    fun cancel() {
        cancelled = true
        bytes = null
        call?.cancel()
        call = null
    }

    @Synchronized
    fun complete() {
        bytes = null
        call = null
    }

    override fun contentType() = "application/json".toMediaType()
    override fun contentLength() = size
    override fun isOneShot() = true

    override fun writeTo(sink: BufferedSink) {
        val allowed = CompletableFuture<ByteArray?>()
        val flushed = CompletableFuture<Unit>()
        main.execute {
            val value = bytes
            bytes = null
            allowed.complete(value)
            if (value != null) flushed.join()
        }
        val value = allowed.join() ?: throw IOException("Attribution cancelled")
        try {
            sink.write(value).flush()
        } finally {
            flushed.complete(Unit)
        }
    }
}

internal class InstallReferrer(private val context: Context, messenger: BinaryMessenger) {
    private companion object {
        private val consent = ReferrerConsent()
        private val http by lazy {
            OkHttpClient.Builder()
                .followRedirects(false)
                .retryOnConnectionFailure(false)
                .writeTimeout(500, TimeUnit.MILLISECONDS)
                .callTimeout(10, TimeUnit.SECONDS)
                .build()
        }
    }

    private val channel = MethodChannel(messenger, "familygroceries/install_referrer")
    private val main = Handler(Looper.getMainLooper())
    private var pending: Request? = null

    private val engine = consent.Engine { pending?.finish(null) }

    private val onMain = Executor { check(main.post(it)) }

    init {
        channel.setMethodCallHandler(ReferrerHandler(engine, ::read, ::send))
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

    private fun send(call: MethodCall, result: MethodChannel.Result) {
        val body = engine.prepare(call.argument<ByteArray>("body")!!, onMain)
        if (body == null) {
            result.success(null)
            return
        }
        val endpoint = call.argument<String>("endpoint")!!
        CompletableFuture.runAsync {
            runCatching {
                val request = okhttp3.Request.Builder().url(endpoint).post(body).build()
                val post = http.newCall(request)
                if (body.attach(post)) post.execute().close()
            }
            main.post {
                body.complete()
                result.success(null)
            }
        }
    }

    fun close() {
        channel.setMethodCallHandler(null)
        engine.cancel()
    }

    private inner class Request(private val result: MethodChannel.Result) : InstallReferrerStateListener {
        private val gate = ReadGate(onMain)
        private lateinit var marker: File
        private var client: InstallReferrerClient? = null
        private val timeout = Runnable { finish(null) }

        fun start() {
            main.postDelayed(timeout, 10_000L)
            worker.execute {
                val needed = runCatching {
                    marker = File(context.noBackupFilesDir, "install-referrer-read")
                    !marker.exists()
                }.getOrDefault(false)
                main.post {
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
                main.post { finish(null) }
                return
            }
            worker.execute {
                val raw = readOnce(
                    marker,
                    gate,
                    read = { client?.installReferrer?.installReferrer },
                )
                main.post { finish(raw) }
            }
        }

        override fun onInstallReferrerServiceDisconnected() {
            main.post { finish(null) }
        }

        // All completion paths run on main. Late callbacks never reply twice.
        fun finish(raw: String?) {
            if (pending !== this) return
            gate.finish()
            engine.finish(delivered = raw != null)
            main.removeCallbacks(timeout)
            pending = null
            disconnect()
            result.success(raw)
        }

        private fun disconnect() {
            runCatching { client?.endConnection() }
            client = null
        }
    }
}

// Registered directly on Flutter's default (main) task queue. Never post
// cancellation to another looper behind a Play invocation already in flight.
internal class ReferrerHandler(
    private val engine: ReferrerConsent.Engine,
    private val read: (MethodChannel.Result) -> Unit,
    private val send: (MethodCall, MethodChannel.Result) -> Unit,
) : MethodChannel.MethodCallHandler {
    override fun onMethodCall(call: MethodCall, result: MethodChannel.Result) {
        when (call.method) {
            "grant" -> engine.grant()
            "withdraw" -> engine.withdraw()
            "cancel" -> engine.cancel()
            "current" -> return result.success(engine.canSend)
            "read" -> return read(result)
            "send" -> return send(call, result)
            else -> return result.notImplemented()
        }
        result.success(null)
    }
}

internal enum class ReadState { PENDING, CLAIMED, READING, FINISHED }

internal class ReadGate(val main: Executor) {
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
                // The final check and synchronous Play call run in one main looper turn.
                // Main-thread cancellation cannot interleave between them.
                CompletableFuture.supplyAsync({
                    if (!state.compareAndSet(ReadState.CLAIMED, ReadState.READING)) {
                        null
                    } else {
                        started = true
                        read().takeIf { state.get() == ReadState.READING }
                    }
                }, gate.main).join()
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
