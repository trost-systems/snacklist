// Run from the locally signed Snacklist Releases.app, independently of
// the checkout. The notification and its destination are constant.
import AppKit
import UserNotifications

@main
struct MacAlerts {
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
            guard arguments.count == 3, ["update", "publication"].contains(arguments[0]),
                  let epoch = Int(arguments[1]), epoch >= 0,
                  let count = Int(arguments[2]), (0...10000).contains(count) else { exit(2) }
            let publishing = arguments[0] == "publication"
            let group = publishing ? "snacklist-publication" : "snacklist-review"
            let stamp = publishing ? "last-publication" : "last-alert"
            if count == 0 {
                center.removeDeliveredNotifications(withIdentifiers: [group])
                return
            }
            guard permission == .authorized || permission == .provisional else { return }
            let defaults = UserDefaults.standard
            guard epoch > defaults.integer(forKey: stamp) else { return }
            let content = UNMutableNotificationContent()
            if publishing {
                content.title = "Snacklist release approval needed"
                content.body = "A release is waiting. Review the build and store notes in your private inbox."
            } else {
                content.title = "Snacklist needs your attention"
                content.body = count == 1
                    ? "One decision is waiting. Open the private inbox to review it."
                    : "\(count) decisions are waiting in your private inbox."
            }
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
