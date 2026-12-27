import 'package:family_groceries/settings/access_repository.dart';
import 'package:flutter/widgets.dart';

/// What the app lends the hints beyond the list (job 168b): `main` passes
/// the real one to `App`, tests a fake or none.
@immutable
class const HintHost({
  /// Whether an AI assistant or automation has access; null where the app
  /// cannot ask.
  final Future<bool> Function()? assistantConnected,

  /// Whether a Home Screen widget is placed; null without widgets.
  final Future<bool> Function()? widgetPlaced,
});

/// Whether [access] lists an MCP client's grant, an MCP token or an API
/// key; Siri's credential is not an assistant.
Future<bool> assistantConnected(AccessRepository access) async {
  final (apps, tokens) = await (access.fetchApps(), access.fetchTokens()).wait;
  return apps.isNotEmpty || tokens.any((t) => t.kind != AccessKind.siri);
}
