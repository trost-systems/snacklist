import Foundation
import Security

/// The "Siri on this iPhone" credential the app creates after sign-in (lib/siri), kept as the
/// Keychain JSON the contract names. The token never goes back to Dart.
struct SiriCredential: Codable, Equatable {
  let token: String
  let id: String
  let userId: String
  let sessionId: String
  let url: URL

  /// Parses the method channel's `store` arguments; nil unless every field is present and the
  /// url is http(s).
  init?(arguments: Any?) {
    guard let map = arguments as? [String: Any],
      let token = map["token"] as? String, !token.isEmpty,
      let id = map["id"] as? String, !id.isEmpty,
      let userId = map["userId"] as? String, !userId.isEmpty,
      let sessionId = map["sessionId"] as? String, !sessionId.isEmpty,
      let raw = map["url"] as? String, let url = URL(string: raw),
      url.scheme == "https" || url.scheme == "http", url.host != nil
    else { return nil }
    self.init(token: token, id: id, userId: userId, sessionId: sessionId, url: url)
  }

  init(token: String, id: String, userId: String, sessionId: String, url: URL) {
    self.token = token
    self.id = id
    self.userId = userId
    self.sessionId = sessionId
    self.url = url
  }
}

/// The keychain group the app and the SnacklistIntents extension both list
/// (`$(AppIdentifierPrefix)group.com.snacklist.app`). The app's own access group stays first in
/// Runner.entitlements, so items that name no group (the session, a credential from before this
/// group) keep the access group they had.
enum SiriKeychain {
  static let sharedSuffix = "group.com.snacklist.app"

  /// A 10-character Apple team id, the prefix iOS writes on an access group. Empty when the
  /// simulator signed with no team (`com.snacklist.app` rather than `TEAMID.com.snacklist.app`).
  static func prefix(of accessGroup: String) -> String {
    guard let dot = accessGroup.firstIndex(of: ".") else { return "" }
    let head = String(accessGroup[..<dot])
    let team = head.utf8.count == 10 && head.utf8.allSatisfy { byte in
      (byte >= 48 && byte <= 57) || (byte >= 65 && byte <= 90) || (byte >= 97 && byte <= 122)
    }
    return team ? head + "." : ""
  }

  static func sharedGroupName(defaultAccessGroup: String) -> String {
    prefix(of: defaultAccessGroup) + sharedSuffix
  }

  private enum Cache { case pending, group(String) }
  private static var cache = Cache.pending

  /// The shared group when this process's entitlements allow it, else nil (the credential stays
  /// in the default group, which the app can still read). A failure is not cached: the next call
  /// tries again.
  static func resolvedSharedGroup() -> String? {
    if case .group(let group) = cache { return group }
    guard let group = discover() else { return nil }
    cache = .group(group)
    return group
  }

  private static func discover() -> String? {
    guard let current = defaultAccessGroup() else { return nil }
    let group = sharedGroupName(defaultAccessGroup: current)
    return canUse(group) ? group : nil
  }

  private static func defaultAccessGroup() -> String? {
    let service = "com.snacklist.app.siri.group-probe"
    let query: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: service,
      kSecAttrAccount as String: service,
      kSecReturnAttributes as String: true,
      kSecMatchLimit as String: kSecMatchLimitOne,
    ]
    var result: CFTypeRef?
    var status = SecItemCopyMatching(query as CFDictionary, &result)
    if status == errSecItemNotFound {
      var add = query
      add.removeValue(forKey: kSecReturnAttributes as String)
      add.removeValue(forKey: kSecMatchLimit as String)
      add[kSecValueData as String] = Data([0])
      add[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
      status = SecItemAdd(add as CFDictionary, nil)
      guard status == errSecSuccess else { return nil }
      status = SecItemCopyMatching(query as CFDictionary, &result)
    }
    guard status == errSecSuccess, let attrs = result as? [String: Any] else { return nil }
    var del = query
    del.removeValue(forKey: kSecReturnAttributes as String)
    del.removeValue(forKey: kSecMatchLimit as String)
    SecItemDelete(del as CFDictionary)
    return attrs[kSecAttrAccessGroup as String] as? String
  }

  private static func canUse(_ group: String) -> Bool {
    let service = "com.snacklist.app.siri.group-probe.shared"
    var query: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: service,
      kSecAttrAccount as String: service,
      kSecAttrAccessGroup as String: group,
    ]
    SecItemDelete(query as CFDictionary)
    query[kSecValueData as String] = Data([0])
    query[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
    let status = SecItemAdd(query as CFDictionary, nil)
    if status == errSecSuccess { SecItemDelete(query as CFDictionary) }
    return status == errSecSuccess
  }
}

struct SiriCredentialStore {
  struct Failure: Error, Equatable {
    let status: OSStatus
  }

  var service = "com.snacklist.app.siri"
  var account = "credential"
  /// The app and the extension: also write the shared group the other process reads.
  var shared = false
  /// Tests pass a group directly. Ignored when `shared` is set.
  var accessGroup: String? = nil

  /// What the app and the extension use. The token never goes back to Dart.
  static func live() -> SiriCredentialStore {
    SiriCredentialStore(shared: true)
  }

  private func group() -> String? {
    shared ? SiriKeychain.resolvedSharedGroup() : accessGroup
  }

  private func query(group: String?) -> [String: Any] {
    var query: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: service,
      kSecAttrAccount as String: account,
    ]
    if let group { query[kSecAttrAccessGroup as String] = group }
    return query
  }

  func save(_ credential: SiriCredential) throws {
    let data = try JSONEncoder().encode(credential)
    // The shared group first. The extension reads that copy, and a kill between the two
    // writes must not leave it holding the token just replaced. The default group is what a
    // build from before the shared group still reads, and what the attribute test looks up
    // without an access group.
    if let group = group() { try write(data, group: group) }
    try write(data, group: nil)
  }

  func load() -> SiriCredential? {
    if let group = group(), let shared = read(group: group) { return shared }
    guard let legacy = read(group: nil) else { return nil }
    if let group = group(), let data = try? JSONEncoder().encode(legacy) {
      try? write(data, group: group)
    }
    return legacy
  }

  func clear() {
    if let group = group() { SecItemDelete(query(group: group) as CFDictionary) }
    SecItemDelete(query(group: nil) as CFDictionary)
  }

  private func write(_ data: Data, group: String?) throws {
    let base = query(group: group)
    SecItemDelete(base as CFDictionary)
    var item = base
    item[kSecValueData as String] = data
    item[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
    let status = SecItemAdd(item as CFDictionary, nil)
    guard status == errSecSuccess else { throw Failure(status: status) }
  }

  private func read(group: String?) -> SiriCredential? {
    var lookup = query(group: group)
    lookup[kSecReturnData as String] = true
    lookup[kSecMatchLimit as String] = kSecMatchLimitOne
    var found: CFTypeRef?
    guard SecItemCopyMatching(lookup as CFDictionary, &found) == errSecSuccess,
      let data = found as? Data
    else { return nil }
    return try? JSONDecoder().decode(SiriCredential.self, from: data)
  }
}

/// The household's known items for the "Add <item> to Snacklist" phrases: at most 50 names, each
/// with at most two synonyms, at most 100 spoken values in all. Apple caps an app at 1,000 phrases
/// with every parameter value expanded, and the busiest language has six item phrases. Not
/// secret; a file in Application Support rather than the Keychain, and not UserDefaults, which
/// would need a privacy-manifest reason.
struct ItemSuggestionStore {
  struct Entry: Codable, Equatable {
    let name: String
    var synonyms: [String] = []

    /// A build before job 97 saved bare names.
    init(from decoder: Decoder) throws {
      if let name = try? decoder.singleValueContainer().decode(String.self) {
        self.init(name: name)
        return
      }
      let container = try decoder.container(keyedBy: CodingKeys.self)
      self.init(
        name: try container.decode(String.self, forKey: .name),
        synonyms: try container.decodeIfPresent([String].self, forKey: .synonyms) ?? [])
    }

    init(name: String, synonyms: [String] = []) {
      self.name = name
      self.synonyms = synonyms
    }

    /// The method channel's `{name, synonyms}` map; nil without a name.
    init?(argument: Any) {
      guard let map = argument as? [String: Any], let name = map["name"] as? String else { return nil }
      self.init(name: name, synonyms: map["synonyms"] as? [String] ?? [])
    }
  }

  static let limit = 50
  static let synonymLimit = 2
  static let spokenLimit = 100

  var file: URL = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
    .appendingPathComponent("siri-suggestions.json")

  func entries() -> [Entry] {
    guard let data = try? Data(contentsOf: file) else { return [] }
    return (try? JSONDecoder().decode([Entry].self, from: data)) ?? []
  }

  /// Trimmed, each spoken value once (case-insensitive, names before synonyms), within the caps.
  func save(_ entries: [Entry]) {
    var seen = Set<String>()
    func clean(_ value: String) -> String? {
      let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines)
      return !trimmed.isEmpty && seen.insert(trimmed.lowercased()).inserted ? trimmed : nil
    }
    var kept: [Entry] = []
    var sources: [Entry] = []
    for entry in entries where kept.count < Self.limit {
      if let name = clean(entry.name) {
        kept.append(Entry(name: name))
        sources.append(entry)
      }
    }
    var spoken = kept.count
    for index in kept.indices {
      for synonym in sources[index].synonyms {
        guard spoken < Self.spokenLimit, kept[index].synonyms.count < Self.synonymLimit else { break }
        if let synonym = clean(synonym) {
          kept[index].synonyms.append(synonym)
          spoken += 1
        }
      }
    }
    guard let data = try? JSONEncoder().encode(kept) else { return }
    try? FileManager.default.createDirectory(
      at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
    try? data.write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
  }

  func clear() {
    try? FileManager.default.removeItem(at: file)
  }
}
