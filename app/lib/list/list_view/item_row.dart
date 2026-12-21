import 'dart:async';

import 'package:family_groceries/core/screen_reader.dart';
import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/hex_checkbox.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/design/product_photo.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/list_view/item_icon.dart';
import 'package:family_groceries/list/list_view/leaving_rows.dart';
import 'package:family_groceries/list/list_view/sheet_peek.dart';
import 'package:family_groceries/list/model.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:visibility_detector/visibility_detector.dart';

/// "6×" for a count, any other quantity as typed; null for one.
String? quantityLabel(String? quantity) => switch (quantity?.trim()) {
  null || '' || '1' => null,
  final q when RegExp(r'^\d+$').hasMatch(q) => '$q×',
  final q => q,
};

/// In a list with two rows of e.g. bananas, identify which one just left.
String tickedLabel(Item item, Iterable<Item> items) {
  final duplicate = items.any(
    (other) =>
        other.id != item.id &&
        other.status == ItemStatus.active &&
        other.name == item.name,
  );
  if (!duplicate) {
    return item.name;
  }
  return [
    [?quantityLabel(item.quantity), item.name].join(' '),
    ?item.brand,
    ?item.properties,
  ].join(' · ');
}

/// An optional source for the active list, supplied by the photo preview.
/// Only the current item's picture replaces its drawing. The normal list
/// does not request, store or share image data.
class const ItemPhotos({
  required final Map<String, ImageProvider<Object>> images,
  required super.child,
  super.key,
}) extends InheritedWidget {
  static ImageProvider<Object>? forItem(BuildContext context, String id) =>
      context.dependOnInheritedWidgetOfExactType<ItemPhotos>()?.images[id];

  @override
  bool updateShouldNotify(ItemPhotos oldWidget) => oldWidget.images != images;
}

/// The checkbox ticks the item. The name and details open the edit sheet,
/// which can move the item to another category or store.
/// Nothing on the row drags or swipes (the order lives in the store's
/// details, Anpassen, job 78): a sideways drag does nothing.
/// Screen readers get edit and delete as actions.
class const ItemRow({
  required final Item item,
  required final Category? category,
  required final LeavingRows leaving,

  /// Not seen yet: tinted, and it reports whether it is on screen.
  required final bool fresh,

  /// The last row of its block has no rule under it.
  required final bool last,
  required final ValueChanged<bool> onVisible,

  /// The tap that ticks, at once. [onTick] follows when the row has closed,
  /// or before that when the row or the app goes away first.
  required final ValueChanged<Item> onTickStart,
  required final ValueChanged<Item> onTick,
  required final ValueChanged<Item> onEdit,

  /// A screen reader's custom action can delete the item.
  required final ValueChanged<Item> onDelete,

  /// Who brings it (job 169b L), "Mia bringt 2 · Du bringst"; null for no
  /// one. A line of its own under the details.
  final String? claims,

  /// The price chip at the row's end (job 190), its own button for
  /// screen readers; null without the prices flag.
  final Widget? priceChip,

  /// The open price editor under the row, outside its tap and semantics.
  final Widget? pricePanel,

  /// Its mark behind the open AE2 sheet (job 490): an added row takes the
  /// fresh tint and the tag „Neu“, the match an outline (job 498) and,
  /// inside it, how to edit or tick the item (job 501).
  final PeekMark? mark,
  final bool returning = false,
  super.key,
}) extends StatefulWidget {
  @override
  State<ItemRow> createState() => _ItemRowState();
}

class _ItemRowState() extends State<ItemRow> with TickerProviderStateMixin {
  /// The way out after a tap, from 0 (open) to 1 (gone): see
  /// [rowLeaveDuration].
  /// Null until the row is ticked.
  AnimationController? _leave;
  late final _returning = widget.returning;

  /// The tick of a leaving row, until it is committed: when the row has
  /// closed, or before that when the row or the app goes away first.
  VoidCallback? _pending;
  Timer? _closed;
  AppLifecycleListener? _lifecycle;

  @override
  void didUpdateWidget(ItemRow oldWidget) {
    super.didUpdateWidget(oldWidget);
    // A refusal or a partner's restore can arrive before Flutter draws
    // the tick. The active row then keeps this State, including its
    // finished, zero-height exit. Retire that exit just as disposal would.
    // While the strike is in flight, unrelated rebuilds must let it finish.
    if (_leave != null &&
        _pending == null &&
        widget.item.status == ItemStatus.active) {
      _leave?.dispose();
      _leave = null;
      scheduleMicrotask(() => oldWidget.leaving.left(oldWidget.item.id));
    }
  }

  @override
  void dispose() {
    if (_leave != null) {
      // Not while the tree is being torn down: the dividers listen, and
      // the tick changes the list.
      final leaving = widget.leaving;
      final id = widget.item.id;
      final pending = _take();
      scheduleMicrotask(() {
        leaving.left(id);
        pending?.call();
      });
    }
    _leave?.dispose();
    super.dispose();
  }

  /// The line draws, the row closes, then the tick commits. With reduced
  /// motion the struck row shows at once and holds for as long before the
  /// tick, so the result is still seen.
  void _tick() {
    if (_leave != null) {
      return;
    }
    final item = widget.item;
    final onTick = widget.onTick;
    widget.onTickStart(item);
    final reader = ScreenReader.of(context);
    final ticked = AppLocalizations.of(context).itemTicked(item.name);
    final leave = AnimationController(vsync: this, duration: rowLeaveDuration);
    setState(() => _leave = leave);
    final reduced = hlReduceMotion(context);
    // Said as the row leaves; the focus stays among the rows instead of
    // going back to the top of the screen.
    _pending = () {
      final next = reader.neighbourOf(
        itemSemanticsId(item.id),
        itemSemanticsId(''),
      );
      onTick(item);
      if (next != null) {
        reader.moveFocus([next]);
      }
      reader.announce(ticked);
    };
    // A hidden app draws no frames, and may never come back.
    _lifecycle = AppLifecycleListener(onHide: _commit);
    if (reduced) {
      leave.value = _struck;
      _closed = Timer(HlDuration.medium, _commit);
    } else {
      widget.leaving.leave(item.id);
      unawaited(leave.forward().whenComplete(_commit));
      // A row that draws no frames (another tab in front) never closes, and
      // would keep its tick until it is shown again. Later than the close,
      // which starts with the next frame.
      _closed = Timer(rowLeaveDuration * 2, _commit);
    }
  }

  void _commit() => _take()?.call();

  /// The tick still to commit, which is no longer pending then.
  VoidCallback? _take() {
    final pending = _pending;
    _pending = null;
    _closed?.cancel();
    _lifecycle?.dispose();
    _lifecycle = null;
    return pending;
  }

  @override
  Widget build(BuildContext context) {
    final item = widget.item;
    final tile = _Tile(
      row: widget,
      leave: _leave,
      checkbox: item.status == ItemStatus.bought ? null : _checkbox(context),
    );
    final watched = widget.fresh
        ? VisibilityDetector(
            key: ValueKey('new-${item.id}'),
            onVisibilityChanged: (info) =>
                widget.onVisible(info.visibleFraction > 0.5),
            child: tile,
          )
        : tile;
    final panel = widget.pricePanel;
    final content = panel == null || _leave != null
        ? watched
        : Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [watched, panel],
          );
    if (!_returning || hlReduceMotion(context)) {
      return content;
    }
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: 1),
      duration: HlDuration.medium,
      curve: HlEasing.standard,
      builder: (_, progress, child) => ClipRect(
        child: Align(
          heightFactor: progress,
          child: Opacity(opacity: progress, child: child),
        ),
      ),
      child: content,
    );
  }

  Widget _checkbox(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final item = widget.item;
    final details = [?item.brand, ?item.properties].join(' · ');
    // The name leads, so the row is found by it; then the details and the
    // quantity, in the order rows have been read since job 15.
    final label = [
      item.name,
      if (details.isNotEmpty) details,
      ?item.quantity,
      ?widget.claims,
      if (widget.fresh || widget.mark == PeekMark.added) l10n.newItem,
      // Job 501 (addendum): the seen hint names touch gestures; a screen
      // reader's are its own.
      if (widget.mark == PeekMark.match || widget.mark == PeekMark.inSheet)
        l10n.addMatchOnListReaderHint(item.name),
    ].join('\n');
    // Keep the existing identifier, reading order and custom actions on
    // the checkbox. Edit and the optional price chip are separate buttons.
    return Semantics(
      identifier: itemSemanticsId(item.id),
      container: true,
      checked: _leave != null,
      label: label,
      onTap: _tick,
      customSemanticsActions: {
        CustomSemanticsAction(label: l10n.editSheet): () => widget.onEdit(item),
        CustomSemanticsAction(label: l10n.delete): () => widget.onDelete(item),
      },
      excludeSemantics: true,
      child: HexCheckbox(
        value: _leave != null,
        outline: widget.mark == PeekMark.inSheet
            ? marketColors(context).text
            : null,
        onChanged: (_) => _tick(),
      ),
    );
  }
}

// The way out of a ticked row runs on one controller: the line draws
// across the name and the row tints ([HlDuration.short]), then the row
// fades and closes its gap as one eased motion ([HlDuration.medium]), so the
// rows below move up instead of jumping when the item goes. A category
// divider whose rows all leave closes on the same curves.
final rowLeaveDuration = HlDuration.short + HlDuration.medium;

/// A list row's `Semantics.identifier`, where the screen reader's focus can
/// be sent (`ScreenReader.moveFocus`).
String itemSemanticsId(String id) => 'item-$id';

/// Where the line is drawn and the close begins.
final _struck =
    HlDuration.short.inMicroseconds / rowLeaveDuration.inMicroseconds;
final _draw = Interval(0, _struck, curve: HlEasing.standard);
final rowLeaveFade = Interval(_struck, 1, curve: HlEasing.exit);
final rowLeaveClose = Interval(_struck, 1, curve: HlEasing.standard);

// The site's `.item`: Bricolage 17/1.25 names, a 28 px emoji column, a
// 10 px gap, 13 px details in medium.
const _nameSize = 17.0;
const _nameLine = 21.25;
const _iconSize = 18.0;
const _iconColumn = 28.0;
const _iconGap = 10.0;
const _detailSize = 13.0;
const _rowPadding = 6.0;

/// The largest text scale of the hint on a match behind the AE2 sheet
/// (job 501).
const _hintMaxScale = 1.3;

/// A row has no contour: its focus ring runs along its own edges.
Path _rowOutline(Rect rect, double outset) =>
    Path()..addRect(rect.inflate(outset));

/// The rule between two rows.
const _hairline = 1.0;

class const _Tile({
  required final ItemRow row,
  required final AnimationController? leave,
  required final Widget? checkbox,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final leave = this.leave;
    if (leave == null) {
      return _content(context, 0);
    }
    return AnimatedBuilder(
      animation: leave,
      builder: (context, _) => ClipRect(
        child: Align(
          alignment: Alignment.topCenter,
          heightFactor: 1 - rowLeaveClose.transform(leave.value),
          child: _content(context, leave.value),
        ),
      ),
    );
  }

  Widget _content(BuildContext context, double t) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final item = row.item;
    final quantity = quantityLabel(item.quantity);
    final details = [?item.brand, ?item.properties].join(' · ');
    final hl = SnacklistColors.of(theme.brightness);
    final drawn = _draw.transform(t);
    final inline = row.mark == PeekMark.inSheet;
    final colors = marketColors(context);
    final market = inline || MarketScope.maybeOf(context) != null;
    final muted = market ? colors.detail : hl.textMuted;
    final used = checkbox == null;
    final iconWidth = market ? 32.0 : _iconColumn;
    final base = inline
        ? colors.highlight
        : row.fresh || row.mark == PeekMark.added
        ? (market ? colors.highlight : hl.honeySoft)
        : scheme.surface;
    // A ticked name turns muted as its line draws, like the site's done row.
    final ink = Color.lerp(
      market ? (used ? muted : colors.text) : scheme.onSurface,
      muted,
      drawn,
    )!;
    final name = TextSpan(
      children: [
        if (quantity != null)
          TextSpan(
            text: '$quantity ',
            style: TextStyle(
              fontWeight: FontWeight.w800,
              color: Color.lerp(
                market ? colors.text : scheme.primary,
                muted,
                drawn,
              ),
              fontFeatures: const [FontFeature.tabularFigures()],
            ),
          ),
        TextSpan(text: item.name),
      ],
      style: DefaultTextStyle.of(context).style.merge(
        market
            ? MarketType.row.copyWith(color: ink)
            : TextStyle(
                fontFamily: HlFont.display,
                fontSize: _nameSize,
                height: _nameLine / _nameSize,
                fontWeight: FontWeight.w700,
                color: ink,
              ),
      ),
    );
    final scaler = MediaQuery.textScalerOf(context);
    final photo = market && !used ? ItemPhotos.forItem(context, item.id) : null;
    final hideArt =
        photo != null || market && scaler.scale(MarketTokens.body) > 22;
    final chip = row.priceChip;
    final start = used
        ? 0.0
        : HlSize.target + (photo == null ? 0 : HlSize.target);
    void activate() {
      if (leave != null) {
        return;
      }
      if (used) {
        row.onTick(item);
      } else {
        row.onEdit(item);
      }
    }

    final content = Container(
      constraints: const BoxConstraints(minHeight: HlSpace.s7),
      alignment: AlignmentDirectional.centerStart,
      // The hairline below keeps its pixel of the row's height.
      padding: EdgeInsetsDirectional.fromSTEB(
        HlSpace.s1,
        _rowPadding,
        chip != null && !market ? _iconGap : HlSpace.s4,
        _rowPadding + (row.last ? 0 : _hairline),
      ),
      child: Row(
        crossAxisAlignment: market
            ? CrossAxisAlignment.center
            : CrossAxisAlignment.start,
        spacing: _iconGap,
        children: [
          if (used)
            SizedBox(
              width: HlSize.target - _iconGap,
              height: _nameLine,
              child: Icon(
                Icons.undo_rounded,
                size: market ? 24 : 20,
                color: market ? colors.text : null,
              ),
            ),
          if (!hideArt && market)
            MarketProduct(item.name)
          else if (!hideArt)
            SizedBox(
              width: iconWidth,
              child: ItemIcon(item.name, size: _iconSize, height: _nameLine),
            ),
          Expanded(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 1,
              children: [
                CustomPaint(
                  foregroundPainter: drawn == 0
                      ? null
                      : StrikePainter(
                          text: name,
                          textScaler: scaler,
                          textDirection: Directionality.of(context),
                          progress: drawn,
                          color: muted,
                        ),
                  child: Text.rich(name, textScaler: scaler),
                ),
                // In the short strip above the adjustment sheet, the note
                // has its own editable chip below. Give the name that room.
                if (details.isNotEmpty &&
                    !(hideArt && row.mark == PeekMark.added))
                  Text(
                    details,
                    style: market
                        ? MarketType.hint.copyWith(color: colors.detail)
                        : TextStyle(
                            fontSize: _detailSize,
                            height: 1.3,
                            fontWeight: FontWeight.w500,
                            color: Color.lerp(
                              scheme.onSurfaceVariant,
                              hl.textMuted,
                              drawn,
                            ),
                          ),
                  ),
                if (row.claims case final claims?)
                  Text(
                    claims,
                    key: ValueKey('claims-${item.id}'),
                    style: TextStyle(
                      fontSize: _detailSize,
                      height: 1.3,
                      fontWeight: FontWeight.w700,
                      color: Color.lerp(scheme.primary, muted, drawn),
                    ),
                  ),
                // Job 501: on the row it is about, not over
                // the sheet's rows; in the row's label already.
                if (row.mark == PeekMark.match)
                  ExcludeSemantics(
                    child: Padding(
                      key: ValueKey('on-list-hint-${item.id}'),
                      padding: const EdgeInsets.only(top: 2),
                      child: Text(
                        AppLocalizations.of(context)
                            .addMatchOnListHint(item.name),
                        // With the row's name at 200 % it still
                        // fits above the sheet and the keyboard
                        // of a 667 pt phone; the row's label
                        // says it in full to screen readers.
                        textScaler: scaler.clamp(maxScaleFactor: _hintMaxScale),
                        style: TextStyle(
                          fontSize: 14,
                          height: 1.2,
                          fontWeight: FontWeight.w600,
                          color: scheme.primary,
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
          if (inline)
            Row(
              mainAxisSize: MainAxisSize.min,
              spacing: HlSpace.s1,
              children: [
                Icon(Icons.edit_outlined, size: 16, color: colors.text),
                if (MediaQuery.sizeOf(context).width > 340 &&
                    scaler.scale(14) < 18)
                  Text(
                    AppLocalizations.of(context).editSheet,
                    style: TextStyle(
                      color: colors.text,
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
              ],
            ),
          if (row.mark == PeekMark.added)
            _NewTag(key: ValueKey('peek-tag-${item.id}')),
        ],
      ),
    );
    final body = FocusRingInkWell(
      color: market ? colors.focus : null,
      outline: _rowOutline,
      onTap: activate,
      onSecondaryTap: used ? null : activate,
      excludeFromSemantics: true,
      splashFactory: NoSplash.splashFactory,
      highlightColor: market ? colors.field : scheme.surfaceContainer,
      child: content,
    );
    final editable = used
        ? body
        : Semantics(
            container: true,
            button: true,
            label: [
              AppLocalizations.of(context).editSheet,
              item.name,
              ?item.quantity,
              ?item.brand,
              ?item.properties,
            ].join(' · '),
            onTap: activate,
            excludeSemantics: true,
            child: body,
          );
    final targets = <Widget>[
      if (checkbox case final box?)
        PositionedDirectional(
          start: 0,
          width: HlSize.target,
          top: 0,
          bottom: 0,
          child: box,
        ),
      if (photo != null)
        PositionedDirectional(
          start: HlSize.target,
          width: HlSize.target,
          top: 0,
          bottom: 0,
          child: Center(
            child: IgnorePointer(
              ignoring: leave != null,
              child: MarketPhotoButton(
                key: ValueKey('product-photo-${item.id}'),
                image: photo,
                name: item.name,
              ),
            ),
          ),
        ),
      Padding(
        padding: EdgeInsetsDirectional.only(start: start),
        child: editable,
      ),
    ];
    return Material(
      color: Color.lerp(base, market ? colors.highlight : hl.mintSoft, drawn),
      borderRadius: inline
          ? marketCorners(MarketTokens.smallRound, MarketTokens.smallTight)
          : null,
      clipBehavior: inline ? Clip.antiAlias : Clip.none,
      child: CallbackShortcuts(
        bindings: {
          if (!used) const SingleActivator(LogicalKeyboardKey.f2): activate,
        },
        child: Opacity(
          opacity: 1 - rowLeaveFade.transform(t),
          child: Stack(
            fit: StackFit.passthrough,
            children: [
              if (chip == null)
                ...targets
              else
                _PricedItem(
                  body: Stack(fit: StackFit.passthrough, children: targets),
                  price: chip,
                  hasPrice: item.price != null,
                  leading: start,
                  divider: !row.last,
                ),
              if (row.mark == PeekMark.match)
                Positioned.fill(
                  key: ValueKey('peek-match-${item.id}'),
                  child: IgnorePointer(
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        border: Border.all(color: scheme.primary, width: 2),
                      ),
                    ),
                  ),
                ),
              // Between rows of a section, a hairline from the name's start
              // to the content's end, like the category dividers' rules.
              if (!row.last)
                PositionedDirectional(
                  start:
                      (used ? HlSize.target : start) +
                      HlSpace.s1 +
                      (hideArt ? 0 : iconWidth + _iconGap),
                  end: HlSpace.s4,
                  bottom: 0,
                  height: _hairline,
                  child: ColoredBox(color: scheme.outlineVariant),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

/// The price has its own tap and keyboard target, outside the edit action.
/// Keep a readable share of the line for the name. At reading sizes use
/// the full width for each instead of squeezing both into one line.
class const _PricedItem({
  required final Widget body,
  required final Widget price,
  required final bool hasPrice,
  required final double leading,
  required final bool divider,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, bounds) {
      final size = MediaQuery.textScalerOf(context).scale(MarketTokens.body);
      final width = bounds.maxWidth - leading - HlSpace.s4;
      final market = activeMarketColors(context) != null;
      // The unpriced action on a classic row has a known width. Keep it
      // alongside the name. A monetary amount may need the full line.
      final flexible = market || hasPrice;
      final column =
          (flexible && (size > 22 || width < size * 13)) || width < 220;
      final target = Padding(
        padding: EdgeInsetsDirectional.only(
          end: HlSpace.s4,
          bottom: market && divider ? _hairline : 0,
        ),
        child: !market && divider
            ? Transform.translate(
                offset: const Offset(0, -_hairline / 2),
                child: price,
              )
            : price,
      );
      if (column) {
        return Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            body,
            Align(alignment: AlignmentDirectional.centerEnd, child: target),
          ],
        );
      }
      return IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Expanded(child: body),
            if (flexible)
              ConstrainedBox(
                constraints: BoxConstraints(maxWidth: width * .45 + HlSpace.s4),
                child: target,
              )
            else
              target,
          ],
        ),
      );
    },
  );
}

/// „Neu“ on honey at the end of a row added behind the AE2 sheet; the word
/// is in the row's label already.
class const _NewTag({super.key}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final hl = SnacklistColors.of(Theme.of(context).brightness);
    final market = activeMarketColors(context);
    return Padding(
      padding: const EdgeInsets.only(top: 2),
      child: ExcludeSemantics(
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: market?.selection ?? hl.honey,
            borderRadius: BorderRadius.circular(HlSoft.sm),
          ),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
            child: Text(
              AppLocalizations.of(context).newItem,
              style: TextStyle(
                fontSize: 12,
                height: 1.3,
                fontWeight: FontWeight.w700,
                color: market?.onSelection ?? hl.onHoney,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// The strike-through of a ticked name: one line per line of text, as wide
/// as the words on it, drawn left to right and line after line as
/// [progress] runs from 0 to 1. It lays [text] out as the [RichText] it
/// covers does, at the width it was given.
class const StrikePainter({
  required final TextSpan text,
  required final TextScaler textScaler,
  required final TextDirection textDirection,
  required final double progress,
  required final Color color,
}) extends CustomPainter {
  static const thickness = HlBorder.width;

  /// Past the first and last letter, so the line reads as crossing out.
  static const overhang = 2.0;

  /// The full lines at [size], before [progress] cuts them.
  List<Rect> lines(Size size) {
    final painter = TextPainter(
      text: text,
      textScaler: textScaler,
      textDirection: textDirection,
    )..layout(maxWidth: size.width);
    // Through the middle of the lowercase letters.
    final lift = textScaler.scale(text.style?.fontSize ?? 14) * 0.28;
    final lines = [
      for (final line in painter.computeLineMetrics())
        if (line.width > 0)
          Rect.fromCenter(
            center: Offset(line.left + line.width / 2, line.baseline - lift),
            width: line.width + 2 * overhang,
            height: thickness,
          ),
    ];
    painter.dispose();
    return lines;
  }

  @override
  void paint(Canvas canvas, Size size) {
    final lines = this.lines(size);
    var left = progress * lines.fold(0.0, (sum, line) => sum + line.width);
    final paint = Paint()..color = color;
    for (final line in lines) {
      if (left <= 0) {
        break;
      }
      final width = left < line.width ? left : line.width;
      left -= width;
      canvas.drawRRect(
        RRect.fromRectAndRadius(
          Rect.fromLTWH(line.left, line.top, width, line.height),
          const Radius.circular(thickness),
        ),
        paint,
      );
    }
  }

  @override
  bool shouldRepaint(StrikePainter old) =>
      old.progress != progress ||
      old.color != color ||
      old.text != text ||
      old.textScaler != textScaler ||
      old.textDirection != textDirection;
}
