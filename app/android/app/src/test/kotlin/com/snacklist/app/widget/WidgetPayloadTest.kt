package com.snacklist.app.widget

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class WidgetPayloadTest {
    private val colors = """{"paper": 1, "text": 2, "detail": 3, "cover": 4,
        "onCover": 5, "action": 6, "onAction": 7, "highlight": 8, "success": 9, "boundary": 16777215}"""

    @Test
    fun acceptsCompleteMarketColorsWithoutChangingTheListOrSession() {
        val market = """"market": {"light": $colors, "dark": $colors}"""
        val ready = """{"version": 1, "state": "ready", "open": 1,
            "items": [{"name": "Milch"}], $market}"""
        assertEquals(WidgetPayload.Ready(1, listOf(WidgetItem("Milch", null, null))), WidgetPayload.parse(ready))
        val palette = WidgetMarket.parse(ready)
        assertNotNull(palette)
        assertEquals(1, palette?.light?.paper)
        assertEquals(16777215, palette?.dark?.boundary)
        for (state in listOf("signedOut", "noHousehold")) {
            assertNotNull(WidgetMarket.parse("""{"version": 1, "state": "$state", $market}"""))
        }
    }

    @Test
    fun ignoresBadMarketWithoutDiscardingTheList() {
        val badPalettes = listOf(
            "null", "{}", "[]", "\"unknown\"",
            """{"light": $colors}""",
            """{"light": $colors, "dark": {}}""",
            """{"light": ${colors.replace("\"paper\": 1", "\"paper\": -1")}, "dark": $colors}""",
            """{"light": ${colors.replace("\"paper\": 1", "\"paper\": 16777216")}, "dark": $colors}""",
            """{"light": ${colors.replace("\"paper\": 1", "\"paper\": 1.5")}, "dark": $colors}""",
            """{"light": ${colors.replace("\"paper\": 1", "\"paper\": \"1\"")}, "dark": $colors}""",
        )
        for (market in badPalettes) {
            val raw = """{"version": 1, "state": "ready", "open": 1,
                "items": [{"name": "Milch"}], "market": $market}"""
            assertNull("for $market", WidgetMarket.parse(raw))
            assertEquals(WidgetPayload.Ready(1, listOf(WidgetItem("Milch", null, null))), WidgetPayload.parse(raw))
        }
        assertNull(WidgetMarket.parse("""{"version": 2, "market": {"light": $colors, "dark": $colors}}"""))
        assertNull(WidgetMarket.parse("""{"version": 1, "state": "signedOut"}"""))
    }

    @Test
    fun readsTheContractsExample() {
        val raw = """
            {"version": 1, "state": "ready", "open": 9,
             "items": [
               {"name": "Hafermilch", "quantity": "2 l", "store": "Rewe"},
               {"name": "Äpfel", "quantity": null, "store": "Rewe"},
               {"name": "Brot", "quantity": null, "store": null}
             ],
             "updatedAt": "2026-11-01T21:30:00.000Z"}
        """
        assertEquals(
            WidgetPayload.Ready(
                open = 9,
                items = listOf(
                    WidgetItem("Hafermilch", "2 l", "Rewe"),
                    WidgetItem("Äpfel", null, "Rewe"),
                    WidgetItem("Brot", null, null),
                ),
            ),
            WidgetPayload.parse(raw),
        )
    }

    @Test
    fun readsTheSessionStates() {
        assertEquals(WidgetPayload.SignedOut, WidgetPayload.parse("""{"version": 1, "state": "signedOut"}"""))
        assertEquals(WidgetPayload.NoHousehold, WidgetPayload.parse("""{"version": 1, "state": "noHousehold"}"""))
    }

    @Test
    fun anEmptyListIsReadyWithNothingOpen() {
        assertEquals(
            WidgetPayload.Ready(0, emptyList()),
            WidgetPayload.parse("""{"version": 1, "state": "ready", "open": 0, "items": []}"""),
        )
    }

    @Test
    fun asksToOpenTheAppForAnythingElse() {
        listOf(
            null,
            "",
            "not json",
            "[]",
            """{"version": 2, "state": "ready", "open": 1, "items": []}""",
            """{"state": "signedOut"}""",
            """{"version": 1, "state": "somethingNew"}""",
            """{"version": 1, "state": "ready", "items": []}""",
            """{"version": 1, "state": "ready", "open": 1, "items": [{"quantity": "1"}]}""",
        ).forEach { assertEquals("for $it", WidgetPayload.NoData, WidgetPayload.parse(it)) }
    }

    @Test
    fun aStoresPillSitsOnTheFirstRowOfEachRun() {
        val items = listOf(
            WidgetItem("Hafermilch", "2 l", "Rewe"),
            WidgetItem("Äpfel", null, "Rewe"),
            WidgetItem("Zahnpasta", null, "dm"),
            WidgetItem("Brot", null, null),
            WidgetItem("Seife", null, "dm"),
        )
        assertEquals(
            listOf(true, false, true, false, true),
            widgetRows(items, 5).map { it.showsStore },
        )
    }

    @Test
    fun showsAtMostTheRowsThatFit() {
        val items = List(6) { WidgetItem("Item $it", null, null) }
        assertEquals(3, widgetRows(items, 3).size)
        assertEquals(6, widgetRows(items, 10).size)
    }

    @Test
    fun marketReservesTheActionAndRowsShrinkWithLargerText() {
        assertEquals(1, marketRowBudget(94f, true, 1f))
        assertEquals(0, marketRowBudget(94f, true, 2f))
        assertEquals(1, marketRowBudget(110f, false, 1f))
        assertEquals(1, marketRowBudget(110f, true, 1f))
        assertEquals(3, marketRowBudget(160f, true, 1f))
        assertEquals(5, marketRowBudget(210f, true, 1f))
        assertEquals(2, marketRowBudget(160f, true, 1.3f))
        assertEquals(0, marketRowBudget(110f, false, 2f))
        assertEquals(1, marketRowBudget(160f, false, 2f))
        assertEquals(3, marketRowBudget(210f, true, 2f))
    }
}
