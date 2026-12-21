import 'dart:ui' show Tristate;

import 'package:family_groceries/design/hex_checkbox.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_confirm.dart';
import 'package:family_groceries/design/market_form.dart';
import 'package:family_groceries/design/market_product.dart';
import 'package:family_groceries/design/preferences.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/list_view/item_row.dart';
import 'package:family_groceries/list/list_view/price_views.dart';
import 'package:family_groceries/list/pricing.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:snacklist_widgetbook/src/market/control_study.dart';
import 'package:visibility_detector/visibility_detector.dart';

import 'catalog_fonts.dart';
import 'market_capture.dart';

Finder _by(String key) => find.byKey(ValueKey(key));

Future<void> _tap(WidgetTester tester, Finder target) async {
  await tester.ensureVisible(target);
  await tester.pumpAndSettle();
  await tester.tap(target);
  await tester.pumpAndSettle();
  expect(tester.takeException(), isNull);
}

void main() {
  setUpAll(loadCatalogFonts);
  for (final (lang, mode, width, scale) in const [
    ('de', Brightness.dark, 358.0, 1.0),
    ('en', Brightness.light, 358.0, 1.0),
    ('de', Brightness.light, 320.0, 2.0),
    ('en', Brightness.dark, 320.0, 2.0),
  ]) {
    final id = '$lang-${mode.name}-${width.toInt()}';
    Future<AppLocalizations> open(
      WidgetTester tester,
      MarketExercise example,
    ) async {
      await pumpMarket(
        tester,
        mode: mode,
        lang: lang,
        width: width,
        scale: scale,
        reduce: scale > 1,
        assets: example == MarketExercise.sharedItem && scale == 1
            ? const ['banana']
            : const [],
        child: MarketControlStudy(example: example),
      );
      return AppLocalizations.of(
        tester.element(find.byType(MarketControlStudy)),
      );
    }

    Future<void> capture(WidgetTester tester, String state) =>
        captureMarket(tester, 'MARKET_CONTROL_OUT', '$state-$id');

    testWidgets('decision guards every attempt and resets · $id', (
      tester,
    ) async {
      final t = await open(tester, MarketExercise.decision);
      final word = _by('study-word');
      final confirm = _by('market-confirm');
      bool enabled() => tester.widget<MarketButton>(confirm).onPressed != null;
      final dialog = tester.widget<MarketDecision>(find.byType(MarketDecision));
      expect(dialog.destructive, isTrue);
      expect(dialog.confirmAfterContent, isTrue);
      expect(enabled(), isFalse);
      await capture(tester, 'locked');
      final valid = lang == 'de' ? 'LÖSCHEN' : 'DELETE';
      await tester.enterText(word, valid);
      await tester.pumpAndSettle();
      expect(enabled(), isTrue);
      await capture(tester, 'unlocked');
      await _tap(tester, confirm);
      final failure = find.bySemanticsLabel(t.accountDeleteOffline);
      // With very large text the message can exceed the viewport.
      expect(failure.hitTestable(at: const Alignment(0, -.8)), findsOneWidget);
      if (scale == 1) {
        expect(confirm.hitTestable(at: const Alignment(0, .9)), findsOneWidget);
      }
      expect(
        tester.widget<EditableText>(find.byType(EditableText)).controller.text,
        valid,
      );
      await capture(tester, 'failed');
      await tester.enterText(word, 'X');
      await tester.pump();
      expect(enabled(), isFalse);
      await tester.enterText(word, lang == 'de' ? 'loeschen' : 'delete');
      await tester.pump();
      await _tap(tester, confirm);
      expect(word, findsNothing);
      await _tap(tester, _by('study-reset'));
      expect(enabled(), isFalse);
      expect(failure, findsNothing);
      await _tap(tester, _by('market-cancel'));
      expect(word, findsNothing);
    });

    testWidgets('local privacy, retry, weekday, save and cancel · $id', (
      tester,
    ) async {
      final t = await open(tester, MarketExercise.reminders);
      final privacy = _by('study-hide-name');
      Tristate value(Finder target) =>
          tester.getSemantics(target).flagsCollection.isToggled;
      expect(tester.getSemantics(privacy).label, t.pushNameHidden);
      expect(value(privacy), Tristate.isFalse);
      await capture(tester, 'privacy');
      await _tap(tester, privacy);
      await _tap(tester, _by('study-notify'));
      expect(value(privacy), Tristate.isTrue);
      expect(value(_by('study-notify')), Tristate.isFalse);
      expect(
        find.bySemanticsLabel('${t.retry} · ${t.feedbackLoadFailed}'),
        findsOneWidget,
      );
      final retry = _by('study-retry');
      if (lang == 'de') {
        await _tap(tester, retry);
      } else {
        final label = find.descendant(of: retry, matching: find.byType(Text));
        Focus.of(tester.element(label)).requestFocus();
        await tester.pump();
        await tester.sendKeyEvent(LogicalKeyboardKey.enter);
        await tester.pumpAndSettle();
      }
      expect(value(privacy), Tristate.isTrue);
      final row = _by('study-reminder');
      await _tap(tester, row);
      expect(find.byType(MarketFormSheet), findsOneWidget);
      final save = _by('study-save');
      expect(tester.widget<MarketButton>(save).onPressed, isNull);
      final thursday = lang == 'de' ? 'Donnerstag' : 'Thursday';
      final choice = _by('study-day-4');
      expect(
        tester.getSemantics(choice),
        isSemantics(
          label: thursday,
          isButton: true,
          hasSelectedState: true,
          isSelected: false,
          hasTapAction: true,
        ),
      );
      final nextDay = _by('study-day-5');
      // The proof frame centres the entire sheet as its height changes.
      Rect relativeRect() => tester
          .getRect(nextDay)
          .shift(-tester.getTopLeft(find.byType(WeekdayChoices)));
      final before = relativeRect();
      await _tap(tester, choice);
      expect(relativeRect(), before);
      expect(
        tester.getSize(choice).shortestSide,
        greaterThanOrEqualTo(HlSize.target),
      );
      expect(
        tester.getSemantics(choice).flagsCollection.isSelected,
        Tristate.isTrue,
      );
      await capture(tester, 'weekday');
      await _tap(tester, save);
      // The visible word can wrap at a syllable. Its spoken label stays whole.
      final savedDay = find.bySemanticsLabel(RegExp(thursday));
      expect(savedDay, findsOneWidget);
      await _tap(tester, row);
      await _tap(tester, _by('study-day-3'));
      await _tap(tester, _by('study-cancel'));
      expect(savedDay, findsOneWidget);
      expect(value(privacy), Tristate.isTrue);
      await _tap(tester, _by('study-reset'));
      expect(value(privacy), Tristate.isFalse);
      expect(_by('study-retry'), findsOneWidget);
    });

    testWidgets('price, shared claim and tick are separate targets · $id', (
      tester,
    ) async {
      final visibility = VisibilityDetectorController.instance;
      final previous = visibility.updateInterval;
      visibility.updateInterval = Duration.zero;
      addTearDown(() => visibility.updateInterval = previous);
      final t = await open(tester, MarketExercise.sharedItem);
      ItemRow row() => tester.widget<ItemRow>(find.byType(ItemRow));
      final chip = find.byType(PriceChip);
      final other = t.claimByAmount('Lea', '2');
      expect(row().claims, other);
      if (scale == 1) {
        final art = find.descendant(
          of: find.byType(MarketProduct),
          matching: find.byType(RawImage),
        );
        expect(tester.widget<RawImage>(art).image, isNotNull);
      }
      expect(
        tester.getSize(chip).shortestSide,
        greaterThanOrEqualTo(HlSize.target),
      );
      await capture(tester, 'claim');
      await _tap(tester, chip);
      await tester.enterText(
        _by('price-field'),
        lang == 'de' ? '0,50' : '0.50',
      );
      await _tap(tester, _by('price-count-more'));
      await capture(tester, 'price');
      await _tap(tester, _by('price-done'));
      expect(row().item.price!.unitMicros, 50 * microsPerCent);
      expect(row().item.lineCentsNow, 250);
      final total = formatMoney(250, currency: 'EUR', locale: lang);
      expect(
        tester.getSemantics(chip).label,
        t.priceChipSet(row().item.name, total),
      );
      expect(row().claims, other);
      await _tap(
        tester,
        find.bySemanticsLabel('${t.editSheet} · ${row().item.name} · 5'),
      );
      expect(find.text(other), findsOneWidget);
      await _tap(tester, _by('edit-claim'));
      await tester.enterText(_by('edit-claim-amount'), '1');
      await _tap(tester, _by('edit-done'));
      expect(row().claims, '$other · ${t.claimYouAmount('1')}');
      expect(row().item.price!.unitMicros, 50 * microsPerCent);
      await capture(tester, 'shared');
      await _tap(tester, chip);
      await _tap(tester, _by('price-count-less'));
      await _tap(tester, _by('price-cancel'));
      expect(row().item.lineCentsNow, 250);
      await _tap(tester, find.byType(HexCheckbox));
      await tester.pump(HlDuration.medium);
      await tester.pumpAndSettle();
      expect(find.byType(ItemRow), findsNothing);
      await _tap(tester, find.bySemanticsLabel(t.undo));
      expect(row().claims, '$other · ${t.claimYouAmount('1')}');
      expect(row().item.lineCentsNow, 250);
      await _tap(tester, chip);
      await _tap(tester, _by('price-remove'));
      expect(row().item.price, isNull);
      expect(
        tester.getSemantics(chip).label,
        t.priceChipEmpty(row().item.name),
      );
      // Reset before the row can finish its exit and dispatch the tick.
      await tester.tap(find.byType(HexCheckbox));
      await tester.pump();
      await tester.tap(_by('study-reset'));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      expect(row().claims, other);
      expect(row().item.price!.unitMicros, 35 * microsPerCent);
    });
  }
}
