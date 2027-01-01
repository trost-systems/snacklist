package com.snacklist.app

import android.content.Context
import android.os.Handler
import android.os.Looper
import com.android.installreferrer.api.InstallReferrerClient
import com.android.installreferrer.api.InstallReferrerStateListener
import io.flutter.plugin.common.BinaryMessenger
import io.flutter.plugin.common.MethodChannel
import java.io.File
import java.util.concurrent.CompletableFuture
import java.util.concurrent.Executor
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicReference

// Serialize claims across engines, including a cancellation racing file creation.
private val worker = Executors.newSingleThreadExecutor()

internal class InstallReferrer(private val context: Context, messenger: BinaryMessenger) {
    private val channel = MethodChannel(messenger, "familygroceries/install_referrer")
    private val main = Handler(Looper.getMainLooper())
    private var pending: Request? = null

    init {
        channel.setMethodCallHandler { call, result ->
            when (call.method) {
                "read" -> {
                    pending?.finish(null)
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
    }

    fun close() {
        channel.setMethodCallHandler(null)
        pending?.finish(null)
    }

    private inner class Request(private val result: MethodChannel.Result) : InstallReferrerStateListener {
        private val gate = ReadGate { check(main.post(it)) }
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
        fun finish(raw: String?, cancel: MethodChannel.Result? = null) {
            if (pending !== this) return
            val reading = gate.finish() == ReadState.READING
            main.removeCallbacks(timeout)
            pending = null
            fun complete() {
                disconnect()
                cancel?.success(null)
            }
            // Never race endConnection against an in-flight Binder call. Timeout
            // still completes the Flutter read immediately, even if Play stalls.
            if (reading) worker.execute { main.post { complete() } } else complete()
            result.success(raw)
        }

        private fun disconnect() {
            runCatching { client?.endConnection() }
            client = null
        }
    }
}

internal enum class ReadState { PENDING, CLAIMED, READING, FINISHED }

internal class ReadGate(val main: Executor) {
    val state = AtomicReference(ReadState.PENDING)

    fun finish(): ReadState = state.getAndSet(ReadState.FINISHED)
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
                // Drain cancellations already queued on main. Only the worker waits,
                // and only the worker calls Play. Never put the response in a future.
                CompletableFuture.runAsync({}, gate.main).join()
                if (!state.compareAndSet(ReadState.CLAIMED, ReadState.READING)) return null
                if (state.get() != ReadState.READING) return null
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
