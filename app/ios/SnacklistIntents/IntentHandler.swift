import Intents

/// SiriKit Lists when the app is not in front, including a locked phone. The same handlers run
/// in the app (`AppDelegate.application(_:handlerFor:)`) when iOS dispatches there. The
/// credential is the shared keychain item (`SiriCredentialStore.live`).
final class IntentHandler: INExtension {
  override func handler(for intent: INIntent) -> Any {
    switch intent {
    case is INAddTasksIntent:
      return AddTasksHandler(client: .live(caller: "Lists.add"))
    case is INSearchForNotebookItemsIntent:
      return SearchTasksHandler(client: .live(caller: "Lists.read"))
    default:
      return self
    }
  }
}
