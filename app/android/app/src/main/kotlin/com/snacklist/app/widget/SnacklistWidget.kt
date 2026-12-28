package com.snacklist.app.widget

import android.content.Context
import android.net.Uri
import androidx.compose.ui.unit.DpSize
import androidx.compose.ui.unit.dp
import androidx.glance.GlanceId
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.SizeMode
import androidx.glance.appwidget.provideContent
import androidx.glance.currentState
import com.snacklist.app.R
import es.antonborri.home_widget.HomeWidgetGlanceState
import es.antonborri.home_widget.HomeWidgetGlanceStateDefinition

/** The links lib/home_widget/widget_launch.dart maps (docs/HOME_WIDGETS.md, "Taps"). */
internal val OPEN_URI = Uri.parse("snacklist-widget://open/?homeWidget")
internal val ADD_URI = Uri.parse("snacklist-widget://add/?homeWidget")

internal val MEDIUM_WIDTH = 250.dp

/** A host can reserve 8 dp on each edge of a 110 dp tall widget. Without
 * the short, wide size Android falls back to the narrowest view and loses Add. */
private val SIZES = setOf(110.dp, MEDIUM_WIDTH).flatMap { w ->
    listOf(110.dp, 160.dp, 210.dp).map { h -> DpSize(w, h) }
}.toSet() + DpSize(MEDIUM_WIDTH, 94.dp)

/**
 * Snacklist on the Android Home Screen: how many items are open and the next few. It draws only
 * what the app last wrote (WidgetPayload) and opens the app on a tap; it never changes the list.
 */
class SnacklistWidget : GlanceAppWidget() {
    override val stateDefinition = HomeWidgetGlanceStateDefinition()

    override val sizeMode = SizeMode.Responsive(SIZES)

    override val previewSizeMode = SizeMode.Responsive(SIZES)

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        provideContent {
            val preferences = currentState<HomeWidgetGlanceState>().preferences
            val payload = preferences.getString(WidgetPayload.KEY, null)
                ?: preferences.getString(WidgetPayload.LEGACY_KEY, null)
            val parsed = WidgetPayload.parse(payload)
            val market = WidgetMarket.parse(payload)
            MarketContent(parsed, market ?: pickle)
        }
    }

    /** The widget picker (Android 15+) shows a sample list, never the user's own. */
    override suspend fun providePreview(context: Context, widgetCategory: Int) {
        provideContent { MarketContent(previewPayload(context), pickle) }
    }
}

private fun previewPayload(context: Context): WidgetPayload {
    val names = context.resources.getStringArray(R.array.widget_preview_names)
    val quantities = context.resources.getStringArray(R.array.widget_preview_quantities)
    val stores = context.resources.getStringArray(R.array.widget_preview_stores)
    return WidgetPayload.Ready(
        open = 9,
        items = names.indices.map {
            WidgetItem(names[it], quantities[it].ifEmpty { null }, stores[it].ifEmpty { null })
        },
    )
}
