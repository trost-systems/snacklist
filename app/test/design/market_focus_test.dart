import 'dart:typed_data';

import 'package:family_groceries/core/localizations.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_setup.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/settings/market_picker.dart';
import 'package:flutter/rendering.dart' show RenderRepaintBoundary;
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'market_fixture.dart';

void main() {
  setUp(() {
    final manager = FocusManager.instance;
    final previous = manager.highlightStrategy;
    manager.highlightStrategy = FocusHighlightStrategy.alwaysTraditional;
    addTearDown(() => manager.highlightStrategy = previous);
  });

  for (final palette in MarketPalette.values) {
    for (final mode in Brightness.values) {
      final c = palette.of(mode);
      testWidgets(
        'focus outside the selected ${palette.name} tile in ${mode.name}',
        (tester) async {
          final preference = MarketPreference(PaletteCache(name: palette.name));
          addTearDown(preference.close);
          tester.view
            ..devicePixelRatio = 1
            ..physicalSize = const Size(358, 780);
          addTearDown(tester.view.reset);
          final frame = GlobalKey();
          await tester.pumpWidget(
            BlocProvider.value(
              value: preference,
              child: MaterialApp(
                debugShowCheckedModeBanner: false,
                theme: appTheme(mode),
                locale: const Locale('de'),
                localizationsDelegates: appLocalizationsDelegates,
                supportedLocales: AppLocalizations.supportedLocales,
                home: MarketSurface(
                  palette: palette,
                  child: Scaffold(
                    body: RepaintBoundary(
                      key: frame,
                      child: ColoredBox(
                        color: c.paper,
                        child: const MarketThemePicker(),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          );
          await tester.pumpAndSettle();
          final tile = find.byKey(ValueKey('list-theme-${palette.name}'));
          final radio = tester.widget<RawRadio<MarketPalette>>(
            find.descendant(
              of: tile,
              matching: find.byType(RawRadio<MarketPalette>),
            ),
          );
          final rect = tester.getRect(tile);
          // Sample the straight edge against the sign and against paper.
          // Selection, a gap and a second ring should remain distinct.
          final box = tester.renderObject<RenderRepaintBoundary>(
            find.byKey(frame),
          );
          Future<Uint8List> pixels() async => (await tester.runAsync(() async {
            final image = await box.toImage();
            try {
              return (await image.toByteData())!.buffer.asUint8List();
            } finally {
              image.dispose();
            }
          }))!;
          final before = await pixels();
          radio.focusNode.requestFocus();
          await tester.pumpAndSettle();
          final focused = await pixels();
          expect(tester.getRect(tile), rect);
          expect(preference.state, palette);
          final edge = rect.left.round();
          for (final y in [rect.top.round() + 20, rect.bottom.round() - 20]) {
            int colour(Uint8List bytes, int dx) {
              final offset = (y * box.size.width.round() + edge + dx) * 4;
              return Color.fromARGB(
                bytes[offset + 3],
                bytes[offset],
                bytes[offset + 1],
                bytes[offset + 2],
              ).toARGB32();
            }

            for (var dx = -5; dx < -2; dx++) {
              expect(colour(before, dx), c.paper.toARGB32());
              expect(colour(focused, dx), c.focus.toARGB32());
            }
            for (var dx = -2; dx < 3; dx++) {
              expect(colour(focused, dx), colour(before, dx));
            }
            expect(colour(focused, 1), c.text.toARGB32());
          }
        },
      );
      testWidgets(
        'control focus adds three pixels in ${palette.name} ${mode.name}',
        (tester) async {
          late ButtonStyle textStyle;
          await tester.pumpWidget(
            MaterialApp(
              home: MarketSurface(
                palette: palette,
                child: MarketSetupForm(
                  child: Builder(
                    builder: (context) {
                      textStyle = Theme.of(context).textButtonTheme.style!;
                      return const SizedBox.shrink();
                    },
                  ),
                ),
              ),
              theme: appTheme(mode),
            ),
          );
          for (final (style, colour) in [
            (marketControl(c), c.focus),
            (marketControl(c, expanded: true), c.focus),
            (marketControl(c, selected: true), c.focusOnCover),
            (marketControl(c, onCover: true), c.focusOnCover),
            (marketControl(c, onCover: true, title: true), c.focusOnCover),
            (textStyle, c.focus),
          ]) {
            final side = style.side!;
            final idle = side.resolve({})!;
            final focused = side.resolve({WidgetState.focused})!;
            expect(focused.color, colour);
            expect(focused.width - idle.width, HlFocus.ringWidth);
          }
        },
      );
    }
  }
}
