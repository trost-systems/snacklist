package com.snacklist.app

import java.io.ByteArrayOutputStream
import java.io.File
import java.io.PrintStream
import java.util.concurrent.FutureTask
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

    private fun directGate() = ReadGate { it.run() }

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
            idle.withdraw()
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
    fun withdrawalInvalidatesDeliveredValueEvenAfterAnotherYes() {
        val consent = ReferrerConsent()
        val reader = consent.Engine { error("already delivered") }
        val other = consent.Engine {}
        assertTrue(reader.begin())
        assertTrue(other.begin())
        other.finish(delivered = false) // Local close leaves the reader alone.
        reader.finish(delivered = true)
        assertTrue(consent.canSend)
        other.withdraw()
        assertFalse(consent.canSend)
        other.grant()
        assertFalse(consent.canSend)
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
    fun cancellationBeforeQueuedPlayInvocationReleasesMarkerWithoutReading() {
        val marker = File(folder.root, "read")
        val queue = LinkedBlockingQueue<Runnable>()
        val gate = ReadGate { queue.add(it) }
        var reads = 0
        val worker = FutureTask {
            readOnce(marker, gate) { reads++; "private" }
        }
        Thread(worker).apply { isDaemon = true }.start()
        // The worker has committed to dispatching the read. Process cancellation
        // on the same thread that will now run the queued Play invocation.
        val invoke = checkNotNull(queue.poll(5, TimeUnit.SECONDS))
        assertEquals(ReadState.CLAIMED, gate.state.get())
        gate.finish()
        invoke.run()
        assertNull(worker.get(5, TimeUnit.SECONDS))
        assertEquals(0, reads)
        assertEquals(ReadState.FINISHED, gate.state.get())
        assertFalse(marker.exists())

        // Retry on a dedicated dispatcher, never on the channel caller.
        val caller = Thread.currentThread()
        val dispatcher = Thread {
            checkNotNull(queue.poll(5, TimeUnit.SECONDS)).run()
        }.apply { isDaemon = true }
        val retry = FutureTask {
            readOnce(marker, ReadGate { queue.add(it) }) {
                assertEquals(dispatcher, Thread.currentThread())
                assertFalse(caller === Thread.currentThread())
                "retry"
            }
        }
        Thread(retry).apply { isDaemon = true }.start()
        dispatcher.start()
        assertEquals("retry", retry.get(5, TimeUnit.SECONDS))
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
