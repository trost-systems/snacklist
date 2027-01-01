package com.snacklist.app

import android.content.Context
import android.os.Handler
import android.os.Looper
import com.android.installreferrer.api.InstallReferrerClient
import com.android.installreferrer.api.InstallReferrerStateListener
import io.flutter.plugin.common.BinaryMessenger
import io.flutter.plugin.common.MethodChannel
import java.io.File
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicReference
import java.util.concurrent.locks.ReentrantLock
import kotlin.concurrent.withLock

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
        private val gate = ReadGate()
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
            val finished = gate.tryFinish()
            main.removeCallbacks(timeout)
            pending = null
            if (finished) {
                disconnect()
                cancel?.success(null)
            } else {
                // The worker holds the gate. Defer disconnect and cancellation acknowledgement
                // behind it, but let the read time out without blocking main.
                worker.execute {
                    main.post {
                        disconnect()
                        cancel?.success(null)
                    }
                }
            }
            result.success(raw)
        }

        private fun disconnect() {
            runCatching { client?.endConnection() }
            client = null
        }
    }
}

internal enum class ReadState { PENDING, CLAIMED, READING, FINISHED }

internal class ReadGate {
    val state = AtomicReference(ReadState.PENDING)
    val lock = ReentrantLock()

    fun tryFinish(): Boolean {
        // Publish cancellation even if the worker holds the lock before the read.
        // The lock only tells main whether it is safe to disconnect immediately.
        state.set(ReadState.FINISHED)
        if (!lock.tryLock()) return false
        lock.unlock()
        return true
    }
}

// Claim only after setup succeeds. A Binder failure still counts as a read.
internal fun readOnce(
    marker: File,
    gate: ReadGate,
    afterClaim: () -> Unit = {},
    afterLock: () -> Unit = {},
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
                gate.lock.withLock {
                    afterLock()
                    if (!state.compareAndSet(ReadState.CLAIMED, ReadState.READING)) return null
                    started = state.get() == ReadState.READING
                    if (started) read() else null
                }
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
