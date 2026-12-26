import Foundation

@main struct Tests {
  static func main() {
    let colors = "\"paper\":1,\"text\":2,\"detail\":3,\"cover\":4,\"onCover\":5,\"action\":6,\"onAction\":7,\"highlight\":8,\"success\":9,\"boundary\":16777215"
    func json(_ field: String, state: String = "ready", version: Int = 1) -> String {
      "{\"version\":\(version),\"state\":\"\(state)\",\"open\":1,\"items\":[{\"name\":\"Milk\",\"quantity\":\"2 l\",\"store\":\"Shop\"}],\"market\":\(field)}"
    }
    let valid = "{\"light\":{\(colors)},\"dark\":{\(colors)}}"
    let ready = ListSnapshot.parse(json(valid))
    guard case .ready(let open, let items) = ready.state,
      open == 1, items.first?.name == "Milk", items.first?.quantity == "2 l",
      items.first?.store == "Shop", ready.market?.dark.boundary == 0xffffff
    else { fatalError("valid") }

    let malformed = [
      "null", "{}", "false", "42", "{\"light\":{\(colors)}}",
      valid.replacingOccurrences(of: "16777215", with: "16777216"),
      valid.replacingOccurrences(of: "16777215", with: "-1"),
      valid.replacingOccurrences(of: "16777215", with: "1.5"),
      valid.replacingOccurrences(of: "16777215", with: "true"),
      valid.replacingOccurrences(of: "16777215", with: "\"blue\""),
    ]
    for value in malformed {
      let result = ListSnapshot.parse(json(value))
      guard result.market == nil, case .ready(let n, let items) = result.state,
        n == 1, items.first?.name == "Milk", items.first?.store == "Shop"
      else { fatalError("invalid: \(value)") }
    }
    let signed = ListSnapshot.parse(json(valid, state: "signedOut"))
    guard signed.state == .signedOut, signed.market != nil else { fatalError("signed out") }
    let noList = ListSnapshot.parse(json(valid, state: "noHousehold"))
    guard noList.state == .noHousehold, noList.market != nil else { fatalError("no list") }
    guard ListSnapshot.parse(json(valid, version: 2)) == .noData else { fatalError("version") }
    guard ListSnapshot.parse(json(valid, state: "unknown")) == .noData else { fatalError("state") }
    let legacy = ListSnapshot.parse("{\"version\":1,\"state\":\"ready\",\"open\":0,\"items\":[]}")
    guard legacy == .ready(open: 0, items: []) else { fatalError("legacy") }
    let suite = "snacklist-widget-tests-\(UUID().uuidString)"
    guard let defaults = UserDefaults(suiteName: suite) else { fatalError("fixture") }
    defer { defaults.removePersistentDomain(forName: suite) }
    defaults.set(json(valid), forKey: ListSnapshot.legacyPayloadKey)
    guard ListSnapshot.read(from: defaults) == ready else { fatalError("legacy data") }
    defaults.set("{\"version\":1,\"state\":\"signedOut\"}", forKey: "snacklist_widget")
    guard ListSnapshot.read(from: defaults) == .signedOut else { fatalError("stale list after sign out") }
    print("payload checks passed")
  }
}
