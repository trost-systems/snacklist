import 'package:family_groceries/core/localizations.dart';
import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_setup.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:flutter/rendering.dart' show RenderParagraph;
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'fonts.dart';

const _phone = Size(320, 568);
const _palette = MarketPalette.berry;
final _heading = find.descendant(
  of: find.byType(MarketHeader),
  matching: find.byType(Text),
);

Future<void> _pump(
  WidgetTester tester,
  Widget Function(AppLocalizations) page, {
  Size size = _phone,
  double scale = 2,
  String language = 'de',
}) async {
  tester.view
    ..devicePixelRatio = 1
    ..physicalSize = size
    ..padding = const FakeViewPadding(top: 20);
  addTearDown(tester.view.reset);
  tester.platformDispatcher.textScaleFactorTestValue = scale;
  addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
  await tester.pumpWidget(
    MaterialApp(
      theme: appTheme(Brightness.light),
      locale: Locale(language),
      localizationsDelegates: appLocalizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: Builder(builder: (context) => page(AppLocalizations.of(context))),
    ),
  );
  await tester.pumpAndSettle();
}

void _complete(WidgetTester tester, double scale) {
  final label = tester.widget<MarketHeader>(find.byType(MarketHeader)).title;
  final text = tester.renderObject<RenderParagraph>(
    find.descendant(of: _heading, matching: find.byType(RichText)),
  );
  expect(text.didExceedMaxLines, isFalse, reason: label);
  expect(text.textScaler.scale(MarketTokens.body), MarketTokens.body * scale);
  expect(
    tester.getSemantics(_heading),
    isSemantics(label: label, isHeader: true),
  );
  expect(tester.takeException(), isNull);
}

void main() {
  setUpAll(loadAppFonts);

  testWidgets(
    'phone appearance changes keep the 200% page title in place',
    (tester) async {
      final device = tester.platformDispatcher
        ..platformBrightnessTestValue = Brightness.light;
      addTearDown(device.clearPlatformBrightnessTestValue);
      await _pump(
        tester,
        (t) => MarketSetupPage(
          palette: _palette,
          title: t.settingsPush,
          onBack: () {},
          body: const SizedBox.expand(),
        ),
      );
      final sign = find.byType(MarketSign);
      final title = tester.getRect(_heading);
      final android =
          Theme.of(tester.element(sign)).platform == TargetPlatform.android;
      expect(tester.getTopLeft(sign).dy, android ? 20 : 0);
      Finder paper(Brightness mode) => find.ancestor(
        of: sign,
        matching: find.byWidgetPredicate(
          (w) => w is ColoredBox && w.color == _palette.of(mode).paper,
        ),
      );
      if (android) {
        expect(paper(Brightness.light), findsOneWidget);
      }

      // The app is pinned to light. Only its paper behind the clock changes.
      device.platformBrightnessTestValue = Brightness.dark;
      await tester.pumpAndSettle();
      expect(tester.getTopLeft(sign).dy, 20);
      expect(tester.getRect(_heading), title);
      expect(paper(Brightness.dark), findsOneWidget);
      _complete(tester, 2);
      tester.view.padding = FakeViewPadding.zero;
      await tester.pumpAndSettle();
      expect(tester.getTopLeft(sign).dy, 0);
    },
    variant: const TargetPlatformVariant({
      TargetPlatform.iOS,
      TargetPlatform.android,
    }),
  );

  for (final language in ['de', 'en']) {
    for (final scale in [1.0, 1.5, 2.0]) {
      testWidgets('full notifications heading, $language at $scale', (
        tester,
      ) async {
        await _pump(
          tester,
          (t) => MarketSetupPage(
            palette: _palette,
            title: t.settingsPush,
            onBack: () {},
            body: const SizedBox.expand(),
          ),
          scale: scale,
          language: language,
        );
        _complete(tester, scale);
        expect(
          find.byType(MarketCharacter),
          scale == 1 ? findsOneWidget : findsNothing,
        );
        expect(find.byType(BackButton).hitTestable(), findsOneWidget);
        expect(
          tester.getSize(find.byType(BackButton)).shortestSide,
          greaterThanOrEqualTo(HlSize.target),
        );
      });
    }

    for (final wrap in [true, false]) {
      testWidgets('sheet text at 200%, $language, wrap $wrap', (tester) async {
        await _pump(
          tester,
          (t) => Scaffold(
            body: MarketHeader(
              title: wrap ? t.reportWhere : t.suggestionsTitle,
              leading: const SizedBox.square(dimension: HlSize.target),
              palette: _palette,
              wrapTitle: wrap,
            ),
          ),
          language: language,
        );
        _complete(tester, 2);
        expect(
          tester.getSize(_heading).height,
          lessThanOrEqualTo(wrap ? 96 : 56),
        );
      });
    }
  }

  testWidgets('a store name may need a third line at 200%', (tester) async {
    await _pump(
      tester,
      (t) => Scaffold(
        body: MarketHeader(
          title: t.dragStore('Einkaufszentrum'),
          palette: _palette,
          leading: CloseButton(onPressed: () {}),
          wrapTitle: true,
        ),
      ),
    );
    _complete(tester, 2);
    expect(find.byType(CloseButton).hitTestable(), findsOneWidget);
  });

  testWidgets('Back and Exit stay beside the full title at 200%', (
    tester,
  ) async {
    await _pump(
      tester,
      (t) => MarketSetupPage(
        title: t.analyticsSection,
        palette: _palette,
        onBack: () {},
        actions: [CloseButton(onPressed: () {})],
        body: const SizedBox.expand(),
      ),
    );
    _complete(tester, 2);
    for (final type in [BackButton, CloseButton]) {
      final control = find.byType(type);
      expect(control.hitTestable(), findsOneWidget);
      expect(
        tester.getSize(control).shortestSide,
        greaterThanOrEqualTo(HlSize.target),
      );
    }
  });

  for (final (size, keyboard) in [
    (_phone, 260.0),
    (const Size(568, 320), 160.0),
  ]) {
    testWidgets('room to type above the keyboard at 200% in $size', (
      tester,
    ) async {
      final field = find.byType(TextField);
      await _pump(
        tester,
        (t) => MarketSetupPage(
          title: t.reportContent,
          palette: _palette,
          leading: CloseButton(onPressed: () {}),
          body: ListView(
            padding: EdgeInsets.zero,
            children: const [TextField(autofillHints: null)],
          ),
        ),
        size: size,
      );
      _complete(tester, 2);
      final before = tester.getSize(find.byType(MarketHeader));
      await tester.showKeyboard(field);
      tester.view.viewInsets = FakeViewPadding(bottom: keyboard);
      await tester.pumpAndSettle();
      tester.testTextInput.enterText('Test');
      await tester.pumpAndSettle();
      _complete(tester, 2);
      expect(find.byType(CloseButton).hitTestable(), findsOneWidget);
      expect(
        tester.getSize(find.byType(MarketHeader)).height,
        lessThan(before.height),
      );
      expect(find.text('Test').hitTestable(), findsOneWidget);
      expect(
        tester.getBottomLeft(field).dy,
        lessThanOrEqualTo(size.height - keyboard),
      );
      tester.view.resetViewInsets();
      await tester.pumpAndSettle();
      expect(tester.getSize(find.byType(MarketHeader)), before);
    });
  }
}
