import AppIntents
import Flutter
import SwiftUI

/// The UiKitView type `access_screen.dart` embeds. One tap: SiriTipView opens the add shortcut
/// (the system's Turn On card, in place), ShortcutsLink opens Snacklist's page in Shortcuts.
enum SiriTipChannel {
  static let viewType = "snacklist/siri-tip"
}

final class SiriTipFactory: NSObject, FlutterPlatformViewFactory {
  func create(withFrame frame: CGRect, viewIdentifier viewId: Int64, arguments args: Any?) -> FlutterPlatformView {
    SiriTipPlatformView(frame: frame)
  }
}

final class SiriTipPlatformView: NSObject, FlutterPlatformView {
  private let host: UIHostingController<SiriSetupTip>

  init(frame: CGRect) {
    host = UIHostingController(rootView: SiriSetupTip())
    super.init()
    host.view.frame = frame
    host.view.backgroundColor = .clear
    host.sizingOptions = .intrinsicContentSize
  }

  func view() -> UIView { host.view }
}

/// Apple's tip for the add shortcut, then the link to the same page in Shortcuts.
struct SiriSetupTip: View {
  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      SiriTipView(intent: AddItemsIntent())
      ShortcutsLink()
        .shortcutsLinkStyle(.automatic)
    }
    .frame(maxWidth: .infinity, alignment: .leading)
  }
}
