import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_sheet_body.dart';
import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// Both entry points use the root navigator, outside the list's theme.
/// Take the palette once, including for a hint that jumps right to Invite.
Future<void> showSharingSheet(BuildContext context, Widget sheet) {
  final palette = marketEnabled(context.read<Flags?>())
      ? context.read<MarketPreference?>()?.state ?? MarketPalette.pickle
      : null;
  final c = palette?.of(Theme.of(context).brightness);
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    useRootNavigator: true,
    showDragHandle: palette == null,
    backgroundColor: c?.paper,
    clipBehavior: palette == null ? null : Clip.antiAlias,
    sheetAnimationStyle: palette == null
        ? null
        : hlReduceMotion(context)
        ? AnimationStyle.noAnimation
        : const AnimationStyle(
            curve: HlEasing.standard,
            reverseCurve: HlEasing.exit,
            duration: HlDuration.medium,
            reverseDuration: HlDuration.short,
          ),
    builder: (_) =>
        palette == null ? sheet : MarketSurface(palette: palette, child: sheet),
  );
}

/// The same page keeps its state. The Market sheet moves to the new height
/// with the new page visible from the first frame. No overlapping labels,
/// disappearing content or actions from the previous page.
class const SharingPages({
  required final Widget page,
  final bool resize = false,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    if (activeMarketColors(context) != null) {
      return resize ? MarketSheetBody(child: page) : page;
    }
    final duration = hlMotion(context, HlDuration.short);
    final pages = AnimatedSwitcher(
      duration: duration,
      layoutBuilder: _topAligned,
      child: page,
    );
    if (!resize) {
      return pages;
    }
    return AnimatedSize(
      duration: duration,
      alignment: Alignment.topCenter,
      child: pages,
    );
  }

  static Widget _topAligned(Widget? current, List<Widget> previous) =>
      Stack(alignment: Alignment.topCenter, children: [...previous, ?current]);
}

/// On the first page the same down arrow as Suggestions dismisses the
/// sheet. Deeper pages have a separate Back and Close, even when scrolled.
class const SharingHeader({
  required final String title,
  final ({String label, VoidCallback go})? back,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final colors = marketColors(context);
    final l10n = AppLocalizations.of(context);
    Widget button(String key, String label, IconData icon, VoidCallback tap) =>
        IconButton(
          key: ValueKey(key),
          tooltip: label,
          style: marketControl(colors, onCover: true, title: true).copyWith(
            minimumSize: const WidgetStatePropertyAll(
              Size.square(HlSize.target),
            ),
          ),
          icon: Icon(icon),
          onPressed: tap,
        );
    final close = button(
      'switcher-close',
      l10n.close,
      back == null ? Icons.keyboard_arrow_down : Icons.close,
      () => Navigator.of(context).pop(),
    );
    final palette = marketPalette(context);
    if (back case final destination?) {
      final height =
          MediaQuery.sizeOf(context).height -
          MediaQuery.viewInsetsOf(context).bottom;
      return MarketSign(
        colors: colors,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(4, 4, 4, 12),
          // A title extending below its own viewport must not interleave
          // an action from the sheet body between Back and Close.
          child: FocusTraversalGroup(
            policy: ReadingOrderTraversalPolicy(
              requestFocusCallback: revealFocus,
            ),
            child: Row(
              spacing: HlSpace.s1,
              children: [
                button(
                  'switcher-back',
                  l10n.switcherBack(destination.label),
                  Icons.arrow_back,
                  destination.go,
                ),
                Expanded(
                  // The list name can be 60 characters long. Keep both exits
                  // fixed and leave room for the first action under the sign.
                  child: ConstrainedBox(
                    constraints: BoxConstraints(maxHeight: height * .45),
                    child: _NestedTitle(title, colors),
                  ),
                ),
                close,
              ],
            ),
          ),
        ),
      );
    }
    return MarketHeader(
      title: title,
      leading: close,
      palette: palette,
      wrapTitle: true,
    );
  }
}

/// Only a name taller than its own viewport joins keyboard traversal.
/// Give it the same page and arrow scrolling as the rest of the sheet.
class const _NestedTitle(final String title, final MarketColors colors)
    extends StatefulWidget {
  @override
  State<_NestedTitle> createState() => _NestedTitleState();
}

class _NestedTitleState() extends State<_NestedTitle> {
  var _scrolls = false;
  var _focused = false;

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.symmetric(vertical: _scrolls ? 2 : 0),
    child:
        NotificationListener<ScrollMetricsNotification>(
          onNotification: (event) {
            final scrolls = event.metrics.maxScrollExtent > 0;
            if (_scrolls != scrolls) {
              setState(() => _scrolls = scrolls);
            }
            return false;
          },
          child: SingleChildScrollView(
            primary: false,
            child: FocusableActionDetector(
              enabled: _scrolls,
              includeFocusSemantics: false,
              onShowFocusHighlight: (value) => setState(() => _focused = value),
              shortcuts: const {
                SingleActivator(LogicalKeyboardKey.arrowDown): ScrollIntent(
                  direction: AxisDirection.down,
                ),
                SingleActivator(LogicalKeyboardKey.arrowUp): ScrollIntent(
                  direction: AxisDirection.up,
                ),
              },
              child: MarketHeaderTitle(
                widget.title,
                widget.colors.onCover,
                inScrollView: true,
              ),
            ),
          ),
        ).withMarketFocus(
          _scrolls && _focused,
          marketCorners(MarketTokens.smallRound, MarketTokens.smallTight),
          widget.colors.focusOnCover,
        ),
  );
}
