// Run from the locally signed Snacklist Releases.app, independently of
// the checkout. Only validated PR and workflow numbers vary in the title.
import AppKit
import UserNotifications

@main
struct MacAlerts {
    static func reviewTitle(_ arguments: [String], count: Int) -> String? {
        guard arguments.count <= min(count, 3) else { return nil }
        var labels = [String]()
        for raw in arguments {
            guard let number = Int(raw), number > 0, number <= 9_007_199_254_740_991,
                  String(number) == raw else { return nil }
            labels.append("#\(number)")
        }
        if labels.isEmpty { return "Snacklist needs your attention" }
        if labels.count == 1 { return "PR \(labels[0]) needs approval" }
        return "PRs " + labels.joined(separator: ", ")
    }

    @MainActor
    static func main() async {
        let arguments = Array(CommandLine.arguments.dropFirst())
        if arguments.isEmpty {
            // Launching the app, including from Notification Center, can
            // only open the inbox. No decision or credential travels here.
            if let url = URL(string: "https://snacklist-release-guard.vercel.app/") {
                NSWorkspace.shared.open(url)
            }
            return
        }
        let center = UNUserNotificationCenter.current()
        do {
            if arguments == ["authorize"] {
                _ = try await center.requestAuthorization(options: [.alert, .sound])
            }
            let permission = await center.notificationSettings().authorizationStatus
            if arguments == ["status"] || arguments == ["authorize"] {
                switch permission {
                case .authorized, .provisional: print("Mac alerts allowed")
                case .notDetermined: print("Mac alerts awaiting permission")
                default: print("Mac alerts disabled in System Settings")
                }
                return
            }
            guard (3...6).contains(arguments.count), ["update", "publication", "workflow"].contains(arguments[0]),
                  let epoch = Int(arguments[1]), epoch >= 0,
                  let count = Int(arguments[2]), (0...10000).contains(count) else { exit(2) }
            let publishing = arguments[0] == "publication"
            let workflow = arguments[0] == "workflow"
            guard !publishing || arguments.count == 3 else { exit(2) }
            let group = workflow ? "snacklist-github" : publishing ? "snacklist-publication" : "snacklist-review"
            let stamp = workflow ? "last-github" : publishing ? "last-publication" : "last-alert"
            let content = UNMutableNotificationContent()
            if workflow {
                let steps = ["candidate": "Review the internal candidate",
                             "plan": "Plan the internal build", "build": "Build for internal testing",
                             "upload": "Upload to Play internal", "production": "Review production access",
                             "blocked": "You started this run and cannot approve it"]
                if arguments.count == 3 {
                    content.title = "Snacklist runs need attention"
                    content.body = "Check the GitHub reviews in your private inbox."
                } else {
                    guard arguments.count == 5, count == 1, let stage = steps[arguments[3]],
                          let number = Int(arguments[4]), number > 0, number <= 9_007_199_254_740_991,
                          String(number) == arguments[4] else { exit(2) }
                    let name = arguments[3] == "production" ? "Production" : "Release"
                    content.title = arguments[3] == "blocked" ? "Run #\(number) blocked" : "\(name) #\(number) needs review"
                    content.body = stage + ". Open the private inbox for the GitHub link."
                }
            } else if publishing {
                content.title = "Snacklist release approval needed"
                content.body = "A release is waiting. Review the build and store notes in your private inbox."
            } else {
                guard let title = reviewTitle(Array(arguments.dropFirst(3)), count: count) else { exit(2) }
                content.title = title
                content.body = count == 1
                    ? "One decision is waiting. Open the private inbox to review it."
                    : "\(count) decisions are waiting in your private inbox."
            }
            if count == 0 {
                center.removeDeliveredNotifications(withIdentifiers: [group])
                return
            }
            guard permission == .authorized || permission == .provisional else { return }
            let defaults = UserDefaults.standard
            guard epoch > defaults.integer(forKey: stamp) else { return }
            content.sound = .default
            try await center.add(UNNotificationRequest(identifier: group, content: content, trigger: nil))
            defaults.set(epoch, forKey: stamp)
            print("Mac alert accepted")
        } catch {
            print("Mac alerts unavailable")
            exit(1)
        }
    }
}
