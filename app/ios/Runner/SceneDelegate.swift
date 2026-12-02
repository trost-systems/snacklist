import Flutter
import UIKit
import UserNotifications

class SceneDelegate: FlutterSceneDelegate {

}

/// Multiple scenes are on only so that iOS asks AppDelegate for the SiriKit handlers (job 503);
/// the app still has one window, Flutter's. A further window (an iPad's New Window, a drag, a
/// link or a notification that UIKit opens as its own scene) is closed at once, after its
/// links are handed to the Flutter scene and a notification tap to the center's delegate.
enum AppWindows {
  /// UISceneConfigurationName of the Flutter scene in Info.plist.
  static let flutter = "flutter"

  /// nil keeps the configuration iOS picked from Info.plist.
  static func configuration(role: UISceneSession.Role, flutterShown: Bool) -> UISceneConfiguration? {
    guard role == .windowApplication, flutterShown else { return nil }
    // A nil name is the default scene on iOS 27, which is Flutter's storyboard. The extra
    // scene is a named configuration with no storyboard of its own; its delegate closes it.
    let extra = UISceneConfiguration(name: "snacklist-extra", sessionRole: role)
    extra.delegateClass = ExtraWindowSceneDelegate.self
    return extra
  }

  /// The scene that is already showing Flutter, if one is connected.
  static func flutterScene() -> UIScene? {
    UIApplication.shared.connectedScenes.first { $0.session.configuration.name == flutter }
  }

  /// Delivers a second scene's payload, then runs `destroy`. URL contexts, user activities and
  /// a notification response all go out before the scene is closed: iPad can open a new scene
  /// for a universal link, the `com.snacklist.app` auth callback, a `snacklist-widget://` tap
  /// or a notification, and closing it first drops those. `urlCount` is how many URL contexts
  /// arrived (the contexts themselves are not constructable in a test).
  ///
  /// A notification that arrives only as `connectionOptions.notificationResponse` is a tap.
  /// `FlutterAppDelegate` adopts `UNUserNotificationCenterDelegate` through
  /// `FlutterAppLifeCycleProvider` and forwards that call to plugins registered as application
  /// delegates. A normal tap does not go there: firebase_messaging 17.1.0 sets
  /// `UNUserNotificationCenter.current().delegate` to itself
  /// (`configureNotificationCenterDelegate`; it leaves a delegate that already conforms to
  /// `FlutterAppLifeCycleProvider` in place, and nothing in this app assigns one) and that
  /// method is what calls `Messaging#onMessageOpenedApp`. The app has no local-notification plugin.
  static func forwardNotificationTap(
    _ response: UNNotificationResponse, center: UNUserNotificationCenter = .current()
  ) {
    center.delegate?.userNotificationCenter?(
      center, didReceive: response, withCompletionHandler: {})
  }
  static func connectExtra(
    urlCount: Int,
    activities: [NSUserActivity],
    notification: UNNotificationResponse?,
    openURLs: () -> Void,
    continueActivity: (NSUserActivity) -> Void,
    destroy: () -> Void,
    center: UNUserNotificationCenter = .current()
  ) {
    if urlCount > 0 { openURLs() }
    for activity in activities { continueActivity(activity) }
    if let notification { forwardNotificationTap(notification, center: center) }
    destroy()
  }
}

final class ExtraWindowSceneDelegate: UIResponder, UIWindowSceneDelegate {
  func scene(
    _ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions
  ) {
    let flutter = AppWindows.flutterScene()
    let delegate = flutter?.delegate as? UISceneDelegate
    AppWindows.connectExtra(
      urlCount: options.urlContexts.count,
      activities: Array(options.userActivities),
      notification: options.notificationResponse,
      openURLs: {
        guard let flutter, let delegate else { return }
        delegate.scene?(flutter, openURLContexts: options.urlContexts)
      },
      continueActivity: { activity in
        guard let flutter, let delegate else { return }
        delegate.scene?(flutter, continue: activity)
      },
      destroy: {
        UIApplication.shared.requestSceneSessionDestruction(session, options: nil) { _ in }
      }
    )
  }
}
