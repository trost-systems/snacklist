import XCTest

@MainActor
final class Recovery: XCTestCase {
    func testUpdateRecovery() {
        continueAfterFailure = false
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
