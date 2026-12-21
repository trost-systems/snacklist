import 'dart:io';
import 'dart:math';

import 'package:family_groceries/core/localizations.dart';
import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_confirm.dart';
import 'package:family_groceries/design/market_feedback.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/list_view/item_row.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:snacklist_widgetbook/src/market/access.dart';
import 'package:snacklist_widgetbook/src/market/app_art.dart';
import 'package:snacklist_widgetbook/src/market/editor.dart';
import 'package:snacklist_widgetbook/src/market/entry.dart';
import 'package:snacklist_widgetbook/src/market/feedback.dart';
import 'package:snacklist_widgetbook/src/market/first.dart';
import 'package:snacklist_widgetbook/src/market/item_form.dart';
import 'package:snacklist_widgetbook/src/market/palette.g.dart';
import 'package:snacklist_widgetbook/src/market/sharing.dart';
import 'package:snacklist_widgetbook/src/market/stores.dart';
import 'package:visibility_detector/visibility_detector.dart';

import 'catalog_fonts.dart';

const _frame = ValueKey('capture');

Future<void> _pump(
  WidgetTester tester, {
  MarketPalette theme = MarketPalette.pickle,
  MarketDepth depth = MarketDepth.primary,
  Brightness mode = Brightness.light,
  String lang = 'en',
  double width = 358,
  double keyboard = 0,
  double scale = 1,
  bool failFirst = false,
  Widget? child,
  bool reduce = false,
}) async {
  tester.view
    ..devicePixelRatio = 1
    ..physicalSize = const Size(900, 2000);
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    MaterialApp(
      debugShowCheckedModeBanner: false,
      builder: withMarketArt,
      localizationsDelegates: appLocalizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      locale: Locale(lang),
      theme: appTheme(mode),
      home: MediaQuery(
        data: MediaQueryData(
          size: Size(width, 844),
          viewInsets: EdgeInsets.only(bottom: keyboard),
          textScaler: TextScaler.linear(scale),
          disableAnimations: reduce,
        ),
        child: Center(
          child: RepaintBoundary(
            key: _frame,
            child: SizedBox(
              width: width,
              child:
                  child ??
                  MarketEditor(
                    palette: theme,
                    depth: depth,
                    failFirst: failFirst,
                  ),
            ),
          ),
        ),
      ),
    ),
  );
  if (child == null || child is MarketEntryStudy) {
    final context = tester.element(find.byKey(_frame));
    await tester.runAsync(() async {
      await precacheImage(
        const AssetImage('assets/market/goods-essentials-0.webp'),
        context,
      );
      final assets = child == null ? [theme.name] : ['bag'];
      for (final name in assets) {
        await precacheImage(AssetImage('assets/market/$name.png'), context);
      }
    });
  }
  await tester.pumpAndSettle();
}

Future<void> _capture(String name) async {
  if (Platform.environment['MARKET_OUT'] case final out?) {
    await expectLater(
      find.byKey(_frame),
      matchesGoldenFile(Uri.file('$out/$name.png')),
    );
  }
}

void main() {
  setUpAll(loadCatalogFonts);

  for (final lang in ['de', 'en']) {
    testWidgets('product photo, close and edit · $lang', (tester) async {
      await _pump(
        tester,
        lang: lang,
        mode: lang == 'de' ? Brightness.dark : Brightness.light,
        child: const MarketItemForm(palette: MarketPalette.pickle, photo: true),
      );
      final thumb = find.byKey(const ValueKey('product-photo-shampoo'));
      final context = tester.element(thumb);
      await tester.runAsync(
        () => precacheImage(
          const AssetImage('assets/market/moru-sample.webp'),
          context,
        ),
      );
      await tester.tap(thumb);
      await tester.pumpAndSettle();
      expect(find.byType(InteractiveViewer), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey('product-photo-close')));
      await tester.pumpAndSettle();
      expect(thumb.hitTestable(), findsOneWidget);
      await tester.tap(
        find.textContaining('Shampoo', findRichText: true).first,
      );
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('edit-done')), findsOneWidget);
    });

    testWidgets('market store order, names and reset · $lang', (tester) async {
      final de = lang == 'de';
      await _pump(
        tester,
        lang: lang,
        mode: de ? Brightness.dark : Brightness.light,
        child: const SizedBox(
          height: 699,
          child: MarketStoresStudy(palette: MarketPalette.pickle),
        ),
      );
      Finder by(String id) => find.byKey(ValueKey(id));
      Future<void> tap(String id) async {
        await tester.tap(by(id));
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
      }

      double top(String id) => tester.getTopLeft(by('store-row-$id')).dy;
      expect(top('chemist'), greaterThan(top('corner')));
      await tap('store-move-chemist');
      expect(find.text(de ? 'Erster Stopp' : 'First stop'), findsOneWidget);
      await tap('store-position-0');
      expect(top('chemist'), lessThan(top('corner')));
      await tap('store-add');
      await tester.enterText(by('name-dialog-field'), 'Hofladen');
      await tester.pump();
      await tap('name-dialog-confirm');
      await tap('store-app-skip');
      expect(find.text('Hofladen'), findsOneWidget);
      await tester.tap(find.text('Hofladen'));
      await tester.pumpAndSettle();
      await tester.enterText(by('name-dialog-field'), 'Wochenmarkt');
      await tester.pump();
      await tap('name-dialog-confirm');
      expect(find.text('Wochenmarkt'), findsOneWidget);
      await tap('stores-study-reset');
      expect(find.text('Wochenmarkt'), findsNothing);
      expect(top('chemist'), greaterThan(top('corner')));
    });
    testWidgets('choose, review and revoke local list access · $lang', (
      tester,
    ) async {
      final de = lang == 'de';
      await _pump(
        tester,
        lang: lang,
        mode: de ? Brightness.dark : Brightness.light,
        child: const SizedBox(
          height: 699,
          child: MarketAccessStudy(palette: MarketPalette.berry),
        ),
      );
      Finder by(String id) => find.byKey(ValueKey(id));
      Future<void> tap(String id) async {
        final target = by(id);
        await tester.ensureVisible(target);
        await tester.pumpAndSettle();
        await tester.tap(target);
        await tester.pumpAndSettle();
      }

      Future<void> accept() async {
        await tap('agent-review');
        await tester.pump(const Duration(milliseconds: 450));
        await tap('agent-allow');
        expect(by('app-demo'), findsOneWidget);
      }

      await tap('agent-list-home');
      await tap('agent-list-trip');
      await tap('agent-create');
      await accept();
      final t = AppLocalizations.of(tester.element(by('app-demo')));
      expect(
        find.text(de ? 'Einkauf · Ausflug' : 'Groceries · Cabin trip'),
        findsOneWidget,
      );
      expect(find.text(t.agentCreates), findsNothing);
      await tap('app-demo');
      expect(find.text(de ? 'Geschenke' : 'Gifts'), findsNothing);
      await tap('app-details-close');
      await tap('disconnect-demo');
      await tap('market-cancel');
      expect(by('app-demo'), findsOneWidget);
      await tap('disconnect-demo');
      await tap('market-confirm');
      expect(find.text(t.noConnectedApps), findsOneWidget);
      await tap('access-study-reset');
      await tap('agent-all');
      await accept();
      expect(find.text(t.agentAll), findsOneWidget);
      await tap('app-demo');
      expect(find.text(de ? 'Geschenke' : 'Gifts'), findsOneWidget);
      await tap('app-details-disconnect');
      await tap('market-confirm');
      expect(find.text(t.noConnectedApps), findsOneWidget);
      await tap('access-study-reset');
      await tap('agent-deny');
      expect(find.text(t.noConnectedApps), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('first item, app artwork and Undo · $lang', (tester) async {
      final de = lang == 'de';
      await _pump(
        tester,
        lang: lang,
        scale: de ? 2 : 1,
        mode: de ? Brightness.dark : Brightness.light,
        child: const MarketFirstStudy(palette: MarketPalette.lemon),
      );
      final context = tester.element(
        find.byKey(ValueKey(de ? 'first-add-Salz' : 'first-add-Salt')),
      );
      final bundle = DefaultAssetBundle.of(context);
      await tester.runAsync(() async {
        await precacheImage(
          AssetImage('assets/market/goods-essentials-0.webp', bundle: bundle),
          context,
        );
        for (final name in ['last-drop', 'sprig-full']) {
          await precacheImage(
            AssetImage('assets/market/$name.png', bundle: bundle),
            context,
          );
        }
      });
      await tester.pumpAndSettle();
      final item = de ? 'Zahnpasta' : 'Toothpaste';
      final pick = find.byKey(ValueKey('first-add-$item'));
      expect(tester.getRect(pick).shortestSide, greaterThanOrEqualTo(48));
      await tester.tap(pick);
      await tester.pumpAndSettle();
      expect(pick, findsNothing);
      expect(find.text(item), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey('first-study-undo')));
      await tester.pumpAndSettle();
      expect(pick, findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets(
      'Open and manage are independent in the sharing study · $lang',
      (tester) async {
        final de = lang == 'de';
        await _pump(
          tester,
          lang: lang,
          mode: de ? Brightness.light : Brightness.dark,
          width: 320,
          scale: de ? 2 : 1,
          child: const MarketSharingStudy(palette: MarketPalette.berry),
        );
        final l10n = AppLocalizations.of(
          tester.element(find.byType(MarketSharingStudy)),
        );
        final home = de ? 'Einkauf' : 'Groceries';
        final trip = de ? 'Hüttenwochenende' : 'Cabin trip';
        final current = find.byKey(const ValueKey('household-current'));
        Future<void> tap(Finder target) async {
          await tester.tap(target);
          await tester.pumpAndSettle();
        }

        Finder selected(String id) => find.descendant(
          of: find.byKey(ValueKey('household-row-$id')),
          matching: current,
        );
        expect(selected('home'), findsOneWidget);
        await tap(find.byTooltip(l10n.flatListInfo(home)));
        expect(selected('home'), findsOneWidget);
        await tap(find.byKey(const ValueKey('household-row-trip')));
        expect(selected('trip'), findsOneWidget);
        await tap(find.bySemanticsLabel(l10n.flatInvitePerson('Lea')));
        final dialog = tester.widget<MarketConfirm>(find.byType(MarketConfirm));
        expect(dialog.question, l10n.flatConfirmInvite('Lea', home));
        await tap(find.byKey(const ValueKey('market-confirm')));
        final revoke = find.bySemanticsLabel(l10n.flatCancelOffer('Lea'));
        expect(revoke, findsOneWidget);
        await tap(find.byTooltip(l10n.flatListInfo(trip)));
        expect(revoke, findsNothing);
        await tap(find.byTooltip(l10n.flatListInfo(home)));
        await tap(revoke);
        expect(revoke, findsNothing);
        await tap(find.bySemanticsLabel(l10n.flatInvitePerson('Lea')));
        await tap(find.byKey(const ValueKey('market-cancel')));
        expect(revoke, findsNothing);
      },
    );

    testWidgets('List feedback uses the themed actions · $lang', (
      tester,
    ) async {
      final de = lang == 'de';
      final palette = de ? MarketPalette.lemon : MarketPalette.berry;
      final mode = de ? Brightness.light : Brightness.dark;
      await _pump(
        tester,
        lang: lang,
        mode: mode,
        width: 320,
        scale: de ? 2 : 1,
        child: MarketFeedbackStudy(palette: palette),
      );
      expect(find.byType(MarketStatusText), findsNWidgets(2));
      final c = palette.of(mode);
      await tester.tap(find.text(de ? 'Abhaken' : 'Check off'));
      await tester.pumpAndSettle();
      final undo = find.byType(SnackBarAction);
      expect(tester.widget<SnackBarAction>(undo).backgroundColor, c.selection);
      await tester.tap(undo);
      await tester.pumpAndSettle();
      expect(undo, findsNothing);
      await tester.tap(find.text(de ? 'Fehler zeigen' : 'Show error'));
      await tester.pumpAndSettle();
      expect(find.byIcon(Icons.error_outline), findsOneWidget);
      expect(
        tester.widget<SnackBar>(find.byType(SnackBar)).backgroundColor,
        c.field,
      );
      expect(undo, findsNothing);
    });

    testWidgets('the real editor can save and reopen the same item · $lang', (
      tester,
    ) async {
      final visibility = VisibilityDetectorController.instance;
      final previous = visibility.updateInterval;
      visibility.updateInterval = Duration.zero;
      addTearDown(() => visibility.updateInterval = previous);
      Finder key(String key) => find.byKey(ValueKey('edit-$key'));
      final row = find.byType(ItemRow);
      await _pump(
        tester,
        lang: lang,
        mode: Brightness.dark,
        child: const MarketItemForm(palette: MarketPalette.berry),
      );
      await tester.tap(key('quantity-plus'));
      await tester.pumpAndSettle();
      final note = lang == 'de' ? 'Zwei reif' : 'Two ripe';
      await tester.enterText(key('properties'), note);
      await tester.tap(key('claim'));
      await tester.pumpAndSettle();
      await tester.enterText(key('claim-amount'), '3');
      await tester.tap(key('done'));
      await tester.pumpAndSettle();
      expect(tester.widget<ItemRow>(row).item.quantity, '5');
      expect(tester.widget<ItemRow>(row).claims, contains('3'));
      final product = tester.getRect(find.byType(MarketProduct));
      expect(
        tester.getCenter(find.text(note)).dy,
        inInclusiveRange(product.top, product.bottom),
        reason: 'The saved note stays next to the product illustration',
      );
      await tester.tap(row);
      await tester.pumpAndSettle();
      expect(
        tester.widget<TextField>(key('properties')).controller!.text,
        note,
      );
      expect(
        tester.widget<TextField>(key('claim-amount')).controller!.text,
        '3',
      );
      await tester.tap(key('quantity-minus'));
      await tester.tap(key('cancel'));
      await tester.pumpAndSettle();
      expect(tester.widget<ItemRow>(row).item.quantity, '5');
    });
  }

  for (final (width, available, lang, scale) in const [
    (358.0, 530.0, 'en', 1.0),
    (358.0, 530.0, 'de', 1.0),
    (320.0, 376.0, 'en', 1.0),
    (320.0, 376.0, 'de', 1.0),
    (320.0, 376.0, 'de', 2.0),
  ]) {
    final id = 'mobile-$lang-$width-$scale';
    testWidgets('$id lets a tap choose the right oat milk', (tester) async {
      final de = lang == 'de';
      await _pump(
        tester,
        width: width,
        lang: lang,
        scale: scale,
        keyboard: 844 - available,
        mode: de ? Brightness.dark : Brightness.light,
        child: MarketEntryStudy(
          palette: de ? MarketPalette.berry : MarketPalette.pickle,
        ),
      );
      final rows = find.byType(MarketSuggestion);
      expect(rows, findsNWidgets(7));
      expect(find.byIcon(Icons.keyboard_return), findsNothing);
      expect(find.text(de ? '7 Treffer' : '7 results'), findsOneWidget);
      expect(rows.hitTestable(), findsNWidgets(2));
      expect(
        tester.getSize(find.byKey(_frame)).height,
        lessThanOrEqualTo(available),
      );
      await _capture('$id-compact');
      if (scale == 1) {
        await tester.tap(find.text(de ? 'Mehr' : 'More'));
        await tester.pumpAndSettle();
        expect(rows.hitTestable(), findsNWidgets(available == 530 ? 5 : 3));
        await _capture('$id-expanded');
      } else {
        expect(find.text('Mehr'), findsNothing);
      }
      final target = rows.at(2);
      final details = de ? 'Ungesüßt' : 'Unsweetened';
      expect(tester.widget<MarketSuggestion>(target).entry.properties, details);
      if (scale > 1) {
        await tester.tap(find.text('Weiter'));
        await tester.pumpAndSettle();
        expect(rows.first.hitTestable(), findsNothing);
        expect(target.hitTestable(), findsOneWidget);
        await _capture('$id-scrolled');
        for (var i = 0; i < 2; i++) {
          await tester.tap(find.text('Weiter'));
          await tester.pumpAndSettle();
        }
        expect(rows.last.hitTestable(), findsOneWidget);
        await tester.tap(find.text('Anfang'));
        await tester.pumpAndSettle();
        expect(rows.first.hitTestable(), findsOneWidget);
        await tester.tap(find.text('Weiter'));
        await tester.pumpAndSettle();
      }
      await tester.tap(target);
      await tester.pumpAndSettle();
      expect(find.textContaining(details), findsOneWidget);
      expect(
        find.textContaining(de ? '2× Hafermilch' : '2× Oat milk'),
        findsOneWidget,
      );
      expect(
        tester.widget<TextField>(find.byType(TextField)).focusNode!.hasFocus,
        isTrue,
      );
    });
  }

  testWidgets('mobile swipe reveals later options without adding', (
    tester,
  ) async {
    await _pump(
      tester,
      child: const MarketEntryStudy(palette: MarketPalette.pickle),
    );
    final rows = find.byType(MarketSuggestion);
    await tester.drag(rows.at(1), const Offset(0, -370));
    await tester.pumpAndSettle();
    expect(rows, findsNWidgets(7));
    await tester.tap(rows.last);
    await tester.pumpAndSettle();
    expect(find.text('2× Oat milk added'), findsOneWidget);
    final field = find.byType(TextField);
    await tester.enterText(field, '2 oat');
    await tester.pumpAndSettle();
    for (var i = 0; i < 2; i++) {
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      await tester.pumpAndSettle();
    }
    expect(tester.widget<MarketSuggestion>(rows.at(2)).selected, isTrue);
    expect(rows.at(2).hitTestable(), findsOneWidget);
    await tester.testTextInput.receiveAction(TextInputAction.next);
    await tester.pumpAndSettle();
    expect(find.textContaining('Unsweetened'), findsOneWidget);
  });

  for (final style in EntryStyle.values) {
    testWidgets('${style.name} shows the same two choices at every size', (
      tester,
    ) async {
      for (final (width, scale, lang) in const [
        (358.0, 1.0, 'en'),
        (358.0, 1.0, 'de'),
        (320.0, 2.0, 'de'),
        (320.0, 3.1, 'en'),
      ]) {
        for (final mode in Brightness.values) {
          final palette = mode == Brightness.light
              ? MarketPalette.pickle
              : MarketPalette.berry;
          await _pump(
            tester,
            width: width,
            scale: scale,
            lang: lang,
            mode: mode,
            child: MarketEntryStudy(palette: palette, comparison: style),
          );
          final rows = find.byType(MarketSuggestion);
          expect(rows, findsNWidgets(2));
          expect(tester.widget<MarketSuggestion>(rows.first).selected, isTrue);
          final milk = tester.widget<MarketSuggestion>(rows.last).entry;
          expect(milk.name, lang == 'en' ? 'Oat milk' : 'Hafermilch');
          expect(milk.quantity, '2');
          expect(milk.properties, 'Barista');
          for (final row in rows.evaluate()) {
            expect(row.size!.height, greaterThanOrEqualTo(HlSize.target));
          }
          expect(tester.takeException(), isNull);
          await _capture('${style.name}-${palette.name}-$lang-$width-$scale');
        }
      }
    });

    testWidgets('${style.name} tap, literal submit and keyboard pick', (
      tester,
    ) async {
      await _pump(
        tester,
        child: MarketEntryStudy(
          palette: MarketPalette.pickle,
          comparison: style,
        ),
      );
      final field = find.byType(TextField);
      await tester.tap(find.text('2× Oat milk'));
      await tester.pumpAndSettle();
      expect(find.text('2× Oat milk added'), findsOneWidget);
      expect(tester.widget<TextField>(field).focusNode!.hasFocus, isTrue);
      await tester.enterText(field, '2 oat');
      await tester.pumpAndSettle();
      await _capture('${style.name}-focus');
      await tester.testTextInput.receiveAction(TextInputAction.next);
      await tester.pumpAndSettle();
      expect(find.text('2× oat added'), findsOneWidget);
      await tester.enterText(field, '3 oat');
      await tester.pumpAndSettle();
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      await tester.pumpAndSettle();
      await tester.testTextInput.receiveAction(TextInputAction.next);
      await tester.pumpAndSettle();
      expect(find.text('3× Oat milk added'), findsOneWidget);
      await tester.enterText(field, 'two bananas');
      await tester.pumpAndSettle();
      await tester.tap(find.byIcon(Icons.close));
      await tester.pumpAndSettle();
      expect(tester.widget<TextField>(field).controller!.text, isEmpty);
      expect(find.byType(MarketSuggestion), findsNothing);
    });
  }

  for (final mode in Brightness.values) {
    for (final palette in MarketPalette.values) {
      final c = palette.of(mode);
      test('${palette.label} ${mode.name} action and text contrast', () {
        void pair(Color a, Color b, double threshold) {
          final x = a.computeLuminance();
          final y = b.computeLuminance();
          expect(
            (max(x, y) + 0.05) / (min(x, y) + 0.05),
            greaterThanOrEqualTo(threshold),
          );
        }

        for (final ink in [c.text, c.detail, c.error]) {
          pair(ink, c.paper, 4.5);
        }
        pair(c.text, c.highlight, 4.5);
        pair(c.focus, c.paper, 3);
        pair(c.onAction, c.action, 4.5);
        pair(c.onCover, c.cover, 4.5);
      });
      for (final depth in MarketDepth.values) {
        final id = '${palette.name}-${mode.name}-${depth.name}';
        testWidgets('$id at phone widths and larger text', (tester) async {
          for (final (width, scale, lang) in const [
            (358.0, 1.0, 'en'),
            (358.0, 1.0, 'de'),
            (320.0, 1.3, 'de'),
            (358.0, 2.0, 'de'),
            (320.0, 3.1, 'en'),
            (320.0, 3.1, 'de'),
          ]) {
            await _pump(
              tester,
              theme: palette,
              mode: mode,
              depth: depth,
              scale: scale,
              width: width,
              lang: lang,
            );
            for (final button in find.byType(MarketButton).evaluate()) {
              final size = button.size!;
              expect(size.width, greaterThanOrEqualTo(HlSize.target));
              expect(size.height, greaterThanOrEqualTo(HlSize.target));
            }
            expect(tester.takeException(), isNull);
            if (width == 358) {
              await _capture('$id-$lang-${scale.toInt()}');
            }
          }
        });
      }
    }
  }

  for (final depth in MarketDepth.values) {
    testWidgets('${depth.name} keeps draft, cancel and commit separate', (
      tester,
    ) async {
      await _pump(tester, depth: depth);
      Future<void> tap(Finder f) async {
        await tester.tap(f);
        await tester.pumpAndSettle();
      }

      await tap(find.byIcon(Icons.add));
      await tap(find.text("I'll bring it"));
      await tap(find.text('Cancel'));
      expect(find.text('4× Bananas'), findsOneWidget);
      await tap(find.text('Edit'));
      expect(tester.widget<Checkbox>(find.byType(Checkbox)).value, isFalse);
      await tap(find.byIcon(Icons.add));
      await tap(find.byIcon(Icons.add));
      await tap(find.text("I'll bring it"));
      final target = find.text('Done');
      final before = tester.getRect(find.widgetWithText(MarketButton, 'Done'));
      final rest = tester.getCenter(target);
      final finger = await tester.startGesture(rest);
      await tester.pump();
      await tester.pump(HlDuration.press ~/ 2);
      expect(
        tester.getCenter(target).dy - rest.dy,
        inExclusiveRange(0, HlDepth.edge),
      );
      await _capture('pressing-${depth.name}');
      await tester.pump(HlDuration.press ~/ 2);
      expect(tester.getCenter(target).dy - rest.dy, HlDepth.edge);
      expect(tester.getRect(find.widgetWithText(MarketButton, 'Done')), before);
      await _capture('pressed-${depth.name}');
      await finger.up();
      await tester.pumpAndSettle();
      expect(find.text('6× Bananas'), findsOneWidget);
      expect(find.textContaining("You're bringing it"), findsOneWidget);
      await _capture('saved-${depth.name}');
    });
  }

  testWidgets('the whole claim row is a single keyboard stop', (tester) async {
    await _pump(tester);
    Focus.of(tester.element(find.byIcon(Icons.add))).requestFocus();
    await tester.pumpAndSettle();
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pumpAndSettle();
    await _capture('claim-focus');
    await tester.sendKeyEvent(LogicalKeyboardKey.space);
    await tester.pumpAndSettle();
    expect(tester.widget<Checkbox>(find.byType(Checkbox)).value, isTrue);
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pumpAndSettle();
    expect(
      Focus.of(tester.element(find.text('Cancel'))).hasPrimaryFocus,
      isTrue,
    );
  });

  testWidgets('quantity stops at one and allows two digits at large type', (
    tester,
  ) async {
    await _pump(tester, width: 320, scale: 3.1);
    for (var i = 0; i < 4; i++) {
      await tester.tap(find.byIcon(Icons.remove));
      await tester.pumpAndSettle();
    }
    expect(find.text('1'), findsOneWidget);
    for (var i = 0; i < 9; i++) {
      await tester.tap(find.byIcon(Icons.add));
      await tester.pumpAndSettle();
    }
    expect(find.text('10'), findsOneWidget);
    await _capture('two-digits');
  });

  testWidgets('failure preserves the draft and keyboard retry succeeds', (
    tester,
  ) async {
    await _pump(tester, lang: 'de', scale: 2, failFirst: true, reduce: true);
    await tester.tap(find.byIcon(Icons.add));
    await tester.tap(find.text('Fertig'));
    await tester.pumpAndSettle();
    expect(find.text('5'), findsOneWidget);
    final retry = find.text('Erneut versuchen');
    Focus.of(tester.element(retry)).requestFocus();
    await tester.pumpAndSettle();
    await _capture('retry');
    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    await tester.pumpAndSettle();
    expect(find.text('5× Bananen'), findsOneWidget);
  });

  testWidgets('busy and disabled actions cannot be submitted', (tester) async {
    var count = 0;
    Widget sample({String? busy, bool enabled = true}) => Center(
      heightFactor: 1,
      child: MarketButton(
        colors: MarketPalette.lemon.light,
        onPressed: enabled ? () => count++ : null,
        label: 'Save changes',
        busyLabel: busy,
      ),
    );
    await _pump(tester, child: sample());
    final button = find.byType(MarketButton);
    final size = tester.getSize(button);
    await _pump(tester, child: sample(busy: 'Saving'), reduce: true);
    expect(tester.getSize(button), size);
    expect(find.bySemanticsLabel('Saving'), findsOneWidget);
    await tester.tap(button);
    await _pump(tester, child: sample(enabled: false));
    await tester.tap(button);
    expect(count, isZero);
  });
}
