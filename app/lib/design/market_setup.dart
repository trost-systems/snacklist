import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_form.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

/// Keep the legal links docked when there is room. At large type or
/// with a landscape keyboard they travel with the form so an email or
/// password field can still scroll into view.
bool marketScrollsLegal(BuildContext context) =>
    MarketSign.compact(context) ||
    MediaQuery.sizeOf(context).height -
            MediaQuery.viewInsetsOf(context).bottom <
        360;

/// The first-list, account and join screens share a sign. Carry its colour
/// right under the status bar but keep every control inside the safe area.
class const MarketSetupPage({
  required final MarketPalette palette,
  required final String title,
  required final Widget body,
  final VoidCallback? onBack,
  final Widget? leading,
  final bool showCharacter = true,
  final List<Widget> actions = const [],
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final c = palette.of(Theme.of(context).brightness);
    return MarketSurface(
      palette: palette,
      child: AnnotatedRegion<SystemUiOverlayStyle>(
        value: SystemUiOverlayStyle.dark,
        child: Scaffold(
          body: LayoutBuilder(
            builder: (context, bounds) => Column(
              children: [
                IconButtonTheme(
                  data: IconButtonThemeData(
                    style: marketControl(c, title: true, onCover: true)
                        .copyWith(
                          minimumSize: const WidgetStatePropertyAll(
                            Size.square(HlSize.target),
                          ),
                        ),
                  ),
                  child: MarketHeader(
                    palette: palette,
                    page: true,
                    // Scaffold has already subtracted the keyboard here.
                    pageHeight: bounds.maxHeight,
                    showCharacter: showCharacter,
                    title: title,
                    leading: onBack == null
                        ? leading ?? const SizedBox(width: HlSpace.s3)
                        : BackButton(onPressed: onBack),
                    actions: actions,
                  ),
                ),
                Expanded(
                  child: SafeArea(
                    top: false,
                    bottom: false,
                    child: MarketSetupForm(child: body),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// An already mounted Material button can animate to the new style when
/// the preview flag arrives. Match the regular label's inheritance.
ButtonStyle marketSetupControl(
  BuildContext context,
  MarketColors c, {
  bool borderless = false,
}) => marketControl(c, borderless: borderless).copyWith(
  textStyle: WidgetStatePropertyAll(
    Theme.of(context).textTheme.labelLarge
        ?.merge(MarketType.detail.copyWith(fontWeight: FontWeight.w600)),
  ),
);

/// Leave sign-in providers in charge of their own branded buttons.
class const MarketSetupForm({required final Widget child, super.key})
    extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final c = marketColors(context);
    return Theme(
      data: Theme.of(context).copyWith(
        inputDecorationTheme: marketInputs(c),
        textButtonTheme: TextButtonThemeData(
          style: marketSetupControl(context, c, borderless: true).copyWith(
            backgroundColor: const WidgetStatePropertyAll(Colors.transparent),
          ),
        ),
        outlinedButtonTheme: OutlinedButtonThemeData(
          style: marketSetupControl(context, c),
        ),
        filledButtonTheme: FilledButtonThemeData(style: marketFilled(c)),
      ),
      child: child,
    );
  }
}

/// Build inside the setup surface even when the page creating the button
/// lives above it. Keep the original Material widget and key outside Market.
Widget setupAction({
  required String label,
  required VoidCallback? onPressed,
  Key? key,
  String? busyLabel,
}) => Builder(
  builder: (context) {
    if (activeMarketColors(context) case final c?) {
      return MarketButton(
        key: key,
        colors: c,
        label: label,
        onPressed: onPressed,
        busyLabel: busyLabel,
      );
    }
    return FilledButton(
      key: key,
      onPressed: onPressed,
      child: busyLabel == null
          ? Text(label)
          : const SizedBox.square(
              dimension: 20,
              child: CircularProgressIndicator(strokeWidth: 2),
            ),
    );
  },
);

/// Multiple stores and shopping groups can be selected. Keep the leading
/// space for the check so selecting one does not reflow the other choices.
class const MarketSetupChoice({
  required final String label,
  required final bool selected,
  required final VoidCallback? onPressed,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final c = marketColors(context);
    return MergeSemantics(
      child: Semantics(
        selected: selected,
        child: TextButton(
          onPressed: onPressed,
          style: marketControl(c, selected: selected).copyWith(
            padding: const WidgetStatePropertyAll(
              EdgeInsets.symmetric(
                horizontal: HlSpace.s2,
                vertical: HlSpace.s1,
              ),
            ),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            spacing: HlSpace.s1,
            children: [
              Icon(
                selected ? Icons.check_rounded : Icons.add_rounded,
                size: 18,
              ),
              Flexible(child: Text(label)),
            ],
          ),
        ),
      ),
    );
  }
}
