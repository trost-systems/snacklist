import Foundation

/// What the widget shows: the app's last payload (docs/HOME_WIDGETS.md, version 1), parsed.
struct ListSnapshot: Equatable {
  enum State: Equatable {
    case ready(open: Int, items: [ListItem])
    case signedOut
    case noHousehold
    /// No payload yet, an unreadable one or another version: the widget asks to open the app.
    case noData
  }

  let state: State
  let market: MarketTheme?

  static func ready(open: Int, items: [ListItem], market: MarketTheme? = nil) -> Self {
    Self(state: .ready(open: open, items: items), market: market)
  }
  static let signedOut = Self(state: .signedOut, market: nil)
  static let noData = Self(state: .noData, market: nil)

  static let appGroup = "group.com.snacklist.app"
  static let payloadKey = "snacklist_widget"
  /// The key before the rename: builds installed before it wrote this one, read until the app writes the new key.
  static let legacyPayloadKey = "hummlist_widget"

  static func read(from defaults: UserDefaults? = UserDefaults(suiteName: appGroup)) -> ListSnapshot {
    return parse(defaults?.string(forKey: payloadKey) ?? defaults?.string(forKey: legacyPayloadKey))
  }

  static func parse(_ json: String?) -> ListSnapshot {
    guard let data = json?.data(using: .utf8),
      let payload = try? JSONDecoder().decode(Payload.self, from: data),
      payload.version == 1
    else { return .noData }
    switch payload.state {
    case "ready":
      guard let open = payload.open, let items = payload.items else { return .noData }
      return .ready(open: open, items: items, market: payload.market)
    case "signedOut": return Self(state: .signedOut, market: payload.market)
    case "noHousehold": return Self(state: .noHousehold, market: payload.market)
    default: return .noData
    }
  }

  private struct Payload: Decodable {
    let version: Int
    let state: String
    let open: Int?
    let items: [ListItem]?
    let market: MarketTheme?

    private enum CodingKeys: String, CodingKey { case version, state, open, items, market }

    init(from decoder: Decoder) throws {
      let values = try decoder.container(keyedBy: CodingKeys.self)
      version = try values.decode(Int.self, forKey: .version)
      state = try values.decode(String.self, forKey: .state)
      open = try values.decodeIfPresent(Int.self, forKey: .open)
      items = try values.decodeIfPresent([ListItem].self, forKey: .items)
      // An unknown or damaged optional theme must never hide a valid list.
      market = try? values.decode(MarketTheme.self, forKey: .market)
    }
  }
}

struct MarketTheme: Decodable, Equatable {
  let light: MarketPalette
  let dark: MarketPalette
}

struct MarketPalette: Decodable, Equatable {
  let paper, text, detail, cover, onCover, action, onAction, highlight, success, boundary: Int

}

extension MarketPalette {
  private enum CodingKeys: String, CodingKey {
    case paper, text, detail, cover, onCover, action, onAction, highlight, success, boundary
  }

  init(from decoder: Decoder) throws {
    let values = try decoder.container(keyedBy: CodingKeys.self)
    func color(_ key: CodingKeys) throws -> Int {
      let value = try values.decode(Int.self, forKey: key)
      guard (0...0xFFFFFF).contains(value) else {
        throw DecodingError.dataCorruptedError(forKey: key, in: values, debugDescription: "Expected an opaque sRGB integer")
      }
      return value
    }
    paper = try color(.paper)
    text = try color(.text)
    detail = try color(.detail)
    cover = try color(.cover)
    onCover = try color(.onCover)
    action = try color(.action)
    onAction = try color(.onAction)
    highlight = try color(.highlight)
    success = try color(.success)
    boundary = try color(.boundary)
  }
}

struct ListItem: Decodable, Equatable {
  let name: String
  let quantity: String?
  /// The store's full name, or nil without a store.
  let store: String?
}

/// One shown line: the item and, on the first row of each store run, the store's name for the pill.
struct ListRow: Identifiable {
  let id: Int
  let item: ListItem
  let storePill: String?

  static func rows(_ items: [ListItem], limit: Int) -> [ListRow] {
    items.prefix(limit).enumerated().map { index, item in
      let startsRun = index == 0 || items[index - 1].store != item.store
      return ListRow(id: index, item: item, storePill: startsRun ? item.store : nil)
    }
  }
}

enum WidgetLinks {
  /// The `homeWidget` query item tells the home_widget plugin the URL is its own.
  static let open = URL(string: "snacklist-widget://open/?homeWidget")!
  static let add = URL(string: "snacklist-widget://add/?homeWidget")!
}
