package com.snacklist.app

import java.io.ByteArrayOutputStream
import java.io.File
import java.io.PrintStream
import java.util.concurrent.atomic.AtomicReference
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
        val state = AtomicReference(ReadState.PENDING)
        val marker = object : File(folder.root, "read") {
            override fun createNewFile(): Boolean {
                // Withdraw after the initial check and file creation, just before the Binder claim.
                check(super.createNewFile())
                assertEquals(ReadState.PENDING, state.getAndSet(ReadState.FINISHED))
                return true
            }
        }
        var reads = 0
        assertNull(readOnce(marker, state) { reads++; "unexpected" })
        assertEquals(ReadState.FINISHED, state.get())
        assertEquals(0, reads)
        assertFalse(marker.exists())
        assertEquals("retry", readOnce(File(folder.root, "read"), AtomicReference(ReadState.PENDING)) { "retry" })
    }

    @Test
    fun cancellationAfterClaimReleasesMarkerWithoutReading() {
        val marker = File(folder.root, "read")
        val state = AtomicReference(ReadState.PENDING)
        val cancel = {
            assertEquals(ReadState.READING, state.getAndSet(ReadState.FINISHED))
        }
        assertNull(readOnce(marker, state, cancel) { throw AssertionError("read after cancellation") })
        assertEquals(ReadState.FINISHED, state.get())
        assertFalse(marker.exists())
        assertEquals("retry", readOnce(marker, AtomicReference(ReadState.PENDING)) { "retry" })
    }

    @Test
    fun failedDeletionAfterLostClaimAllowsOneRetry() {
        val state = AtomicReference(ReadState.PENDING)
        val marker = object : File(folder.root, "read") {
            override fun createNewFile(): Boolean {
                check(super.createNewFile())
                state.set(ReadState.FINISHED)
                return true
            }
            override fun delete() = false
        }
        assertNull(readOnce(marker, state) { throw AssertionError("read after cancellation") })
        val retry = File(folder.root, "read")
        assertEquals("retry", readOnce(retry, AtomicReference(ReadState.PENDING)) { "retry" })
        assertNull(readOnce(retry, AtomicReference(ReadState.PENDING)) { throw AssertionError("duplicate") })
    }

    @Test
    fun withdrawalDuringReadKeepsMarker() {
        val state = AtomicReference(ReadState.PENDING)
        val marker = File(folder.root, "read")
        readOnce(marker, state) {
            assertEquals(ReadState.READING, state.getAndSet(ReadState.FINISHED))
            "private"
        }
        assertEquals(ReadState.FINISHED, state.get())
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
            assertEquals("private", readOnce(marker, AtomicReference(ReadState.PENDING)) { reads++; "private" })
            assertNull(readOnce(marker, AtomicReference(ReadState.PENDING)) { reads++; "duplicate" })
            assertNull(readOnce(File(folder.root, "failure"), AtomicReference(ReadState.PENDING)) { error("private") })
        } finally {
            System.setOut(out)
            System.setErr(err)
        }
        assertEquals(1, reads)
        assertEquals("", marker.readText())
        assertEquals("", output.toString())
    }
}
