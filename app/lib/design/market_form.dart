import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:flutter/rendering.dart' show RenderProxyBox;
import 'package:material_ui/material_ui.dart';

/// Keep the same palette across the root navigator, even when the caller
/// sits above the Market surface. Lift the entire form with the keyboard.
Future<T?> showMarketForm<T>(
  BuildContext context,
  Widget content, {
  MarketPalette? palette,
}) {
  final effective = palette ?? marketPalette(context);
  return showModalBottomSheet<T>(
    context: context,
    useRootNavigator: true,
    useSafeArea: true,
    isScrollControlled: true,
    showDragHandle: false,
    clipBehavior: Clip.antiAlias,
    backgroundColor: effective.of(Theme.of(context).brightness).paper,
    sheetAnimationStyle: hlReduceMotion(context)
        ? AnimationStyle.noAnimation
        : null,
    builder: (context) => MarketSurface(
      palette: effective,
      child: Padding(
        padding: EdgeInsets.only(
          bottom: MediaQuery.viewInsetsOf(context).bottom,
        ),
        child: content,
      ),
    ),
  );
}

/// Confine form fields to this sheet, including any search or create fields
/// revealed by its pickers. A large font can grow past the minimum target.
InputDecorationThemeData marketInputs(MarketColors c) {
  // The focus and idle outlines can have similar luminance. Reserve the
  // full ring on previously unpainted field pixels, even on the sign.
  const contour = 1.5;
  const focused = contour + HlFocus.ringWidth;
  OutlineInputBorder edge(Color color, double width) => OutlineInputBorder(
    borderRadius: marketCorners(
      MarketTokens.smallRound,
      MarketTokens.smallTight,
    ),
    borderSide: BorderSide(color: color, width: width),
  );
  return InputDecorationThemeData(
    filled: true,
    fillColor: c.field,
    isDense: true,
    constraints: const BoxConstraints(minHeight: HlSize.target),
    contentPadding: const EdgeInsets.symmetric(
      vertical: HlSpace.s3,
      horizontal: HlSpace.s3,
    ),
    enabledBorder: edge(c.boundary, contour),
    focusedBorder: edge(c.focus, focused),
    errorBorder: edge(c.error, contour),
    focusedErrorBorder: edge(c.error, focused),
    hintStyle: MarketType.row.copyWith(
      color: c.detail,
      fontWeight: FontWeight.w400,
    ),
    prefixIconColor: c.detail,
    suffixIconColor: c.detail,
  );
}

/// A persistent field label. Exclude its visual copy from the semantics tree.
class const MarketLabel({
  required final String label,
  required final Widget child,
  final bool onCover = false,
  final String? message,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final c = marketColors(context);
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: HlSpace.s1,
      children: [
        Semantics(
          liveRegion: message != null,
          label: message,
          excludeSemantics: true,
          child: _AtFieldWidth(
            child: HlWordWrapText(
              message ?? label,
              style: MarketType.detail.copyWith(
                fontWeight: FontWeight.w700,
                color: onCover ? c.onCover : c.text,
              ),
            ),
          ),
        ),
        Semantics(label: label, child: child),
      ],
    );
  }
}

/// An AlertDialog measures both intrinsic dimensions of its children to
/// choose its width. Let the input determine that width. The label's
/// LayoutBuilder can then wrap to the field and report its full height
/// during layout, once the stretched column has a real width.
class const _AtFieldWidth({required super.child})
    extends SingleChildRenderObjectWidget {
  @override
  RenderObject createRenderObject(BuildContext context) =>
      _RenderAtFieldWidth();
}

class _RenderAtFieldWidth() extends RenderProxyBox {
  @override
  double computeMinIntrinsicWidth(double height) => 0;

  @override
  double computeMaxIntrinsicWidth(double height) => 0;

  @override
  double computeMinIntrinsicHeight(double width) => 0;

  @override
  double computeMaxIntrinsicHeight(double width) => 0;
}

/// When more controls appear below a choice, bring them into the visible
/// region. For long lists show the first option, keeping the trigger nearby.
void revealMarketChoice(BuildContext context) {
  final view = Scrollable.maybeOf(context, axis: Axis.vertical);
  final box = context.findRenderObject();
  if (view == null || box is! RenderBox || !box.hasSize) {
    return;
  }
  view.position.ensureVisible(
    box,
    alignmentPolicy: box.size.height > view.position.viewportDimension
        ? ScrollPositionAlignmentPolicy.explicit
        : ScrollPositionAlignmentPolicy.keepVisibleAtEnd,
    duration: hlMotion(context, HlDuration.medium),
    curve: HlEasing.standard,
  );
}

/// A single heading on the coloured cover of a form.
class const MarketFormTitle(final String text, {super.key})
    extends StatelessWidget {
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: HlSpace.s3),
    child: Semantics(
      header: true,
      child: HlWordWrapText(
        text,
        style:
            (MarketSign.compact(context)
                    ? MarketType.section
                    : MarketType.sheet)
                .copyWith(color: marketColors(context).onCover),
      ),
    ),
  );
}

/// Keep the action and current item in reach while the fields scroll.
/// Release the header first, then the actions as the keyboard or larger
/// text takes up room. The same fields stay mounted across both changes.
class const MarketFormSheet({
  required final Widget header,
  required final Widget form,
  required final MarketButton cancel,
  required final MarketButton done,

  /// Keep an explanatory paragraph or a preview next to its actions
  /// when a stacked footer would leave only a few words visible.
  final bool keepSummary = false,

  /// Keep an action after the material it submits. A shopper should see
  /// attachment controls and a screenshot preview before reaching Send.
  final bool actionsAfterForm = false,
  super.key,
}) extends StatefulWidget {
  @override
  State<MarketFormSheet> createState() => _MarketFormSheetState();
}

class _MarketFormSheetState() extends State<MarketFormSheet> {
  final _sign = GlobalKey();

  @override
  Widget build(BuildContext context) {
    final MarketFormSheet(:header, :form, :done, :cancel) = widget;
    final c = marketColors(context);
    final safe = MediaQuery.paddingOf(context).bottom;
    final scaler = MediaQuery.textScalerOf(context);
    final sign = MarketSign(
      key: _sign,
      colors: c,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(
          HlSpace.s4,
          HlSpace.s2,
          HlSpace.s4,
          20,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Center(
              child: Container(
                width: 32,
                height: 4,
                decoration: BoxDecoration(
                  color: c.onCover.withValues(alpha: .5),
                  borderRadius: BorderRadius.circular(HlRadius.full),
                ),
              ),
            ),
            header,
          ],
        ),
      ),
    );
    return InputDecorationTheme(
      data: marketInputs(c),
      child: LayoutBuilder(
        builder: (context, bounds) {
          final width = bounds.maxWidth - 2 * HlSpace.s4;
          final half = (width - HlSpace.s3) / 2;
          bool fits(String label, double space) {
            final measure = TextPainter(
              text: TextSpan(text: label, style: MarketType.action),
              textDirection: Directionality.of(context),
              textScaler: scaler,
              maxLines: 1,
            )..layout();
            final fits =
                measure.width + 2 * (HlSpace.s3 + HlBorder.width) <= space;
            measure.dispose();
            return fits;
          }

          final stacked = !fits(cancel.label, half) || !fits(done.label, half);
          final inset = safe + HlSpace.s3;
          // Allow room for the label, field and its scrolling margin.
          final available =
              bounds.maxHeight -
              inset -
              (stacked ? 2 : 1) *
                  (HlSize.target + scaler.scale(MarketTokens.button));
          final minForm =
              2 * HlSize.target + 2 * scaler.scale(MarketTokens.body);
          final pin =
              !widget.actionsAfterForm &&
              available >= minForm &&
              !(widget.keepSummary && (stacked || bounds.maxHeight < 400)) &&
              (!stacked ||
                  (fits(cancel.label, width) && fits(done.label, width)));
          final pinHeader = !stacked && available >= 2 * minForm;
          final actions = DecoratedBox(
            decoration: BoxDecoration(
              border: Border(top: BorderSide(color: c.divider)),
            ),
            child: Padding(
              padding: EdgeInsets.fromLTRB(
                HlSpace.s4,
                HlSpace.s3,
                HlSpace.s4,
                inset,
              ),
              child: stacked
                  ? Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      spacing: HlSpace.s2,
                      children: [
                        done.fitWidth(context, width),
                        cancel.fitWidth(context, width),
                      ],
                    )
                  : Row(
                      spacing: HlSpace.s3,
                      children: [
                        Expanded(child: cancel),
                        Expanded(child: done),
                      ],
                    ),
            ),
          );
          return Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (pinHeader) sign else const SizedBox.shrink(),
              Flexible(
                child: SingleChildScrollView(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      if (pinHeader) const SizedBox.shrink() else sign,
                      form,
                      if (!pin) actions,
                    ],
                  ),
                ),
              ),
              if (pin) actions,
            ],
          );
        },
      ),
    );
  }
}
