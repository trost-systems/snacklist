import SwiftUI
import WidgetKit

struct HomeWidgetView: View {
  let snapshot: ListSnapshot
  @Environment(\.widgetFamily) private var family
  @Environment(\.colorScheme) private var colorScheme

  private var medium: Bool { family == .systemMedium }

  var body: some View {
    content
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      .widgetURL(WidgetLinks.open)
      .containerBackground(for: .widget) {
        if let palette = palette { palette.color(palette.paper) } else { SnacklistColors.surface }
      }
  }

  private var palette: MarketPalette? {
    guard let theme = snapshot.market else { return nil }
    return colorScheme == .dark ? theme.dark : theme.light
  }

  @ViewBuilder private var content: some View {
    if let palette = palette {
      MarketContent(state: snapshot.state, palette: palette, medium: medium)
    } else {
      legacyContent
    }
  }

  @ViewBuilder private var legacyContent: some View {
    switch snapshot.state {
    case .ready(let open, _) where open == 0:
      AllDone(medium: medium)
    case .ready(let open, let items):
      OpenList(open: open, items: items, medium: medium)
    case .signedOut:
      Prompt(message: "Sign in to Snacklist")
    case .noHousehold:
      Prompt(message: "Set up your household in Snacklist")
    case .noData:
      Prompt(message: "Open Snacklist to see your list")
    }
  }
}

/// The focal number: the open count, large and heavy in brand, then the localized word muted.
private func openCount(_ open: Int, size: CGFloat) -> Text {
  var text = AttributedString(localized: "\(open) open")
  text.font = Font.system(size: size * 0.5, weight: .semibold)
  text.foregroundColor = SnacklistColors.textMuted
  if let number = text.range(of: String(open)) {
    text[number].font = Font.system(size: size, weight: .heavy)
    text[number].foregroundColor = SnacklistColors.brand
  }
  return Text(text)
}

private struct OpenList: View {
  let open: Int
  let items: [ListItem]
  let medium: Bool

  var body: some View {
    // The most rows that fit this device's widget height, footer included.
    let most = medium ? 5 : 3
    ViewThatFits(in: .vertical) {
      page(rows: most)
      page(rows: most - 1)
      page(rows: most - 2)
    }
  }

  private func page(rows limit: Int) -> some View {
    let rows = ListRow.rows(items, limit: limit)
    let more = open - rows.count
    return VStack(alignment: .leading, spacing: 0) {
      if medium {
        HStack(alignment: .center) {
          openCount(open, size: 26).lineLimit(1)
          Spacer(minLength: 8)
          Link(destination: WidgetLinks.add) { AddButton() }
        }
      } else {
        openCount(open, size: 34).lineLimit(1).minimumScaleFactor(0.6)
      }
      VStack(alignment: .leading, spacing: 3) {
        ForEach(rows) { row in
          Row(row: row, medium: medium)
        }
      }
      .padding(.top, medium ? 6 : 4)
      if more > 0 {
        Text("+\(more) more")
          .font(.system(size: 12, weight: .medium))
          .foregroundStyle(SnacklistColors.textMuted)
          .lineLimit(1)
          .padding(.top, 4)
      }
    }
  }
}

private struct Row: View {
  let row: ListRow
  let medium: Bool

  var body: some View {
    HStack(spacing: 6) {
      label
        .font(.system(size: medium ? 14 : 13, weight: .semibold))
        .lineLimit(1)
        // The pill comes first, but the name keeps room to read.
        .frame(minWidth: 96, alignment: .leading)
      Spacer(minLength: 0)
      if medium, let store = row.storePill {
        StorePill(name: store).layoutPriority(1)
      }
    }
    .frame(height: 18)
  }

  private var label: Text {
    let name = Text(row.item.name).foregroundStyle(SnacklistColors.text)
    guard let quantity = row.item.quantity, !quantity.isEmpty else { return name }
    return name
      + Text(verbatim: " \(quantity)")
      .fontWeight(.regular)
      .foregroundStyle(SnacklistColors.textMuted)
  }
}

/// Like the app's StoreBadge: the store's full name on a raised face with the navy contour.
private struct StorePill: View {
  let name: String

  var body: some View {
    HexPill(fill: SnacklistColors.surfaceRaised, height: 18, contour: 1.5) {
      Text(verbatim: name)
        .font(.system(size: 11, weight: .heavy))
        .foregroundStyle(SnacklistColors.text)
        .lineLimit(1)
        .truncationMode(.tail)
    }
  }
}

private struct AddButton: View {
  var body: some View {
    HexPill(fill: SnacklistColors.honey, height: 30) {
      HStack(spacing: 4) {
        Image(systemName: "plus").font(.system(size: 12, weight: .bold))
        Text("Add").font(.system(size: 13, weight: .bold)).lineLimit(1)
      }
      .foregroundStyle(SnacklistColors.onHoney)
    }
  }
}

private struct AllDone: View {
  let medium: Bool

  var body: some View {
    if medium {
      HStack(spacing: 12) {
        mark
        label
        Spacer(minLength: 8)
        Link(destination: WidgetLinks.add) { AddButton() }
      }
      .frame(maxHeight: .infinity)
    } else {
      VStack(spacing: 10) {
        mark
        label
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
  }

  /// A honey badge, pointed top and bottom like the app's hex tick.
  private var mark: some View {
    ZStack {
      Hex(orientation: .pointyTop).fill(SnacklistColors.honey)
      Hex(orientation: .pointyTop).strokeBorder(SnacklistColors.border, lineWidth: 2)
      Image(systemName: "checkmark")
        .font(.system(size: 18, weight: .heavy))
        .foregroundStyle(SnacklistColors.onHoney)
    }
    .frame(width: 40, height: 46)
  }

  private var label: some View {
    Text("All done")
      .font(.system(size: 16, weight: .bold))
      .foregroundStyle(SnacklistColors.text)
      .lineLimit(1)
  }
}

private struct Prompt: View {
  let message: LocalizedStringKey

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Text(verbatim: "Snacklist")
        .font(.system(size: 17, weight: .heavy))
        .foregroundStyle(SnacklistColors.brand)
      Text(message)
        .font(.system(size: 14, weight: .semibold))
        .foregroundStyle(SnacklistColors.text)
        .lineLimit(4)
        .minimumScaleFactor(0.8)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
  }
}

private extension MarketPalette {
  func color(_ rgb: Int) -> Color {
    Color(.sRGB, red: Double((rgb >> 16) & 255) / 255,
          green: Double((rgb >> 8) & 255) / 255, blue: Double(rgb & 255) / 255, opacity: 1)
  }
}

/// Market's paired rounded and tight corners, scaled for the widget's compact controls.
private let marketCorners = UnevenRoundedRectangle(
  topLeadingRadius: 12, bottomLeadingRadius: 5,
  bottomTrailingRadius: 12, topTrailingRadius: 5
)

private struct MarketContent: View {
  let state: ListSnapshot.State
  let palette: MarketPalette
  let medium: Bool

  var body: some View {
    switch state {
    case .ready(let open, _) where open == 0:
      MarketDone(palette: palette, medium: medium)
    case .ready(let open, let items):
      MarketList(open: open, items: items, palette: palette, medium: medium)
    case .signedOut:
      MarketPrompt(message: "Sign in to Snacklist", compact: "Sign in", palette: palette)
    case .noHousehold, .noData:
      MarketPrompt(message: "Open Snacklist to see your list", compact: "Open list", palette: palette)
    }
  }
}

private struct MarketList: View {
  let open: Int
  let items: [ListItem]
  let palette: MarketPalette
  let medium: Bool
  @Environment(\.dynamicTypeSize) private var typeSize

  var body: some View {
    if !medium && typeSize.isAccessibilitySize {
      // Keep the meaning of the number when a whole row cannot fit.
      Text("\(open) open")
        .font(.headline.weight(.heavy))
        .foregroundStyle(palette.color(palette.onCover))
        .multilineTextAlignment(.center)
        .lineLimit(2)
        .minimumScaleFactor(0.7)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(marketCorners.fill(palette.color(palette.cover)))
    } else {
      ViewThatFits(in: .vertical) {
        if medium {
          page(rows: 5)
          page(rows: 4)
        }
        page(rows: 3)
        page(rows: 2)
        page(rows: 1)
        // At large sizes prefer one product to a redundant second count.
        page(rows: 1, remaining: false)
        page(rows: 0)
      }
    }
  }

  private func page(rows limit: Int, remaining: Bool = true) -> some View {
    let rows = ListRow.rows(items, limit: limit)
    let more = open - rows.count
    return VStack(alignment: .leading, spacing: 0) {
      HStack(spacing: 8) {
        ViewThatFits(in: .horizontal) {
          Text("\(open) open").fixedSize()
          Text(open, format: .number)
            .accessibilityLabel(Text("\(open) open"))
            .lineLimit(1)
            .minimumScaleFactor(0.7)
        }
        .font((medium ? Font.headline : .title3).weight(.heavy))
        .foregroundStyle(palette.color(palette.onCover))
        .padding(.horizontal, 10)
        .padding(.vertical, 6)
        .background(marketCorners.fill(palette.color(palette.cover)))
        if medium {
          Spacer(minLength: 0)
          Link(destination: WidgetLinks.add) { MarketAdd(palette: palette) }
            .fixedSize()
        }
      }
      VStack(alignment: .leading, spacing: 3) {
        ForEach(rows) { row in
          HStack(spacing: 6) {
            label(row.item)
              .font((medium ? Font.subheadline : .footnote).weight(.semibold))
              .lineLimit(1)
              .layoutPriority(1)
            Spacer(minLength: 0)
            if medium, !typeSize.isAccessibilitySize, let store = row.storePill {
              ViewThatFits(in: .horizontal) {
                Text(verbatim: store)
                  .font(.caption2.weight(.semibold))
                  .foregroundStyle(palette.color(palette.text))
                  .fixedSize()
                  .padding(.horizontal, 7)
                  .padding(.vertical, 2)
                  .background(marketCorners.fill(palette.color(palette.highlight)))
                Color.clear.frame(width: 0, height: 0)
              }
            }
          }
          .frame(minHeight: 18)
        }
      }
      .padding(.top, medium ? 6 : 4)
      if remaining && more > 0 && !rows.isEmpty {
        Text("+\(more) more")
          .font(.caption.weight(.medium))
          .foregroundStyle(palette.color(palette.detail))
          .lineLimit(1)
          .padding(.top, 4)
      }
    }
  }

  private func label(_ item: ListItem) -> Text {
    let name = Text(item.name).foregroundStyle(palette.color(palette.text))
    guard let quantity = item.quantity, !quantity.isEmpty else { return name }
    return name + Text(verbatim: " \(quantity)")
      .fontWeight(.regular).foregroundStyle(palette.color(palette.detail))
  }
}

private struct MarketAdd: View {
  let palette: MarketPalette
  @Environment(\.dynamicTypeSize) private var typeSize

  var body: some View {
    HStack(spacing: 4) {
      Image(systemName: "plus").font(.footnote.weight(.bold))
      if !typeSize.isAccessibilitySize {
        Text("Add").font(.footnote.weight(.bold))
      }
    }
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(Text("Add"))
    .foregroundStyle(palette.color(palette.onAction))
    .padding(.horizontal, 10)
    .frame(minWidth: 44, minHeight: 44)
    .background(marketCorners.fill(palette.color(palette.action)))
    .overlay(marketCorners.strokeBorder(palette.color(palette.onAction), lineWidth: 1))
  }
}

private struct MarketDone: View {
  let palette: MarketPalette
  let medium: Bool

  var body: some View {
    if medium {
      HStack(spacing: 8) {
        mark
        label
        Spacer(minLength: 0)
        Link(destination: WidgetLinks.add) { MarketAdd(palette: palette) }.fixedSize()
      }.frame(maxHeight: .infinity)
    } else {
      ViewThatFits(in: .vertical) {
        VStack(spacing: 8) { mark; label }
        label
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
  }

  private var mark: some View {
    Image(systemName: "checkmark")
      .font(.system(size: 18, weight: .heavy))
      .foregroundStyle(palette.color(palette.success))
      .frame(width: 40, height: 40)
      .background(marketCorners.fill(palette.color(palette.paper)))
      .overlay(marketCorners.strokeBorder(palette.color(palette.boundary), lineWidth: 1))
      .accessibilityHidden(true)
  }

  private var label: some View {
    Text("All done")
      .font(.callout.weight(.bold))
      .foregroundStyle(palette.color(palette.text))
      .lineLimit(2)
      .minimumScaleFactor(0.7)
  }
}

private struct MarketPrompt: View {
  let message: LocalizedStringKey
  let compact: LocalizedStringKey
  let palette: MarketPalette

  var body: some View {
    ViewThatFits(in: .vertical) {
      VStack(alignment: .leading, spacing: 6) {
        Text(verbatim: "Snacklist")
          .font(.headline.weight(.heavy))
          .foregroundStyle(palette.color(palette.onCover))
          .padding(.horizontal, 10)
          .padding(.vertical, 6)
          .background(marketCorners.fill(palette.color(palette.cover)))
        Text(message)
      }
      Text(message)
      Text(compact).accessibilityLabel(Text(message)).minimumScaleFactor(0.7)
    }
    .font(.subheadline.weight(.semibold))
    .foregroundStyle(palette.color(palette.text))
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
  }
}
