import XCTest

@MainActor
final class Recovery: XCTestCase {
    // On some runtimes SpringBoard still presents Siri after simctl revokes
    // access. Never let XCTest select the default (Allow) on our behalf.
    private static func declineSiri(_ alert: XCUIElement) -> Bool {
        // Xcode 27 exposes the service identifier. On iOS 26 SpringBoard
        // exposes only the localized question about Snacklist and Siri.
        guard alert.elementType == .alert,
              alert.identifier == "kTCCServiceSiri-alert" ||
              (alert.label.contains("Snacklist") && alert.label.contains("Siri")) else {
            XCTFail("Unexpected interruption during update recovery")
            return false
        }
        let deny = alert.buttons.matching(NSPredicate(
            format: "identifier == %@ OR label IN %@",
            "kTCCServiceSiri-deny-button", ["Don’t Allow", "Don't Allow", "Nicht erlauben"]
        )).firstMatch
        guard deny.waitForExistence(timeout: 3) else {
            XCTFail("Siri prompt did not offer a denial")
            return false
        }
        deny.tap()
        XCTAssertTrue(alert.waitForNonExistence(timeout: 10))
        return true
    }

    func testUpdateRecovery() {
        continueAfterFailure = false
        let monitor = addUIInterruptionMonitor(withDescription: "Decline Siri access on the simulator") {
            Self.declineSiri($0)
        }
        defer { removeUIInterruptionMonitor(monitor) }
        let app = XCUIApplication(bundleIdentifier: "com.snacklist.app")
        app.launchArguments = ["-AppleLanguages", "(en)", "-AppleLocale", "en_US"]
        app.launch()
        defer { app.terminate() }

        func control(_ label: String) -> XCUIElement {
            let item = app.descendants(matching: .any)
                .matching(NSPredicate(format: "label == %@ OR identifier == %@", label, label))
                .firstMatch
            XCTAssertTrue(item.waitForExistence(timeout: 45), "Expected \(label)")
            XCTAssertEqual(app.state, .runningForeground)
            return item
        }
        func keep(_ name: String) {
            let item = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
            item.name = name
            item.lifetime = .keepAlways
            add(item)
        }

        _ = control("Update Snacklist")
        let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        let prompt = springboard.alerts.firstMatch
        if prompt.exists {
            XCTAssertTrue(Self.declineSiri(prompt))
        }
        XCTAssertTrue(control("Update").isHittable)
        let retry = control("Try again")
        keep("Required update")
        retry.tap()
        let login = control("I already have an account")
        keep("Welcome after retry")
        login.tap()
        _ = control("Email me a sign-in link")
        keep("Sign-in")
    }
}
