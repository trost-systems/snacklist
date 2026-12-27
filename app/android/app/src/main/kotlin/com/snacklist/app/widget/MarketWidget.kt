package com.snacklist.app.widget

import androidx.annotation.StringRes
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.GlanceModifier
import androidx.glance.LocalContext
import androidx.glance.LocalSize
import androidx.glance.action.clickable
import androidx.glance.appwidget.appWidgetBackground
import androidx.glance.appwidget.cornerRadius
import androidx.glance.background
import androidx.glance.color.ColorProvider
import androidx.glance.layout.Alignment
import androidx.glance.layout.Box
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.layout.width
import androidx.glance.semantics.contentDescription
import androidx.glance.semantics.semantics
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import com.snacklist.app.MainActivity
import com.snacklist.app.R
import es.antonborri.home_widget.actionStartActivity

/** Glance supplies the current appearance when the launcher renders the RemoteViews. */
private fun WidgetMarket.color(role: (WidgetMarketColors) -> Int) = ColorProvider(
    day = Color(0xff000000L or role(light).toLong()),
    night = Color(0xff000000L or role(dark).toLong()),
)

@Composable
internal fun MarketContent(payload: WidgetPayload, palette: WidgetMarket) {
    val context = LocalContext.current
    val size = LocalSize.current
    val medium = size.width >= MEDIUM_WIDTH
    val fontScale = context.resources.configuration.fontScale
    val largeText = fontScale > 1.3f
    Box(
        modifier = GlanceModifier.fillMaxSize()
            .appWidgetBackground()
            .background(palette.color { it.paper })
            .cornerRadius(android.R.dimen.system_app_widget_background_radius)
            .padding(12.dp)
            .clickable(actionStartActivity<MainActivity>(context, OPEN_URI)),
    ) {
        when (payload) {
            WidgetPayload.NoData -> MarketPrompt(R.string.widget_no_data, R.string.widget_market_open_short, palette, largeText)
            WidgetPayload.SignedOut -> MarketPrompt(R.string.widget_signed_out, R.string.widget_market_sign_in_short, palette, largeText)
            WidgetPayload.NoHousehold -> MarketPrompt(R.string.widget_market_no_list, R.string.widget_market_open_short, palette, largeText)
            is WidgetPayload.Ready -> {
                if (payload.open == 0) {
                    MarketDone(palette, medium, largeText)
                } else {
                    MarketList(payload, palette, medium, fontScale, size.height.value)
                }
            }
        }
    }
}

@Composable
private fun MarketPrompt(@StringRes message: Int, @StringRes short: Int, palette: WidgetMarket, largeText: Boolean) {
    val context = LocalContext.current
    Column(modifier = GlanceModifier.fillMaxSize(), verticalAlignment = Alignment.CenterVertically) {
        if (!largeText) {
            Text(
                context.getString(R.string.widget_label),
                style = TextStyle(color = palette.color { it.text }, fontSize = 16.sp, fontWeight = FontWeight.Bold),
                maxLines = 1,
            )
            Spacer(GlanceModifier.height(4.dp))
        }
        Text(context.getString(if (largeText) short else message), style = TextStyle(color = palette.color { it.text }, fontSize = 14.sp), maxLines = 4)
    }
}

@Composable
private fun MarketDone(palette: WidgetMarket, medium: Boolean, largeText: Boolean) {
    val context = LocalContext.current
    Row(modifier = GlanceModifier.fillMaxSize(), verticalAlignment = Alignment.CenterVertically) {
        Text(
            text = context.getString(R.string.widget_all_done),
            modifier = GlanceModifier.defaultWeight(),
            style = TextStyle(
                color = palette.color { it.success },
                fontSize = if (largeText && !medium) 13.sp else 15.sp,
                fontWeight = FontWeight.Bold,
            ),
            maxLines = 3,
        )
        if (medium) MarketAdd(palette, !largeText)
    }
}

@Composable
private fun MarketList(payload: WidgetPayload.Ready, palette: WidgetMarket, medium: Boolean, fontScale: Float, height: Float) {
    val context = LocalContext.current
    val largeText = fontScale > 1.3f
    val budget = marketRowBudget(height, medium, fontScale)
    val rows = widgetRows(payload.items, budget)
    Column(
        modifier = GlanceModifier.fillMaxSize(),
        verticalAlignment = if (rows.isEmpty()) Alignment.CenterVertically else Alignment.Top,
    ) {
        Row(
            modifier = GlanceModifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(modifier = GlanceModifier.defaultWeight()) {
                Text(
                    text = context.getString(R.string.widget_open_count, payload.open),
                    modifier = GlanceModifier.background(palette.color { it.cover })
                        .cornerRadius(12.dp)
                        .padding(horizontal = if (medium) 8.dp else 4.dp, vertical = 4.dp),
                    style = TextStyle(
                        color = palette.color { it.onCover },
                        fontSize = if (medium) 17.sp else 14.sp,
                        fontWeight = FontWeight.Bold,
                    ),
                    maxLines = if (largeText && !medium) 2 else 1,
                )
            }
            if (medium) MarketAdd(palette, !largeText)
        }
        rows.forEach { MarketItem(it, palette, medium && !largeText) }
        val more = payload.open - rows.size
        if (more > 0 && rows.size > 1 && !largeText) {
            Text(
                context.getString(R.string.widget_more, more),
                style = TextStyle(color = palette.color { it.detail }, fontSize = 12.sp),
                maxLines = 1,
            )
        }
    }
}

@Composable
private fun MarketAdd(palette: WidgetMarket, label: Boolean) {
    val context = LocalContext.current
    val add = context.getString(R.string.widget_add)
    val modifier = if (label) GlanceModifier.padding(horizontal = 12.dp) else GlanceModifier.width(48.dp)
    Box(
        modifier = modifier.height(48.dp)
            .background(palette.color { it.action })
            .cornerRadius(12.dp)
            .semantics { contentDescription = add }
            .clickable(actionStartActivity<MainActivity>(context, ADD_URI)),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = if (label) "+ $add" else "+",
            style = TextStyle(color = palette.color { it.onAction }, fontSize = 14.sp, fontWeight = FontWeight.Bold),
            maxLines = 2,
        )
    }
}

@Composable
private fun MarketItem(row: WidgetRow, palette: WidgetMarket, showStore: Boolean) {
    Row(modifier = GlanceModifier.fillMaxWidth().padding(vertical = 2.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(
            text = listOfNotNull(row.item.name, row.item.quantity).joinToString(" · "),
            modifier = GlanceModifier.defaultWeight(),
            style = TextStyle(color = palette.color { it.text }, fontSize = 14.sp),
            maxLines = 1,
        )
        val store = row.item.store
        if (showStore && row.showsStore && store != null) {
            Spacer(GlanceModifier.width(6.dp))
            Box(
                modifier = GlanceModifier.background(palette.color { it.highlight })
                    .cornerRadius(6.dp).padding(horizontal = 8.dp, vertical = 2.dp),
            ) {
                Text(store, style = TextStyle(color = palette.color { it.text }, fontSize = 11.sp), maxLines = 1)
            }
        }
    }
}
