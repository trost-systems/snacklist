import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:material_ui/material_ui.dart';

/// No truncation for a person's name or destination. Even at the largest
/// reading size in landscape both decisions remain in the scroll view.
class const MarketConfirm({
  required final MarketColors colors,
  required final String question,
  required final String confirm,
  required final String cancel,
  final String? explanation,
  final Key confirmKey = const ValueKey('market-confirm'),
  final bool destructive = false,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) => MarketDecision(
    colors: colors,
    question: question,
    confirm: confirm,
    confirmKey: confirmKey,
    cancel: cancel,
    destructive: destructive,
    onConfirm: () => Navigator.of(context).pop(true),
    onCancel: () => Navigator.of(context).pop(false),
    child: switch (explanation) {
      final text? => HlWordWrapText(
        text,
        style: MarketType.body.copyWith(color: colors.text),
      ),
      null => null,
    },
  );
}

/// A short choice and a form with consequences use the same two actions.
/// The caller controls availability, validation, side effects and dismissal.
class const MarketDecision({
  required final MarketColors colors,
  required final String question,
  required final Widget? child,
  required final String confirm,
  required final String cancel,
  required final VoidCallback? onConfirm,
  required final VoidCallback? onCancel,

  /// A third choice, such as signing in while leaving setup.
  final String? extra,
  final VoidCallback? onExtra,
  final Key extraKey = const ValueKey('market-extra'),

  /// A long form may ask for acknowledgements first. Follow its last
  /// field with Confirm, keeping Cancel in reach while reading the form.
  final bool confirmAfterContent = false,
  final Key confirmKey = const ValueKey('market-confirm'),
  final Key cancelKey = const ValueKey('market-cancel'),
  final bool destructive = false,
  final bool cancelDestructive = false,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) => Dialog(
    constraints: const BoxConstraints(maxWidth: 520),
    insetPadding: const EdgeInsets.all(HlSpace.s4),
    backgroundColor: colors.paper,
    elevation: 0,
    shape: RoundedRectangleBorder(
      borderRadius: marketCorners(MarketTokens.round, MarketTokens.tight),
      side: BorderSide(color: colors.boundary),
    ),
    child: LayoutBuilder(
      builder: (context, room) {
        final size = MediaQuery.textScalerOf(context)
            .scale(MarketType.action.fontSize!);
        // Keep both choices in reach, even with very long names. In a short
        // landscape window, give the whole dialog one scroll path instead.
        final pinned =
            room.maxHeight >= 156 + size * 8 && room.maxWidth >= size * 5;
        final inset = MarketSign.compact(context) ? HlSpace.s2 : HlSpace.s5;
        final width = room.maxWidth - 2 * inset;
        final submit = MarketButton(
          key: confirmKey,
          colors: colors,
          label: confirm,
          role: destructive ? MarketRole.destructive : MarketRole.primary,
          onPressed: onConfirm,
        ).fitWidth(context, width);
        final actions = Container(
          decoration: pinned && confirmAfterContent
              ? BoxDecoration(
                  border: Border(top: BorderSide(color: colors.divider)),
                )
              : null,
          padding: EdgeInsets.symmetric(
            horizontal: inset,
            vertical: HlSpace.s2,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: HlSpace.s2,
            children: [
              if (!confirmAfterContent) submit,
              if (extra case final extra?)
                MarketButton(
                  key: extraKey,
                  colors: colors,
                  label: extra,
                  role: MarketRole.secondary,
                  onPressed: onExtra,
                ).fitWidth(context, width),
              MarketButton(
                key: cancelKey,
                colors: colors,
                label: cancel,
                role: cancelDestructive
                    ? MarketRole.destructive
                    : MarketRole.secondary,
                onPressed: onCancel,
              ).fitWidth(context, width),
            ],
          ),
        );
        final content = Scrollbar(
          thumbVisibility: true,
          child: SingleChildScrollView(
            primary: true,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(
                    HlSpace.s5,
                    HlSpace.s5,
                    HlSpace.s5,
                    HlSpace.s3,
                  ),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    spacing: HlSpace.s3,
                    children: [
                      Semantics(
                        header: true,
                        namesRoute: true,
                        child: HlWordWrapText(
                          question,
                          style:
                              (MarketSign.compact(context)
                                      ? MarketType.row
                                      : MarketType.sheet)
                                  .copyWith(color: colors.text),
                        ),
                      ),
                      if (child case final body?)
                        DefaultTextStyle(
                          style: MarketType.body.copyWith(color: colors.text),
                          child: body,
                        ),
                    ],
                  ),
                ),
                if (confirmAfterContent)
                  Padding(
                    padding: EdgeInsets.symmetric(
                      horizontal: inset,
                      vertical: HlSpace.s2,
                    ),
                    child: submit,
                  ),
                if (!pinned) actions,
              ],
            ),
          ),
        );
        return Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Flexible(child: content),
            if (pinned) actions,
          ],
        );
      },
    ),
  );
}
