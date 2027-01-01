package com.snacklist.app

import com.android.installreferrer.api.InstallReferrerClient
import com.android.installreferrer.api.InstallReferrerStateListener
import com.posthog.PostHogEvent
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.PrintStream
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

class InstallReferrerTest {
    @get:Rule val folder = TemporaryFolder()

    private val direct = PlayQueue({ it.run() }, { it.run() })
    private fun directGate() = ReadGate(direct)

    private fun notifyEngine(
        engine: ReferrerConsent.Engine,
        method: String,
        play: PlayQueue = direct,
        onReply: () -> Unit = {},
    ) {
        val handler = ReferrerHandler(engine, { error("read") }, { error("capture") }, play)
        val caller = Thread.currentThread()
        var replied = false
        handler.onMethodCall(MethodCall(method, null), object : MethodChannel.Result {
            override fun success(result: Any?) {
                assertEquals(caller, Thread.currentThread())
                replied = true
                onReply()
            }
            override fun error(code: String, message: String?, details: Any?) = error(code)
            override fun notImplemented() = error(method)
        })
        assertEquals(play === direct, replied)
    }

    @Test
    fun nativeHookKeepsOnlyCheckedProperties() {
        val checked = mapOf("utm_source" to "x", "install_id" to "id")
        val event = PostHogEvent("install_attribution", "user", mutableMapOf(
            "install_attribution" to checked,
            "\$screen_name" to "private",
        ))
        assertEquals(checked, attributionProperties(event)?.properties)
        assertNull(attributionProperties(event.copy(properties = null)))
        val ordinary = event.copy(event = "first_open")
        assertEquals(ordinary, attributionProperties(ordinary))
    }

    @Test
    fun playRunsOffMainAndCancellationFencesTheReply() {
        for (method in listOf("read", "cancel", "withdraw")) {
            val main = LinkedBlockingQueue<Runnable>()
            val caller = Thread.currentThread()
            val worker = Executors.newSingleThreadExecutor()
            val play = PlayQueue(worker) { main.add(it) }
            val gate = ReadGate(play)
            val marker = File(folder.root, method)
            val building = CountDownLatch(1)
            val resume = CountDownLatch(1)
            val calls = mutableListOf<String>()
            fun record(name: String) {
                assertFalse(caller === Thread.currentThread())
                calls.add(name)
            }
            val client = object : InstallReferrerClient() {
                override fun isReady() = true
                override fun startConnection(listener: InstallReferrerStateListener) {
                    record("connect")
                    listener.onInstallReferrerSetupFinished(InstallReferrerClient.InstallReferrerResponse.OK)
                }
                override fun getInstallReferrer(): Nothing {
                    record("read")
                    error("Binder failure")
                }
                override fun endConnection() {
                    record("close")
                    error("already disconnected")
                }
            }
            try {
                val reader = ReferrerConsent().Engine { gate.finish() }
                assertTrue(reader.begin())
                var replies = 0
                gate.start({ marker }, {
                    record("build")
                    building.countDown()
                    check(resume.await(5, TimeUnit.SECONDS))
                    client
                }) {
                    assertEquals(caller, Thread.currentThread())
                    assertNull(it)
                    gate.finish()
                    replies++
                }
                assertTrue(building.await(5, TimeUnit.SECONDS))
                if (method != "read") {
                    notifyEngine(reader, method, play) { replies++ }
                    assertEquals(ReadState.FINISHED, gate.state.get())
                    assertTrue(main.isEmpty())
                }
                resume.countDown()
                checkNotNull(main.poll(5, TimeUnit.SECONDS)).run()
                assertEquals(1, replies)
                gate.finish()
                worker.submit {}.get(5, TimeUnit.SECONDS)
                assertTrue(main.isEmpty())
                val expected = if (method == "read") listOf("build", "connect", "read", "close")
                    else listOf("build", "close")
                assertEquals(expected, calls)
                assertEquals(method == "read", marker.exists())
            } finally {
                resume.countDown()
                worker.shutdownNow()
            }
        }
    }

    @Test
    fun captureIsSynchronousOnceAndCannotOutliveCancelOrWithdrawal() {
        for (method in listOf("cancel", "withdraw", "unrelated cancel")) {
            val consent = ReferrerConsent()
            val reader = consent.Engine {}
            val idle = consent.Engine {}
            assertTrue(reader.begin())
            reader.finish(delivered = true)
            when (method) {
                "cancel" -> notifyEngine(reader, "cancel")
                "withdraw" -> notifyEngine(idle, "withdraw")
                else -> notifyEngine(idle, "cancel")
            }
            notifyEngine(reader, "grant")
            val caller = Thread.currentThread()
            var captures = 0
            repeat(2) {
                reader.capture {
                    assertEquals(caller, Thread.currentThread())
                    captures++
                }
            }
            assertEquals(if (method == "unrelated cancel") 1 else 0, captures)
        }
    }

    @Test
    fun idleEngineWithdrawsAfterAnotherEngineClaims() {
        val consent = ReferrerConsent()
        val gate = directGate()
        val marker = File(folder.root, "read")
        lateinit var reader: ReferrerConsent.Engine
        reader = consent.Engine {
            gate.finish()
            reader.finish(delivered = false)
        }
        val idle = consent.Engine { error("no pending request") }
        assertTrue(reader.begin())
        val withdraw = {
            assertEquals(ReadState.CLAIMED, gate.state.get())
            notifyEngine(idle, "withdraw")
        }
        assertNull(readOnce(marker, gate, withdraw) { throw AssertionError("read after withdrawal") })
        assertFalse(marker.exists())
        assertFalse(reader.begin())
        assertFalse(consent.Engine {}.begin())
        idle.grant()
        assertFalse(reader.begin())
        assertTrue(idle.begin())
        assertEquals("retry", readOnce(marker, directGate()) { "retry" })
    }

    @Test
    fun cancellationDuringClaimLeavesNoMarkerOrRead() {
        val gate = directGate()
        val marker = object : File(folder.root, "read") {
            override fun createNewFile(): Boolean {
                // Withdraw after the initial check and file creation, just before the Binder claim.
                check(super.createNewFile())
                assertEquals(ReadState.PENDING, gate.state.get())
                gate.finish()
                return true
            }
        }
        var reads = 0
        assertNull(readOnce(marker, gate) { reads++; "unexpected" })
        assertEquals(ReadState.FINISHED, gate.state.get())
        assertEquals(0, reads)
        assertFalse(marker.exists())
        assertEquals("retry", readOnce(File(folder.root, "read"), directGate()) { "retry" })
    }

    @Test
    fun cancellationAfterClaimReleasesMarkerWithoutReading() {
        val marker = File(folder.root, "read")
        val gate = directGate()
        val cancel = {
            assertEquals(ReadState.CLAIMED, gate.state.get())
            gate.finish()
        }
        assertNull(readOnce(marker, gate, cancel) { throw AssertionError("read after cancellation") })
        assertEquals(ReadState.FINISHED, gate.state.get())
        assertFalse(marker.exists())
        assertEquals("retry", readOnce(marker, directGate()) { "retry" })
    }

    @Test
    fun failedDeletionAfterLostClaimAllowsOneRetry() {
        val gate = directGate()
        val marker = object : File(folder.root, "read") {
            override fun createNewFile(): Boolean {
                check(super.createNewFile())
                gate.finish()
                return true
            }
            override fun delete() = false
        }
        assertNull(readOnce(marker, gate) { throw AssertionError("read after cancellation") })
        val retry = File(folder.root, "read")
        assertEquals("retry", readOnce(retry, directGate()) { "retry" })
        assertNull(readOnce(retry, directGate()) { throw AssertionError("duplicate") })
    }

    @Test
    fun withdrawalDuringReadKeepsMarker() {
        val gate = directGate()
        val marker = File(folder.root, "read")
        assertNull(readOnce(marker, gate) {
            assertEquals(ReadState.READING, gate.state.get())
            gate.finish()
            "private"
        })
        assertEquals(ReadState.FINISHED, gate.state.get())
        assertEquals("", marker.readText())
    }

    @Test
    fun returnsOnceWithoutReplayingStoringOrPrintingDetails() {
        val marker = File(folder.root, "read")
        val output = ByteArrayOutputStream()
        val out = System.out
        val err = System.err
        var reads = 0
        try {
            System.setOut(PrintStream(output))
            System.setErr(PrintStream(output))
            assertEquals("private", readOnce(marker, directGate()) { reads++; "private" })
            assertNull(readOnce(marker, directGate()) { reads++; "duplicate" })
            assertNull(readOnce(File(folder.root, "failure"), directGate()) { error("private") })
        } finally {
            System.setOut(out)
            System.setErr(err)
        }
        assertEquals(1, reads)
        assertEquals("", marker.readText())
        assertEquals("", output.toString())
    }
}
