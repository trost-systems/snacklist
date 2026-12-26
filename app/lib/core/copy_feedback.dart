import 'package:family_groceries/core/notices.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_feedback.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

/// Keep denial separate from UI feedback. Some flows show the result inline.
Future<bool> tryCopy(
  String text, {
  Future<void> Function(String)? write,
}) async {
  try {
    if (write == null) {
      await Clipboard.setData(ClipboardData(text: text));
    } else {
      await write(text);
    }
    return true;
  } on Object {
    // The browser or OS can deny clipboard access.
    return false;
  }
}

/// Confirm only a completed platform write. A message on a different page
/// would be misleading, and no clipboard contents belong in error text.
Future<void> copyWithNotice(
  BuildContext context,
  String text, {
  String? failure,
  String? success,
  Future<void> Function(String)? write,
  VoidCallback? onCopied,
}) async {
  final copied = await tryCopy(text, write: write);
  if (copied) {
    onCopied?.call();
  }
  if (!context.mounted || !(ModalRoute.of(context)?.isCurrent ?? true)) {
    return;
  }
  final t = AppLocalizations.of(context);
  final label = copied ? success ?? t.copied : failure ?? t.copyFailed;
  final c = activeMarketColors(context);
  Notices.of(context).showSnackBar(
    c == null
        ? SnackBar(content: Text(label))
        : copied
        ? marketConfirmation(c, label)
        : marketRejection(c, label),
  );
}
