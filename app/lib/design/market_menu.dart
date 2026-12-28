import 'package:family_groceries/core/pop_if_current.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:flutter/semantics.dart';
import 'package:material_ui/material_ui.dart';

/// A flat, anchored popup with the same boundary as a form field.
MenuStyle marketPopupStyle(MarketColors c) => MenuStyle(
  elevation: const WidgetStatePropertyAll(0),
  backgroundColor: WidgetStatePropertyAll(c.paper),
  padding: const WidgetStatePropertyAll(EdgeInsets.all(HlSpace.s1)),
  shape: WidgetStatePropertyAll(
    RoundedRectangleBorder(
      borderRadius: marketCorners(MarketTokens.round, MarketTokens.tight),
      side: BorderSide(color: c.boundary),
    ),
  ),
);

/// A disclosure is one button. Keep its label, chevron and expanded state
/// together, separate from the controls revealed below it.
class const MarketDisclosureRow({
  required final String label,
  required final bool expanded,
  required final VoidCallback onTap,
  final IconData? icon,
  final String? detail,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) => MergeSemantics(
    child: Semantics(
      expanded: expanded,
      child: MarketMenuRow(
        label: label,
        icon: icon,
        detail: detail,
        end: Icon(
          expanded ? Icons.expand_less : Icons.expand_more,
          color: marketColors(context).detail,
        ),
        onTap: onTap,
      ),
    ),
  );
}

/// The tap target to open a list and the target to manage it are siblings.
/// The highlight belongs to both. Only the name carries selected semantics.
/// Keep the entire name on screen, even for near-identical destinations.
class const MarketMenuRow({
  required final String label,
  final IconData? icon,
  final String? semanticsLabel,
  final Widget? illustration,

  /// A non-interactive badge or destination hint inside the row's target.
  /// A separately tappable trailing control belongs in [action] instead.
  final Widget? end,
  final String? detail,
  final Widget? extra,
  final bool chevron = false,
  final Map<CustomSemanticsAction, VoidCallback>? moveActions,
  final VoidCallback? onTap,

  /// Optional independent control before the row (for example its position).
  /// Unlike [illustration], this stays available at large text sizes.
  final Widget? leadingAction,
  final Widget? action,

  /// Give long descriptions the full row at large text sizes, keeping
  /// management and selection as separate targets.
  final bool stackActionAtLargeText = false,
  final bool? selected,
  final bool destructive = false,
  final Key? checkKey,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final c = marketColors(context);
    final current = selected ?? false;
    final ink = destructive ? c.error : c.text;
    final large = MarketSign.compact(context);
    final marker = current
        ? Container(
            key: checkKey,
            height: 32,
            width: 32,
            decoration: BoxDecoration(
              color: c.selection,
              border: Border.all(color: c.selectionEdge, width: HlBorder.width),
              borderRadius: marketCorners(
                MarketTokens.smallRound,
                MarketTokens.smallTight,
              ),
            ),
            child: Icon(Icons.check_rounded, color: c.onSelection, size: 23),
          )
        : illustration ??
              SizedBox(
                width: 32,
                child: Icon(
                  icon,
                  size: 23,
                  color: destructive ? ink : c.detail,
                ),
              );
    // At large sizes let the title use both columns. A current list
    // still has a check, never just a different background colour.
    final content = Row(
      spacing: HlSpace.s3,
      children: [
        if ((!large && (current || illustration != null || icon != null)) ||
            (current && action == null))
          marker,
        Expanded(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: HlSpace.s1,
            children: [
              HlWordWrapText(
                label,
                semanticsLabel: semanticsLabel,
                style:
                    (large || selected == null
                            ? MarketType.row
                            : MarketType.section)
                        .copyWith(color: ink),
              ),
              if (detail case final text?)
                HlWordWrapText(
                  text,
                  style: MarketType.detail.copyWith(color: c.detail),
                ),
              ?extra,
            ],
          ),
        ),
        ?end,
        if (chevron) Icon(Icons.chevron_right, color: c.detail),
      ],
    );
    const padding = EdgeInsets.symmetric(horizontal: HlSpace.s3, vertical: 10);
    final stack = large && stackActionAtLargeText && action != null;
    final row = Row(
      crossAxisAlignment: large && leadingAction != null
          ? CrossAxisAlignment.start
          : CrossAxisAlignment.center,
      children: [
        if (leadingAction case final leading?)
          Padding(
            padding: EdgeInsetsDirectional.only(
              start: HlSpace.s1,
              top: large ? HlSpace.s2 : 0,
            ),
            child: leading,
          ),
        Expanded(
          child: onTap == null
              ? Padding(padding: padding, child: content)
              : TextButton(
                  style: marketControl(c, title: true).copyWith(
                    backgroundColor: const WidgetStatePropertyAll(
                      Colors.transparent,
                    ),
                    padding: const WidgetStatePropertyAll(padding),
                  ),
                  onPressed: onTap,
                  // Expose selection and reorder actions on the named button.
                  child: Semantics(
                    selected: selected,
                    customSemanticsActions: moveActions,
                    child: content,
                  ),
                ),
        ),
        if (action case final trailing? when !stack)
          Padding(
            padding: const EdgeInsetsDirectional.only(end: HlSpace.s1),
            child: large && selected != null
                ? Column(
                    mainAxisSize: MainAxisSize.min,
                    spacing: HlSpace.s2,
                    children: [marker, trailing],
                  )
                : trailing,
          ),
      ],
    );
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: HlSpace.s3, vertical: 2),
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: current ? c.highlight : null,
          borderRadius: marketCorners(MarketTokens.round, MarketTokens.tight),
        ),
        child: stack
            ? Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  row,
                  Padding(
                    padding: const EdgeInsetsDirectional.only(
                      end: HlSpace.s1,
                      bottom: HlSpace.s1,
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.end,
                      spacing: HlSpace.s2,
                      children: [if (selected != null) marker, ?action],
                    ),
                  ),
                ],
              )
            : row,
      ),
    );
  }
}

/// A label with its own action. At reading sizes that would squeeze the
/// name into a sliver, let both take the full width in reading order.
class const MarketActionLine({
  required final Widget label,
  required final Widget action,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, bounds) {
      final scale = MediaQuery.textScalerOf(context).scale(MarketTokens.body);
      if (bounds.maxWidth < 17 * scale) {
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: HlSpace.s2,
          children: [label, action],
        );
      }
      return Row(
        spacing: HlSpace.s2,
        children: [
          Expanded(child: label),
          action,
        ],
      );
    },
  );
}

ButtonStyle marketMenuIcon(MarketColors c, {bool quiet = false}) =>
    marketControl(c, title: quiet).copyWith(
      backgroundColor: quiet
          ? const WidgetStatePropertyAll(Colors.transparent)
          : null,
      minimumSize: const WidgetStatePropertyAll(Size.square(HlSize.target)),
      padding: const WidgetStatePropertyAll(EdgeInsets.all(HlSpace.s2)),
    );

/// Keep the close button in reach while choices or details scroll. The
/// body supplies its own bottom inset so it can also host an input.
class const MarketMenuSheet({
  required final String title,
  required final Key closeKey,
  required final MarketPalette palette,
  required final Widget child,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final c = palette.of(Theme.of(context).brightness);
    return MarketSurface(
      palette: palette,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          MarketHeader(
            palette: palette,
            title: title,
            wrapTitle:
                MediaQuery.sizeOf(context).height -
                    MediaQuery.viewInsetsOf(context).bottom >=
                300,
            leading: IconButton(
              key: closeKey,
              style: marketControl(c, title: true, onCover: true).copyWith(
                minimumSize: const WidgetStatePropertyAll(
                  Size.square(HlSize.target),
                ),
              ),
              tooltip: AppLocalizations.of(context).close,
              onPressed: () => popIfCurrent(context),
              icon: const Icon(Icons.keyboard_arrow_down),
            ),
          ),
          Flexible(child: child),
        ],
      ),
    );
  }
}

/// Headings keep sentence case across menus, sharing and preference rows.
class const MarketSectionTitle(
  final String text, {
  final Widget? badge,
  final bool inset = true,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) => Semantics(
    header: true,
    child: Padding(
      padding: EdgeInsets.fromLTRB(
        inset ? 24 : 0,
        HlSpace.s4,
        inset ? HlSpace.s4 : 0,
        HlSpace.s2,
      ),
      child: Row(
        spacing: HlSpace.s2,
        children: [
          Expanded(
            child: HlWordWrapText(
              text,
              style: MarketType.section.copyWith(
                color: marketColors(context).text,
              ),
            ),
          ),
          ?badge,
        ],
      ),
    ),
  );
}

/// Two short actions share a line on a phone. Preserve the reading
/// order and stack them when the labels need the width.
class const MarketActionGrid({required final List<Widget> actions, super.key})
    extends StatelessWidget {
  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, bounds) {
      final one =
          bounds.maxWidth <
          17 * MediaQuery.textScalerOf(context).scale(MarketTokens.body);
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: HlSpace.s2,
        children: [
          for (var i = 0; i < actions.length; i += one ? 1 : 2)
            if (one || i + 1 == actions.length)
              actions[i]
            else
              Row(
                spacing: HlSpace.s2,
                children: [
                  Expanded(child: actions[i]),
                  Expanded(child: actions[i + 1]),
                ],
              ),
        ],
      );
    },
  );
}

/// Compact, flat actions. A long label gets a second line or a row of
/// its own, never a smaller type size or tap target.
class const MarketAction({
  required final String label,
  required final VoidCallback? onPressed,
  final IconData? icon,
  final String? semanticsLabel,
  final bool destructive = false,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final c = marketColors(context);
    final color = onPressed == null
        ? c.detail
        : destructive
        ? c.error
        : c.text;
    final text = HlWordWrapText(
      label,
      textAlign: TextAlign.center,
      semanticsLabel: semanticsLabel,
      style: MarketType.row.copyWith(color: color),
    );
    return TextButton(
      style: marketControl(c).copyWith(
        padding: const WidgetStatePropertyAll(
          EdgeInsets.symmetric(horizontal: HlSpace.s3, vertical: HlSpace.s2),
        ),
      ),
      onPressed: onPressed,
      child: icon == null || MarketSign.compact(context)
          ? text
          : Row(
              mainAxisSize: MainAxisSize.min,
              spacing: HlSpace.s2,
              children: [
                Icon(icon, color: color, size: 20),
                Flexible(child: text),
              ],
            ),
    );
  }
}

/// A failed section can recover without closing the sheet or repeating
/// the user's last write. Name the problem on the retry target as well.
class const MarketRetryLine({
  required final String message,
  required final VoidCallback? retry,
  required final Key retryKey,
  final Key? messageKey,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final label = AppLocalizations.of(context).retry;
    return Semantics(
      liveRegion: true,
      child: MarketActionLine(
        label: Text(
          message,
          key: messageKey,
          style: MarketType.row.copyWith(color: marketColors(context).error),
        ),
        action: MarketAction(
          key: retryKey,
          label: label,
          semanticsLabel: '$label · $message',
          onPressed: retry,
        ),
      ),
    );
  }
}
