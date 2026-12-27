import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/market.g.dart';
import 'package:family_groceries/design/market_type.g.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:material_ui/material_ui.dart';

export 'package:family_groceries/design/market.g.dart';
export 'package:family_groceries/design/market_product.dart';
export 'package:family_groceries/design/market_type.g.dart';

/// Only opted-in surfaces set a palette. Null keeps the regular UI.
/// Keep the same widget tree when a remote flag changes mid-entry.
class const MarketScope({
  required final MarketPalette? palette,
  required super.child,
  super.key,
}) extends InheritedTheme {
  // Flutter captures themes when it pushes a popup on the root navigator.
  // Keep the palette there too, including a deliberate opt-out.
  @override
  Widget wrap(BuildContext context, Widget child) =>
      MarketScope(palette: palette, child: child);

  static MarketPalette? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<MarketScope>()?.palette;

  @override
  bool updateShouldNotify(MarketScope oldWidget) =>
      palette != oldWidget.palette;
}

MarketPalette marketPalette(BuildContext context) =>
    MarketScope.maybeOf(context) ?? MarketPalette.pickle;

MarketColors marketColors(BuildContext context) =>
    marketPalette(context).of(Theme.of(context).brightness);

MarketColors? activeMarketColors(BuildContext context) =>
    MarketScope.maybeOf(context)?.of(Theme.of(context).brightness);

/// Put the reading surface, native text selection and notices on the
/// chosen palette. Other tabs keep their own theme.
class const MarketSurface({
  required final MarketPalette? palette,
  required final Widget child,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final c = palette?.of(theme.brightness);
    return MarketScope(
      palette: palette,
      child: Theme(
        data: c == null
            ? theme
            : theme.copyWith(
                // A touch browser can report desktop density. Material
                // gives snackbar buttons their own TextButtonTheme, so
                // protect the 48 px target at the surface as well.
                visualDensity: VisualDensity.standard,
                materialTapTargetSize: MaterialTapTargetSize.padded,
                scaffoldBackgroundColor: c.paper,
                canvasColor: c.paper,
                colorScheme: theme.colorScheme.copyWith(
                  primary: c.text,
                  onPrimary: c.paper,
                  surface: c.paper,
                  surfaceContainerLow: c.field,
                  onSurface: c.text,
                  onSurfaceVariant: c.detail,
                  outline: c.boundary,
                  outlineVariant: c.divider,
                  error: c.error,
                ),
                textTheme: theme.textTheme.apply(
                  bodyColor: c.text,
                  displayColor: c.text,
                ),
                iconTheme: theme.iconTheme.copyWith(color: c.text),
                dividerTheme: theme.dividerTheme.copyWith(color: c.divider),
                dialogTheme: theme.dialogTheme.copyWith(
                  backgroundColor: c.paper,
                  surfaceTintColor: Colors.transparent,
                  // Start from the host styles. AnimatedTheme interpolates
                  // these when a remote preview flag arrives mid-form.
                  titleTextStyle:
                      (theme.dialogTheme.titleTextStyle ??
                              theme.textTheme.headlineSmall)
                          ?.merge(MarketType.sheet)
                          .copyWith(color: c.text),
                  contentTextStyle:
                      (theme.dialogTheme.contentTextStyle ??
                              theme.textTheme.bodyMedium)
                          ?.merge(MarketType.body)
                          .copyWith(color: c.text),
                  shape: RoundedRectangleBorder(
                    borderRadius: marketCorners(
                      MarketTokens.round,
                      MarketTokens.tight,
                    ),
                    side: BorderSide(color: c.boundary),
                  ),
                ),
                bottomSheetTheme: theme.bottomSheetTheme.copyWith(
                  modalBackgroundColor: c.paper,
                  dragHandleColor: c.detail,
                  surfaceTintColor: Colors.transparent,
                ),
                textSelectionTheme: TextSelectionThemeData(
                  cursorColor: c.text,
                  selectionColor: c.highlight,
                  selectionHandleColor: c.detail,
                ),
                filledButtonTheme: FilledButtonThemeData(
                  style: marketFilled(c),
                ),
                snackBarTheme: theme.snackBarTheme.copyWith(
                  backgroundColor: c.notice,
                  // Keep the theme's inherit value when the preview flag
                  // changes while Material is interpolating the two themes.
                  contentTextStyle: theme.textTheme.titleSmall
                      ?.merge(MarketType.row)
                      .copyWith(color: c.onNotice),
                  actionTextColor: c.onNotice,
                  shape: RoundedRectangleBorder(
                    borderRadius: marketCorners(
                      MarketTokens.round,
                      MarketTokens.tight,
                    ),
                  ),
                ),
              ),
        child: child,
      ),
    );
  }
}

BorderRadius marketCorners(double round, double tight) => BorderRadius.only(
  topLeft: Radius.circular(round),
  bottomRight: Radius.circular(round),
  topRight: Radius.circular(tight),
  bottomLeft: Radius.circular(tight),
);

/// A secondary control has no raised edge. Override the legacy tactile
/// builders too, otherwise a second, raised face is drawn behind it.
ButtonStyle marketControl(
  MarketColors c, {
  bool selected = false,
  bool expanded = false,
  bool onCover = false,
  bool title = false,
  bool borderless = false,
}) {
  const stroke = 1.5;
  final framed = !title && !borderless;
  final ink = onCover
      ? c.onCover
      : selected
      ? c.onSelection
      : c.text;
  final surface = onCover
      ? Colors.transparent
      : selected
      ? c.selection
      : expanded
      ? c.highlight
      : c.field;
  final contour = onCover || selected ? ink : c.boundary;
  // Preserve a selected choice while it is locked. A disabled control still
  // has to be legible on a bright cover in the dark theme.
  final muted = onCover || selected
      ? Color.alphaBlend(
          ink.withValues(alpha: .78),
          onCover ? c.cover : c.selection,
        )
      : c.detail;
  final foreground = WidgetStateProperty.resolveWith<Color>(
    (states) => states.contains(WidgetState.disabled) ? muted : ink,
  );
  return withFocusRing(
    ButtonStyle(
      visualDensity: VisualDensity.standard,
      minimumSize: const WidgetStatePropertyAll(Size(0, HlSize.target)),
      backgroundColor: WidgetStatePropertyAll(surface),
      foregroundColor: foreground,
      iconColor: foreground,
      textStyle: WidgetStatePropertyAll(
        title
            ? MarketType.section
            : MarketType.detail.copyWith(fontWeight: FontWeight.w600),
      ),
      padding: WidgetStatePropertyAll(
        EdgeInsets.symmetric(horizontal: title ? HlSpace.s1 : HlSpace.s3),
      ),
      shape: WidgetStatePropertyAll(
        RoundedRectangleBorder(
          borderRadius: marketCorners(
            MarketTokens.smallRound,
            MarketTokens.smallTight,
          ),
        ),
      ),
      side: WidgetStateProperty.resolveWith(
        (states) => !framed
            ? BorderSide.none
            : states.contains(WidgetState.disabled)
            ? BorderSide(color: onCover || selected ? muted : c.divider)
            : BorderSide(color: contour, width: stroke),
      ),
      overlayColor: WidgetStateProperty.resolveWith(
        (states) => states.contains(WidgetState.pressed)
            ? ink.withValues(alpha: .12)
            : states.contains(WidgetState.hovered)
            ? ink.withValues(alpha: .06)
            : Colors.transparent,
      ),
      backgroundBuilder: _plain,
      foregroundBuilder: _plain,
    ),
    onCover || selected ? c.focusOnCover : c.focus,
    // Only the newly covered pixels count towards the focus indicator.
    contour: framed ? stroke : 0,
  );
}

Widget _plain(BuildContext context, Set<WidgetState> states, Widget? child) =>
    child ?? const SizedBox.shrink();

/// Place a ring on the surrounding paper for controls whose own surface
/// uses more than one colour. Keep room for [outerRingReach] on every side.
extension MarketOuterFocus on Widget {
  Widget withMarketFocus(bool focused, BorderRadius shape, Color color) =>
      Stack(
        clipBehavior: Clip.none,
        fit: StackFit.passthrough,
        children: [
          this,
          if (focused)
            Positioned.fill(
              left: -outerRingReach,
              top: -outerRingReach,
              right: -outerRingReach,
              bottom: -outerRingReach,
              child: IgnorePointer(
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    borderRadius:
                        shape +
                        const BorderRadius.all(Radius.circular(outerRingReach)),
                    border: Border.all(color: color, width: HlFocus.ringWidth),
                  ),
                ),
              ),
            ),
        ],
      );
}

/// The phone paints its own icons over our canvas, even when the user has
/// picked a different theme in Snacklist. Browsers own their entire top bar.
Brightness? marketDeviceAppearance(BuildContext context) {
  if (kIsWeb) {
    return null;
  }
  return switch (Theme.of(context).platform) {
    TargetPlatform.iOS ||
    TargetPlatform.android => MediaQuery.platformBrightnessOf(context),
    _ => null,
  };
}

/// Give white icons dark paper. Android can also darken a bright cover
/// behind dark icons, so keep its clock on paper in both appearances.
/// SafeArea consumes the existing inset once, so the controls stay put.
class const MarketPageTop({required final Widget child, super.key})
    extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final appearance = marketDeviceAppearance(context);
    if (appearance == null) {
      return child;
    }
    final separate =
        MediaQuery.paddingOf(context).top > 0 &&
        (appearance == Brightness.dark ||
            Theme.of(context).platform == TargetPlatform.android);
    return ColoredBox(
      color: separate
          ? marketPalette(context).of(appearance).paper
          : Colors.transparent,
      child: SafeArea(
        top: separate,
        left: false,
        right: false,
        bottom: false,
        child: ClipRRect(
          clipBehavior: separate ? Clip.antiAlias : Clip.none,
          borderRadius: const BorderRadius.only(
            topLeft: Radius.circular(MarketTokens.round),
            topRight: Radius.circular(MarketTokens.tight),
          ),
          child: child,
        ),
      ),
    );
  }
}

/// A bright cover with a paper edge, always paired with onCover ink.
class const MarketSign({
  required final MarketColors colors,
  required final Widget child,
  super.key,
}) extends StatelessWidget {
  /// Beyond this point a second line no longer fits the 52 px list bar.
  static bool compact(BuildContext context) =>
      MediaQuery.textScalerOf(context).scale(MarketTokens.body) > 19;

  @override
  Widget build(BuildContext context) => ColoredBox(
    color: colors.cover,
    child: CustomPaint(
      foregroundPainter: _Scallops(colors.paper),
      child: child,
    ),
  );
}

/// A status glyph on Market paper, used where Soft still draws a hex.
class const MarketMark({
  required final IconData icon,
  final double size = 36,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final c = marketColors(context);
    return DecoratedBox(
      decoration: BoxDecoration(
        color: c.field,
        border: Border.all(color: c.boundary),
        borderRadius: marketCorners(
          MarketTokens.smallRound,
          MarketTokens.smallTight,
        ),
      ),
      child: SizedBox.square(
        dimension: size,
        child: Icon(icon, size: size * 0.55, color: c.text),
      ),
    );
  }
}

/// Filled Material buttons on Market paper: rounded, no hex, no sticker
/// shadow. Keep the 48 px target.
ButtonStyle marketFilled(MarketColors c) => withFocusRing(
  ButtonStyle(
    visualDensity: VisualDensity.standard,
    minimumSize: const WidgetStatePropertyAll(Size(0, HlSize.target)),
    backgroundColor: WidgetStateProperty.resolveWith(
      (states) => states.contains(WidgetState.disabled) ? c.field : c.action,
    ),
    foregroundColor: WidgetStateProperty.resolveWith(
      (states) => states.contains(WidgetState.disabled) ? c.detail : c.onAction,
    ),
    iconColor: WidgetStateProperty.resolveWith(
      (states) => states.contains(WidgetState.disabled) ? c.detail : c.onAction,
    ),
    textStyle: const WidgetStatePropertyAll(MarketType.action),
    padding: const WidgetStatePropertyAll(
      EdgeInsets.symmetric(horizontal: HlSpace.s3, vertical: HlSpace.s2),
    ),
    shape: WidgetStatePropertyAll(
      RoundedRectangleBorder(
        borderRadius: marketCorners(
          MarketTokens.smallRound,
          MarketTokens.smallTight,
        ),
      ),
    ),
    elevation: const WidgetStatePropertyAll(0),
    shadowColor: const WidgetStatePropertyAll(Colors.transparent),
    backgroundBuilder: _plain,
    foregroundBuilder: _plain,
  ),
  c.focus,
);

/// The compact Sprig lockup for the first, empty list. Keep the two
/// editions in sync with design/studio/lettering/signatures.mjs.
class const MarketSignature({super.key}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) => Image.asset(
    Theme.of(context).brightness == Brightness.dark
        ? 'assets/market/sprig-reverse.png'
        : 'assets/market/sprig-full.png',
    width: 144,
    height: 40,
    fit: BoxFit.contain,
    excludeFromSemantics: true,
  );
}

class const MarketCharacter(final MarketPalette palette, {super.key})
    extends StatelessWidget {
  @override
  Widget build(BuildContext context) => Image.asset(
    'assets/market/${palette.name}.png',
    width: 68,
    height: 54,
    fit: BoxFit.contain,
    excludeFromSemantics: true,
  );
}

/// Keep the action on the leading edge even when a large title needs
/// the space normally occupied by the character.
class const MarketHeader({
  required final String title,
  required final Widget leading,
  required final MarketPalette palette,
  final bool page = false,
  final bool wrapTitle = false,

  /// Height of the page after the scaffold has removed the keyboard.
  final double pageHeight = double.infinity,

  /// Omit the character on serious or blocking screens.
  final bool showCharacter = true,
  final List<Widget> actions = const [],
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final colors = palette.of(Theme.of(context).brightness);
    final row = Padding(
      padding: EdgeInsets.fromLTRB(4, 2, actions.isEmpty ? 14 : 4, 8),
      child: Row(
        spacing: HlSpace.s1,
        children: [
          leading,
          Expanded(
            child: MarketHeaderTitle(
              title,
              colors.onCover,
              pageHeight: page ? pageHeight : null,
              wrapTitle: wrapTitle,
            ),
          ),
          if (actions.isNotEmpty)
            ...actions
          else if (showCharacter && !MarketSign.compact(context))
            MarketCharacter(palette),
        ],
      ),
    );
    final sign = MarketSign(
      colors: colors,
      child: page
          ? SafeArea(
              bottom: false,
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 520),
                  child: row,
                ),
              ),
            )
          : row,
    );
    return page ? MarketPageTop(child: sign) : sign;
  }
}

/// Fit the sign between the navigation controls. A page gets the height
/// that remains above the keyboard. A sheet can opt in to wrapping.
class const MarketHeaderTitle(
  final String title,
  final Color ink, {
  final double? pageHeight,
  final bool wrapTitle = true,

  /// An enclosing scroll view provides its own height limit for long names.
  final bool inScrollView = false,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) => Semantics(
    header: true,
    child: LayoutBuilder(
      builder: (context, bounds) {
        final scaler = MediaQuery.textScalerOf(context)
            .clamp(maxScaleFactor: 2);
        final compact = MarketSign.compact(context);
        final direction = Directionality.of(context);
        final base = DefaultTextStyle.of(context).style;
        final width = bounds.maxWidth;
        final page = pageHeight != null;
        final height =
            pageHeight ??
            MediaQuery.sizeOf(context).height -
                MediaQuery.viewInsetsOf(context).bottom;

        String wrap(TextStyle style) =>
            hyphenateToFit(title, base.merge(style), scaler, width, direction);

        bool fits(TextStyle role, int lines, TextScaler measureAt) {
          final measure = TextPainter(
            text: TextSpan(text: title, style: base.merge(role)),
            textScaler: measureAt,
            textDirection: direction,
            maxLines: lines,
          )..layout(maxWidth: width);
          final fits =
              !measure.didExceedMaxLines && measure.minIntrinsicWidth <= width;
          measure.dispose();
          return fits;
        }

        var style = MarketType.sheet;
        int? maxLines;
        if (compact) {
          // When the keyboard leaves little room, prefer a single line.
          // Allow a second if a field and its controls will still fit.
          final short = height < 320;
          final lines = switch (height) {
            _ when !page && !wrapTitle => 1,
            < 220 => 1,
            < 480 => 2,
            _ => 3,
          };
          maxLines = lines;
          // Reserve the largest role for headings that stay on one line
          // through 200%. Always render with the actual platform scaler.
          if (short || !fits(style, 1, const TextScaler.linear(2))) {
            style = MarketType.section;
            if (!fits(style, short ? 1 : lines, scaler) ||
                (lines > 1 && wrap(style) != title)) {
              style = style.copyWith(fontSize: MarketTokens.body);
            }
          }
        } else {
          if (!page) {
            maxLines = wrapTitle ? 2 : 1;
          }
          if ((page || wrapTitle) && !fits(style, 2, scaler)) {
            style = MarketType.section;
          }
        }
        if (inScrollView) {
          maxLines = null;
        }
        final text = maxLines == 1 ? title : wrap(style);
        return Text(
          text,
          style: style.copyWith(color: ink),
          textScaler: scaler,
          maxLines: maxLines,
          semanticsLabel: text == title ? null : title,
          softWrap: true,
          overflow: maxLines == null
              ? TextOverflow.visible
              : TextOverflow.ellipsis,
        );
      },
    ),
  );
}

class const _Scallops(final Color paper) extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final brush = Paint()..color = paper;
    final count = (size.width / 18).round().clamp(1, 100);
    final radius = size.width / (count * 2);
    canvas
      ..save()
      ..clipRect(Offset.zero & size);
    for (var i = 0; i < count; i++) {
      canvas.drawCircle(
        Offset((2 * i + 1) * radius, size.height + 2),
        radius,
        brush,
      );
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(_Scallops oldDelegate) => oldDelegate.paper != paper;
}
