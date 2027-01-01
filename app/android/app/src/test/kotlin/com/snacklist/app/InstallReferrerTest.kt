package com.snacklist.app

import java.io.ByteArrayOutputStream
import java.io.File
import java.io.PrintStream
import java.util.concurrent.FutureTask
import java.util.concurrent.TimeUnit
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

class InstallReferrerTest {
    @get:Rule val folder = TemporaryFolder()

    @Test
    fun cancellationDuringClaimLeavesNoMarkerOrRead() {
        val gate = ReadGate()
        val marker = object : File(folder.root, "read") {
            override fun createNewFile(): Boolean {
                // Withdraw after the initial check and file creation, just before the Binder claim.
                check(super.createNewFile())
                assertEquals(ReadState.PENDING, gate.state.get())
                check(gate.tryFinish())
                return true
            }
        }
        var reads = 0
        assertNull(readOnce(marker, gate) { reads++; "unexpected" })
        assertEquals(ReadState.FINISHED, gate.state.get())
        assertEquals(0, reads)
        assertFalse(marker.exists())
        assertEquals("retry", readOnce(File(folder.root, "read"), ReadGate()) { "retry" })
    }

    @Test
    fun cancellationAfterClaimReleasesMarkerWithoutReading() {
        val marker = File(folder.root, "read")
        val gate = ReadGate()
        val cancel = {
            assertEquals(ReadState.CLAIMED, gate.state.get())
            check(gate.tryFinish())
        }
        assertNull(readOnce(marker, gate, cancel) { throw AssertionError("read after cancellation") })
        assertEquals(ReadState.FINISHED, gate.state.get())
        assertFalse(marker.exists())
        assertEquals("retry", readOnce(marker, ReadGate()) { "retry" })
    }

    @Test
    fun cancellationUnderFinalLockReleasesMarkerWithoutReading() {
        val marker = File(folder.root, "read")
        val gate = ReadGate()
        val cancel = {
            check(gate.lock.isHeldByCurrentThread)
            val finish = FutureTask { gate.tryFinish() }
            Thread(finish).start()
            assertFalse(finish.get(5, TimeUnit.SECONDS))
        }
        assertNull(readOnce(marker, gate, afterLock = cancel) {
            throw AssertionError("read after cancellation")
        })
        assertEquals(ReadState.FINISHED, gate.state.get())
        assertFalse(marker.exists())
        assertEquals("retry", readOnce(marker, ReadGate()) { "retry" })
    }

    @Test
    fun failedDeletionAfterLostClaimAllowsOneRetry() {
        val gate = ReadGate()
        val marker = object : File(folder.root, "read") {
            override fun createNewFile(): Boolean {
                check(super.createNewFile())
                check(gate.tryFinish())
                return true
            }
            override fun delete() = false
        }
        assertNull(readOnce(marker, gate) { throw AssertionError("read after cancellation") })
        val retry = File(folder.root, "read")
        assertEquals("retry", readOnce(retry, ReadGate()) { "retry" })
        assertNull(readOnce(retry, ReadGate()) { throw AssertionError("duplicate") })
    }

    @Test
    fun withdrawalDuringReadKeepsMarker() {
        val gate = ReadGate()
        val marker = File(folder.root, "read")
        readOnce(marker, gate) {
            assertEquals(ReadState.READING, gate.state.get())
            val cancel = FutureTask { gate.tryFinish() }
            Thread(cancel).start()
            assertFalse(cancel.get(5, TimeUnit.SECONDS))
            "private"
        }
        check(gate.tryFinish())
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
            assertEquals("private", readOnce(marker, ReadGate()) { reads++; "private" })
            assertNull(readOnce(marker, ReadGate()) { reads++; "duplicate" })
            assertNull(readOnce(File(folder.root, "failure"), ReadGate()) { error("private") })
        } finally {
            System.setOut(out)
            System.setErr(err)
        }
        assertEquals(1, reads)
        assertEquals("", marker.readText())
        assertEquals("", output.toString())
    }
}
