import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:material_ui/material_ui.dart';

/// One flat target, including the action word. Keep the outline on both
/// the sign and the paper when the message folds into the header.
ButtonStyle marketStatusStyle(MarketColors c) => withFocusRing(
  marketControl(c).copyWith(
    side: WidgetStatePropertyAll(BorderSide(color: c.pending, width: 1.5)),
  ),
  c.focus,
  contour: 1.5,
);

/// Material owns the action's one-shot guard and accessibility timeout.
/// Indent the message, not the entire bar. When the action wraps below
/// the text, this gives the full width back to “Rückgängig” at 310%.
SnackBar marketUndoBar(
  MarketColors c, {
  required Widget message,
  required String label,
  required VoidCallback onUndo,
}) => SnackBar(
  padding: const EdgeInsetsDirectional.only(end: HlSpace.s1),
  content: Padding(
    padding: const EdgeInsetsDirectional.only(
      start: HlSpace.s4,
      end: HlSpace.s2,
    ),
    // Keep room for the action even for a long variant at large type.
    // The full item name remains in the semantics node.
    child: DefaultTextStyle.merge(
      maxLines: 3,
      overflow: TextOverflow.ellipsis,
      child: message,
    ),
  ),
  persist: false,
  actionOverflowThreshold: .4,
  action: SnackBarAction(
    label: label,
    backgroundColor: c.selection,
    textColor: c.onSelection,
    // Material disables the action immediately. Keep its ink and paper
    // together while the entire notice fades out.
    disabledBackgroundColor: c.selection,
    disabledTextColor: c.onSelection,
    onPressed: onUndo,
  ),
);

/// Inside Suggestions keep the note in the sheet, where a floating bar
/// would cover the input. The button moves below a long message.
class const MarketActionNote({
  required final MarketColors colors,
  required final Widget message,
  required final Widget action,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) => Container(
    margin: const EdgeInsets.fromLTRB(HlSpace.s3, 0, HlSpace.s3, HlSpace.s2),
    padding: const EdgeInsetsDirectional.fromSTEB(
      HlSpace.s4,
      HlSpace.s1,
      HlSpace.s2,
      HlSpace.s1,
    ),
    decoration: BoxDecoration(
      color: colors.notice,
      borderRadius: marketCorners(MarketTokens.round, MarketTokens.tight),
    ),
    child: OverflowBar(
      alignment: MainAxisAlignment.spaceBetween,
      overflowAlignment: OverflowBarAlignment.end,
      spacing: HlSpace.s2,
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(vertical: HlSpace.s1),
          child: DefaultTextStyle(
            style: MarketType.row.copyWith(color: colors.onNotice),
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            child: message,
          ),
        ),
        action,
      ],
    ),
  );
}

/// A temporary interruption. The enclosing button supplies its leading
/// icon, hit area and single accessible label. Keep the optional action in
/// the flow of the sentence so it never squeezes text into a narrow column.
class const MarketStatusText({
  required final MarketColors colors,
  required final String title,
  final String? detail,
  final String? action,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.start,
    spacing: HlSpace.s1,
    children: [
      Text(title, style: MarketType.row.copyWith(color: colors.pending)),
      if (detail != null || action != null)
        Text.rich(
          TextSpan(
            text: detail,
            children: [
              if (action case final label?) ...[
                if (detail != null) const TextSpan(text: '  '),
                TextSpan(
                  text: label,
                  style: TextStyle(
                    decoration: TextDecoration.underline,
                    decorationColor: colors.text,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ],
          ),
          style: MarketType.detail.copyWith(color: colors.text),
        ),
    ],
  );
}

/// Only for a change that was refused. The queue no longer holds the
/// operation, so the sync button could not retry it.
/// Offer a close button when the notice floats over a sheet's controls.
SnackBar marketRejection(
  MarketColors c,
  String text, {
  VoidCallback? dismiss,
}) => _result(c, text, Icons.error_outline, c.error, dismiss: dismiss);

/// Confirmation of a completed action that has no persistent state on
/// the page, e.g. copying an invite code to the clipboard.
SnackBar marketConfirmation(MarketColors c, String text) =>
    _result(c, text, Icons.check_rounded, c.success);

SnackBar _result(
  MarketColors c,
  String text,
  IconData icon,
  Color ink, {
  VoidCallback? dismiss,
}) => SnackBar(
  backgroundColor: c.field,
  shape: RoundedRectangleBorder(
    side: BorderSide(color: ink, width: 1.5),
    borderRadius: marketCorners(MarketTokens.round, MarketTokens.tight),
  ),
  content: Row(
    spacing: HlSpace.s3,
    children: [
      if (dismiss == null) Icon(icon, size: 24, color: ink),
      Expanded(
        child: Text(
          text,
          style: MarketType.row.copyWith(color: ink),
          maxLines: 3,
          overflow: TextOverflow.ellipsis,
        ),
      ),
      // The sheet messenger sits outside the navigator. A built-in close
      // tooltip would need an Overlay, so name this control on its icon.
      if (dismiss != null)
        Builder(
          builder: (context) => IconButton(
            style: marketMenuIcon(c, quiet: true),
            onPressed: dismiss,
            icon: Icon(
              Icons.close_rounded,
              semanticLabel: MaterialLocalizations.of(context).closeButtonLabel,
            ),
          ),
        ),
    ],
  ),
  persist: false,
);
