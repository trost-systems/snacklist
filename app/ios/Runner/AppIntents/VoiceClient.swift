import Foundation
import NaturalLanguage
import os

/// The language of one request: the server answers in it and the local copy follows it.
enum VoiceLanguage: String, CaseIterable {
  case de, en

  /// The iOS 26 SDK can't tell an intent Siri's language, but Siri transcribes in it: dictated
  /// text that is clearly English or German decides. Otherwise (no text, one word, a name) the
  /// process localization does. The SnacklistIntents extension ships en and de so that fallback
  /// is German on a German iPhone; a read with no text uses `siri(_:)` instead, Siri's setting.
  static func of(
    _ dictated: String?, localizations: [String] = Bundle.main.preferredLocalizations
  ) -> VoiceLanguage {
    if let dictated, !dictated.isEmpty {
      let recognizer = NLLanguageRecognizer()
      recognizer.languageConstraints = [.english, .german]
      recognizer.processString(dictated)
      if let (language, probability) = recognizer.languageHypotheses(withMaximum: 1).first,
        probability >= 0.7
      {
        return language == .german ? .de : .en
      }
    }
    return localizations.first?.lowercased().hasPrefix("de") == true ? .de : .en
  }

  /// Siri's language setting (`INPreferences.siriLanguageCode()`, "de-DE"), for a value Siri
  /// matched from a list instead of transcribing; without one, as `of(nil)`.
  static func siri(
    _ code: String?, localizations: [String] = Bundle.main.preferredLocalizations
  ) -> VoiceLanguage {
    guard let code = code?.lowercased(), !code.isEmpty else { return of(nil, localizations: localizations) }
    return code.hasPrefix("de") ? .de : .en
  }
}

enum VoiceMode: String {
  case add, read
}

/// Why a request did not do what was asked. `noAnswer` is the one case where the server may have
/// added the items anyway (a timeout, a dropped connection, a reply without a known outcome).
enum VoiceFailure: String, CaseIterable {
  case notSignedIn, signedOut, noHousehold, offline, noAnswer, nothingUnderstood, tooLong, server
}

enum VoiceResult: Equatable {
  case added(speech: String)
  case nothingAdded(speech: String)
  case needsList(speech: String)
  /// Q79: an open item has the name with its own brand or details ("Butter Weihenstephan" for
  /// "Butter"). `question` asks whether to add it anyway, `again` is what a yes sends back with
  /// `confirmed`, and `speech` is the answer for a no or no answer: nothing more was added.
  /// `list` is the id of the list the server used (job 207): the yes goes to the same list.
  case confirm(speech: String, question: String, again: String, list: String? = nil)
  /// `items` are the open items as Siri's Lists domain shows them ("2 kg Mehl").
  case read(speech: String, items: [String])
  case lockedHousehold(speech: String?)
  case failed(VoiceFailure)
}

/// Talks to the `voice` edge function with the Siri credential. Branches on the reply's
/// `outcome` (or `error`), never on its wording.
struct VoiceClient {
  static let timeout: TimeInterval = 8

  let session: URLSession
  let credential: () -> SiriCredential?
  /// Which intent sends ("AddItems", "Lists.add"): the server logs it with the build number
  /// (`x-snacklist-client`, voice's request line), so a test session sees which path Siri took.
  var caller = "unknown"

  /// The Siri log in Console.app (subsystem com.snacklist.app, category siri). Never the text.
  static let log = Logger(subsystem: "com.snacklist.app", category: "siri")

  static func configuration() -> URLSessionConfiguration {
    let config = URLSessionConfiguration.ephemeral
    config.timeoutIntervalForRequest = timeout
    config.timeoutIntervalForResource = timeout
    config.waitsForConnectivity = false
    config.urlCache = nil
    return config
  }

  static func live(caller: String) -> VoiceClient {
    VoiceClient(
      session: URLSession(configuration: configuration()),
      credential: { SiriCredentialStore.live().load() },
      caller: caller)
  }

  /// "ios-1210.AddItems": the app's build and the intent.
  static func clientHeader(caller: String, info: [String: Any]? = Bundle.main.infoDictionary) -> String {
    "ios-\(info?["CFBundleVersion"] as? String ?? "0").\(caller)"
  }

  /// `ask`: this caller can put a yes/no question to the user (only AddItemsIntent can).
  /// `confirmed`: the yes to that question. `list`: the list to add to, by name or id (job 207);
  /// without it the server uses the user's default list, or a list named in the text.
  func send(
    text: String?, mode: VoiceMode, lang: VoiceLanguage, ask: Bool = false, confirmed: Bool = false,
    list: String? = nil
  ) async -> VoiceResult {
    guard let credential = credential() else {
      Self.log.notice("\(caller, privacy: .public) \(mode.rawValue, privacy: .public): no Siri credential")
      return .failed(.notSignedIn)
    }
    var request = URLRequest(url: credential.url, timeoutInterval: Self.timeout)
    request.httpMethod = "POST"
    request.setValue("Bearer \(credential.token)", forHTTPHeaderField: "Authorization")
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.setValue(Self.clientHeader(caller: caller), forHTTPHeaderField: "x-snacklist-client")
    var body: [String: Any] = ["mode": mode.rawValue, "lang": lang.rawValue]
    if let text { body["text"] = text }
    if ask { body["ask"] = true }
    if confirmed { body["confirmed"] = true }
    if let list = list?.trimmingCharacters(in: .whitespacesAndNewlines), !list.isEmpty {
      body["list"] = list
    }
    request.httpBody = try? JSONSerialization.data(withJSONObject: body)

    let data: Data
    let response: URLResponse
    do {
      (data, response) = try await session.data(for: request)
    } catch let error as URLError {
      Self.log.notice("\(caller, privacy: .public) \(mode.rawValue, privacy: .public): URLError \(error.code.rawValue)")
      return .failed(Self.failure(for: error.code))
    } catch {
      return .failed(.noAnswer)
    }
    guard let http = response as? HTTPURLResponse else { return .failed(.noAnswer) }
    let result = Self.result(status: http.statusCode, body: data, mode: mode)
    Self.log.notice(
      "\(caller, privacy: .public) \(mode.rawValue, privacy: .public) \(lang.rawValue, privacy: .public): HTTP \(http.statusCode)"
    )
    return result
  }

  static func failure(for code: URLError.Code) -> VoiceFailure {
    switch code {
    case .notConnectedToInternet, .cannotFindHost, .cannotConnectToHost, .dnsLookupFailed,
      .dataNotAllowed, .internationalRoamingOff, .callIsActive:
      return .offline
    default:
      return .noAnswer
    }
  }

  private struct Reply: Decodable {
    struct Item: Decodable {
      let name: String
      let quantity: String?
    }

    let outcome: String?
    let error: String?
    let speech: String?
    let items: [Item]?
    let question: String?
    let again: String?
    let list: List?

    struct List: Decodable {
      let id: String
    }
  }

  static func result(status: Int, body: Data, mode: VoiceMode) -> VoiceResult {
    let reply = try? JSONDecoder().decode(Reply.self, from: body)
    let code = reply?.outcome ?? reply?.error
    let speech = reply?.speech.flatMap { $0.isEmpty ? nil : $0 }

    if code == "premium_required" { return .lockedHousehold(speech: speech) }
    if status == 401 { return .failed(.signedOut) }
    if status == 200, let speech {
      switch (mode, code) {
      case (.add, "added"): return .added(speech: speech)
      case (_, "needs_list"): return .needsList(speech: speech)
      case (.add, "nothing_added"): return .nothingAdded(speech: speech)
      case (.add, "confirm"):
        guard let question = reply?.question, !question.isEmpty, let again = reply?.again,
          !again.isEmpty
        else { return .failed(.noAnswer) }
        return .confirm(speech: speech, question: question, again: again, list: reply?.list?.id)
      case (.read, "read"):
        let items = (reply?.items ?? []).map { item in
          item.quantity.map { "\($0) \(item.name)" } ?? item.name
        }
        return .read(speech: speech, items: items)
      default: return .failed(.noAnswer)
      }
    }
    switch code {
    case "unauthorized": return .failed(.signedOut)
    case "no_household": return .failed(.noHousehold)
    case "no_text", "nothing_understood": return .failed(.nothingUnderstood)
    case "too_long": return .failed(.tooLong)
    case "server": return .failed(.server)
    default: return .failed(.noAnswer)
    }
  }
}
