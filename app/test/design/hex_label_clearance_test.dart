import 'dart:math' as math;

import 'package:family_groceries/core/localizations.dart';
import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/design/hex_border.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/market_selection.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/foldout_chips.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../more/more_harness.dart';
import 'fonts.dart';

/// Market controls keep labels legible at large text sizes.
void main() {
  setUpAll(() async {
    await fakeSupabase();
    await loadAppFonts();
  });

  const phone = Size(375, 667);
  const scale = 1.5;
  Finder key(String k) => find.byKey(ValueKey(k));

  void large(WidgetTester tester) {
    tester.platformDispatcher.textScaleFactorTestValue = scale;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
  }

  void clear(WidgetTester tester, Rect face, Finder text, String what) {
    expect(text, findsOneWidget, reason: what);
    final line = tester.getRect(text);
    final tips = math.min(line.left - face.left, face.right - line.right);
    expect(
      tips,
      greaterThanOrEqualTo(hexLabelClearance - 0.01),
      reason: '$what: $tips px inside the control',
    );
    // A line box has leading of its own; it only has to clear the contour.
    final flat = math.min(line.top - face.top, face.bottom - line.bottom);
    expect(
      flat,
      greaterThanOrEqualTo(HlBorder.width),
      reason: '$what: $flat px from the flat sides',
    );
  }

  testWidgets('the settings segments stack at large text, never shrunk', (
    tester,
  ) async {
    // „System“, „Hell“, „Dunkel“ do not fit a third of the track each at
    // 200 %: rather than shrink, they stack as radio rows (job 472b).
    tester.platformDispatcher.textScaleFactorTestValue = 2;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    await pumpMore(tester, location: appSettingsPath, size: phone);
    expect(find.byType(MarketRadioRow<ThemeMode>), findsNWidgets(3));
    for (final label in ['System', 'Hell', 'Dunkel']) {
      final paragraph = tester.renderObject<RenderParagraph>(
        find.descendant(
          of: find.byType(MarketRadioRow<ThemeMode>),
          matching: find.text(label),
        ),
      );
      expect(paragraph.textScaler.scale(10), closeTo(20, 0.001));
      expect(
        tester.getSize(find.text(label)).height,
        paragraph.size.height,
        reason: '$label is not scaled down',
      );
    }
  });

  test('text starts s1 past where the straight edges end', () {
    expect(hexTextInset(48), closeTo(0.2887 * 48 + 4, 0.001));
    expect(hexTextInset(44), closeTo(0.2887 * 44 + 4, 0.001));
    expect(hexTextInset(32), closeTo(0.2887 * 32 + 4, 0.001));
  });

  testWidgets('large store labels remain inside their rows', (tester) async {
    tester.platformDispatcher.textScaleFactorTestValue = 2;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    await pumpMore(
      tester,
      location: editPath,
      size: phone,
      routes: listTabRoutes(),
    );
    for (final name in ['Lidl', 'dm']) {
      final title = find.text(name);
      final row = find.ancestor(
        of: title,
        matching: find.byType(MarketMenuRow),
      );
      final bounds = tester.getRect(row);
      final label = tester.getRect(title);
      expect(bounds.intersect(label), label);
      expect(
        tester
            .renderObject<RenderParagraph>(
              find.descendant(of: title, matching: find.byType(RichText)),
            )
            .didExceedMaxLines,
        isFalse,
      );
    }
  });

  testWidgets("the edit sheet's chips keep their labels inside the controls", (
    tester,
  ) async {
    large(tester);
    tester.view
      ..physicalSize = phone
      ..devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      MaterialApp(
        theme: appTheme(Brightness.light),
        localizationsDelegates: appLocalizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        locale: const Locale('de'),
        home: Scaffold(
          body: FoldoutChips(
            catalog: const Catalog(
              categories: [
                Category(id: 'cool', name: 'Kühlregal', sortOrder: 1),
              ],
              stores: [Store(id: 'lidl', name: 'Lidl', sortOrder: 1)],
            ),
            storeId: 'lidl',
            categoryId: 'cool',
            storeLabel: 'Ohne Laden',
            categoryLabel: 'Kategorie',
            onStore: (_) {},
            onCategory: (_) {},
            chipIcons: false,
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    for (final (chip, label) in [
      ('chip-store', 'Lidl'),
      ('chip-category', 'Kühlregal'),
    ]) {
      final face = tester.getRect(key(chip));
      clear(
        tester,
        face,
        find.descendant(of: key(chip), matching: find.text(label)),
        label,
      );
    }
    await tester.tap(key('chip-category'));
    await tester.pumpAndSettle();
    final option = key('category-option-cool');
    clear(
      tester,
      tester.getRect(
        find.descendant(of: option, matching: find.byType(Material)).first,
      ),
      find.descendant(of: option, matching: find.text('Kühlregal')),
      'option Kühlregal',
    );
  });
}
