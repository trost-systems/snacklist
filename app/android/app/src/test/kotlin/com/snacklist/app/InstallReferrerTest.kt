package com.snacklist.app

import java.io.ByteArrayOutputStream
import java.io.File
import java.io.PrintStream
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
        val marker = File(folder.root, "read")
        assertNull(readOnce(marker, { marker.exists() }) { error("unexpected read") })
        assertFalse(marker.exists())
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
            assertEquals("private", readOnce(marker, { false }) { reads++; "private" })
            assertNull(readOnce(marker, { false }) { reads++; "duplicate" })
            assertNull(readOnce(File(folder.root, "failure"), { false }) { error("private") })
        } finally {
            System.setOut(out)
            System.setErr(err)
        }
        assertEquals(1, reads)
        assertEquals("", marker.readText())
        assertEquals("", output.toString())
    }
}
