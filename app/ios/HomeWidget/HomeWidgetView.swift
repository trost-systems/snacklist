import SwiftUI
import WidgetKit

struct HomeWidgetView: View {
  let snapshot: ListSnapshot
  @Environment(\.widgetFamily) private var family
  @Environment(\.colorScheme) private var colorScheme

  private var medium: Bool { family == .systemMedium }

  var body: some View {
    MarketContent(state: snapshot.state, palette: palette, medium: medium)
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      .widgetURL(WidgetLinks.open)
      .containerBackground(for: .widget) {
        palette.color(palette.paper)
      }
  }

  private var palette: MarketPalette {
    let theme = snapshot.market ?? .pickle
    return colorScheme == .dark ? theme.dark : theme.light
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
