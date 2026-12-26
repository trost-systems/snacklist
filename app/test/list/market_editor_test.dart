import 'dart:convert';
import 'dart:io';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_form.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/list/list_view/item_row.dart';
import 'package:family_groceries/list/model.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../design/market_fixture.dart';
import 'list_preview.dart';
import 'retailer_fixtures.dart';

Finder _key(String name) => find.byKey(ValueKey(name));

Finder _row(String name) =>
    find.byWidgetPredicate((w) => w is ItemRow && w.item.name == name);

String _value(WidgetTester tester, String name) =>
    tester.widget<TextField>(_key('edit-$name')).controller!.text;

void _expectFieldOrder(WidgetTester tester) {
  final details = tester.getRect(_key('edit-properties'));
  expect(tester.getBottomLeft(_key('edit-quantity')).dy, lessThan(details.top));
  expect(details.bottom, lessThan(tester.getTopLeft(_key('edit-brand')).dy));
}

Future<void> _tap(WidgetTester tester, String name) async {
  final target = _key(name);
  if (target.hitTestable().evaluate().isEmpty) {
    await tester.ensureVisible(target);
    await tester.pumpAndSettle();
  }
  await tester.tap(target);
  await tester.pumpAndSettle();
}

Future<void> _keyboard(WidgetTester tester, {double height = 280}) async {
  tester.view
    ..padding = FakeViewPadding(top: 141, bottom: height == 0 ? 102 : 0)
    ..viewInsets = FakeViewPadding(bottom: height * 3);
  await tester.pumpAndSettle();
}

bool _filming(String id) =>
    Platform.environment['SCREENSHOT_DIR'] != null &&
    Platform.environment['MARKET_FILM'] == id;

Future<void> _film(WidgetTester tester, String id, String action) async {
  if (!_filming(id)) {
    return;
  }
  await tester.pump();
  for (var i = 0; i <= 10; i++) {
    await shoot('editor-motion-$action-$i');
    await tester.pump(const Duration(microseconds: 33333));
  }
}

void main() {
  setUpAll(loadListFonts);
  final fixture = ListPreview();

  Future<Item> shop(
    WidgetTester tester, {
    MarketPalette palette = MarketPalette.pickle,
    Brightness brightness = Brightness.light,
    bool german = false,
    bool sharing = false,
    String quantity = '4',
    Size size = const Size(358, 780),
    double scale = 1,
    Flags? flags,
  }) async {
    final preference = MarketPreference(PaletteCache(name: palette.name));
    addTearDown(preference.close);
    late Item bananas;
    await fixture.pumpList(
      tester,
      recordingProducts: const ['Cherrytomaten', 'Plantains'],
      market: true,
      returning: true,
      previewFlags: flags,
      session: signedIn(),
      preference: preference,
      size: size,
      brightness: brightness,
      locale: Locale(german ? 'de' : 'en'),
      textScale: scale,
      seed: (repo) {
        repo
          ..lists = [
            HouseholdList(
              id: 'main',
              name: german ? 'Einkauf' : 'Groceries',
              position: 1,
            ),
            if (sharing)
              const HouseholdList(id: 'trip', name: 'Camping', position: 2),
          ]
          ..stores = [
            Store(id: 'lidl', name: german ? 'Markt' : 'Market', sortOrder: 10),
            Store(
              id: 'dm',
              name: german ? 'Hofladen' : 'Farm shop',
              sortOrder: 20,
            ),
          ]
          ..rows.clear();
        bananas = repo.remoteAdd(
          german ? 'Bananen' : 'Bananas',
          quantity: quantity,
          storeId: 'lidl',
          categoryId: 'produce',
        );
        if (sharing) {
          repo.remoteClaim(bananas.id, quantity: '2');
        }
        repo
          ..remoteAdd(
            german ? 'Brot' : 'Bread',
            properties: german ? 'Sauerteig' : 'Sourdough',
            storeId: 'lidl',
          )
          ..remoteAdd(
            german ? 'Olivenöl' : 'Olive oil',
            properties: german ? 'Nativ extra' : 'Extra virgin',
            storeId: 'lidl',
          )
          ..remoteAdd(
            german ? 'Hafermilch' : 'Oat milk',
            properties: german ? 'Ungesüßt' : 'Unsweetened',
            storeId: 'lidl',
          );
      },
    );
    return bananas;
  }

  for (final palette in MarketPalette.values) {
    for (final mode in Brightness.values) {
      final id = '${palette.name}-${mode.name}';
      testWidgets('Edit from the list · $id · six bananas, two ripe', (
        tester,
      ) async {
        final item = await shop(tester, palette: palette, brightness: mode);
        final repo = fixture.repo;
        final row = _row(item.name);
        // Record actual targets for the review. Remove the system's top
        // inset and leave the checkbox outside the edit target.
        List<double> bounds(Finder control, {double inset = 0}) {
          final rect = tester.getRect(control);
          return [
            rect.left + inset,
            rect.top - 47,
            rect.width - inset,
            rect.height,
          ];
        }

        final banana = bounds(row, inset: 48);
        await shoot('editor-$id-0-list');
        await tester.tap(row);
        await _film(tester, id, 'open');
        await tester.pumpAndSettle();
        expect(find.byType(MarketFormSheet), findsOneWidget);
        expect(
          activeMarketColors(tester.element(_key('edit-name'))),
          same(palette.of(mode)),
        );
        expect(_value(tester, 'quantity'), '4');
        _expectFieldOrder(tester);
        expect(_key('edit-list'), findsNothing);
        expect(_key('chip-category'), findsNothing);
        for (final target in [
          'name',
          'properties',
          'brand',
          'quantity-minus',
          'quantity-plus',
          'cancel',
          'done',
          'claim',
        ]) {
          expect(
            tester.getSize(_key('edit-$target')).shortestSide,
            greaterThanOrEqualTo(48),
            reason: target,
          );
        }
        expect(_key('edit-done').hitTestable(), findsOneWidget);
        if (Platform.environment['SCREENSHOT_DIR'] case final dir?) {
          File('$dir/editor-$id.json').writeAsStringSync(
            jsonEncode({
              'row': banana,
              for (final name in [
                'quantity-plus',
                'quantity-minus',
                'properties',
                'done',
                'cancel',
              ])
                name: bounds(_key('edit-$name')),
            }),
          );
        }
        await shoot('editor-$id-1-open');
        await _tap(tester, 'edit-quantity-plus');
        expect(_value(tester, 'quantity'), '5');
        await shoot('editor-$id-1-five');
        await _tap(tester, 'edit-quantity-plus');
        expect(_value(tester, 'quantity'), '6');
        await shoot('editor-$id-2-six');
        final details = _key('edit-properties');
        final editable = find.descendant(
          of: details,
          matching: find.byType(EditableText),
        );
        final beforeFocus = tester.getRect(editable);
        final beforeDone = tester.getRect(_key('edit-done'));
        await _tap(tester, 'edit-properties');
        final field = tester.widget<InputDecorator>(
          find.descendant(of: details, matching: find.byType(InputDecorator)),
        );
        expect(field.isFocused, isTrue);
        final borders = field.decoration;
        expect(
          borders.focusedBorder!.borderSide.width -
              borders.enabledBorder!.borderSide.width,
          greaterThanOrEqualTo(HlFocus.ringWidth),
        );
        expect(tester.getRect(editable), beforeFocus);
        expect(tester.getRect(_key('edit-done')), beforeDone);
        if (_filming(id)) {
          const note = 'Two ripe';
          for (var n = 0; n <= note.length; n++) {
            await tester.enterText(
              _key('edit-properties'),
              note.substring(0, n),
            );
            await tester.pump(const Duration(milliseconds: 100));
            await shoot('editor-typing-$n');
          }
        }
        await _keyboard(tester);
        await tester.enterText(_key('edit-properties'), 'Two ripe');
        await tester.pumpAndSettle();
        expect(_key('edit-done').hitTestable(), findsOneWidget);
        expect(_key('edit-cancel').hitTestable(), findsOneWidget);
        expect(
          tester.getBottomLeft(_key('edit-done')).dy,
          lessThanOrEqualTo(500),
        );
        expect(
          tester.getBottomLeft(_key('edit-properties')).dy,
          lessThan(tester.getTopLeft(_key('edit-done')).dy),
        );
        expect(repo.sent, isEmpty);
        await shoot('editor-$id-3-details');
        await _keyboard(tester, height: 0);
        await shoot('editor-$id-4-review');
        if (_filming(id)) {
          final label = find.descendant(
            of: _key('edit-done'),
            matching: find.text('Done'),
          );
          final rest = tester.getCenter(label);
          final tap = await tester.startGesture(rest);
          await tester.pump();
          // Give the sheet time to distinguish the press from a drag, then
          // capture the button's travel before releasing the finger.
          for (var i = 0; i < 8; i++) {
            await tester.pump(const Duration(microseconds: 33333));
            await shoot('editor-press-$i');
          }
          expect(tester.getCenter(label).dy - rest.dy, HlDepth.edge);
          await tap.up();
        } else {
          await tester.tap(_key('edit-done'));
        }
        await _film(tester, id, 'done');
        await tester.pumpAndSettle();
        expect(_key('edit-sheet'), findsNothing);
        final saved = tester.widget<ItemRow>(row).item;
        expect(saved.status, ItemStatus.active);
        expect(saved.quantity, '6');
        expect(saved.properties, 'Two ripe');
        expect(repo.sent.single, isA<EditItem>());
        await shoot('editor-$id-5-saved');
        expect(tester.takeException(), isNull);
      });
    }
  }

  testWidgets(
    'a concurrent brand survives Done and cancelling the next draft',
    (tester) async {
      final item = await shop(tester, palette: MarketPalette.berry);
      final repo = fixture.repo;
      final row = _row(item.name);
      await tester.tap(row);
      await tester.pumpAndSettle();
      await _tap(tester, 'edit-quantity-plus');
      final fromLea = item.copyWith(brand: () => 'Fairtrade');
      repo.rows[item.id] = fromLea;
      repo.emitItem!(fromLea);
      await tester.pumpAndSettle();
      expect(_value(tester, 'quantity'), '5');
      await _tap(tester, 'edit-done');
      expect((repo.sent.single as EditItem).changes.toColumns(), {
        'quantity': '5',
      });
      expect(tester.widget<ItemRow>(row).item.brand, 'Fairtrade');
      await tester.tap(row);
      await tester.pumpAndSettle();
      expect(_value(tester, 'brand'), 'Fairtrade');
      await tester.enterText(_key('edit-name'), '  ');
      await tester.pumpAndSettle();
      expect(tester.widget<MarketButton>(_key('edit-done')).onPressed, isNull);
      expect(find.bySemanticsLabel('Name required'), findsOneWidget);
      await tester.testTextInput.receiveAction(TextInputAction.done);
      await tester.pumpAndSettle();
      expect(_key('edit-sheet'), findsOneWidget);
      await shoot('editor-empty-name');
      await tester.enterText(_key('edit-name'), 'Plantains');
      await _tap(tester, 'edit-claim');
      await _tap(tester, 'edit-cancel');
      expect(repo.sent, hasLength(1));
      expect(tester.widget<ItemRow>(row).item.name, 'Bananas');
      expect(repo.claims, isEmpty);
    },
  );

  for (final lang in ['de', 'en']) {
    testWidgets(
      'An item and its existing share stay visible together · $lang',
      (tester) async {
        final item = await shop(
          tester,
          palette: MarketPalette.lemon,
          german: lang == 'de',
          sharing: true,
          size: const Size(358, 476),
        );
        await Scrollable.ensureVisible(
          tester.element(_row(item.name)),
          alignment: .25,
        );
        await tester.pumpAndSettle();
        await tester.tap(_row(item.name));
        await tester.pumpAndSettle();
        final name = _key('edit-name');
        final header = tester.getRect(name);
        final shares = _key('edit-claim-others');
        await Scrollable.ensureVisible(tester.element(shares), alignment: .85);
        await tester.pumpAndSettle();
        expect(tester.getRect(name), header);
        expect(_key('edit-claim').hitTestable(), findsOneWidget);
        expect(_key('edit-claim-amount'), findsNothing);
        expect(shares, findsOneWidget);
        expect(
          tester.getRect(shares).bottom,
          lessThan(tester.getRect(_key('edit-done')).top),
        );
        await shoot('editor-share-$lang');
        await _tap(tester, 'edit-cancel');
        expect(fixture.repo.sent, isEmpty);
      },
    );
  }

  testWidgets('German store, list and claim stay staged until Done', (
    tester,
  ) async {
    final item = await shop(
      tester,
      palette: MarketPalette.lemon,
      sharing: true,
      german: true,
    );
    final repo = fixture.repo;
    await tester.tap(_row(item.name));
    await tester.pumpAndSettle();
    expect(_key('edit-claim-others'), findsOneWidget);
    await shoot('editor-shared');
    await _tap(tester, 'chip-store');
    await shoot('editor-choose-store');
    await _tap(tester, 'store-option-dm');
    await _tap(tester, 'edit-list-trip');
    await _tap(tester, 'edit-claim');
    await _tap(tester, 'edit-claim-amount');
    await tester.enterText(_key('edit-claim-amount'), '2');
    await tester.pumpAndSettle();
    expect(repo.sent, isEmpty);
    await shoot('editor-claimed');
    await _tap(tester, 'edit-done');
    final saved = repo.rows[item.id]!;
    expect(saved.listId, 'trip');
    expect(saved.storeId, 'dm');
    expect(repo.claims[(item.id, 'peter')]?.quantity, '2');
    expect(repo.claims[(item.id, 'lea')]?.quantity, '2');
  });

  testWidgets(
    'flag loss during editing keeps focus and only affects the next sheet',
    (tester) async {
      final flags = Flags()
        ..replace({for (final flag in marketFlags) flag: true});
      final item = await shop(tester, flags: flags);
      await tester.tap(_row(item.name));
      await tester.pumpAndSettle();
      await tester.enterText(_key('edit-properties'), 'Ripe');
      final focus = FocusManager.instance.primaryFocus;
      flags.replace({
        for (final flag in marketFlags) flag: flag != marketQuickAddFlag,
      });
      await tester.pumpAndSettle();
      expect(find.byType(MarketFormSheet), findsOneWidget);
      expect(FocusManager.instance.primaryFocus, same(focus));
      await tester.testTextInput.receiveAction(TextInputAction.done);
      await tester.pumpAndSettle();
      expect(tester.widget<ItemRow>(_row(item.name)).item.properties, 'Ripe');
      await tester.tap(_row(item.name));
      await tester.pumpAndSettle();
      expect(find.byType(MarketFormSheet), findsNothing);
      expect(_key('edit-done'), findsOneWidget);
      expect(_value(tester, 'properties'), 'Ripe');
      await _tap(tester, 'edit-cancel');
    },
  );

  for (final (width, height, scale, keyboard) in [
    (320.0, 568.0, 1.0, 250.0),
    (320.0, 640.0, 2.0, 250.0),
    (358.0, 780.0, 3.2, 300.0),
    (700.0, 360.0, 1.0, 158.0),
  ]) {
    testWidgets(
      'short viewport $width × $height at $scale keeps focus and units',
      (tester) async {
        tester.platformDispatcher.accessibilityFeaturesTestValue =
            const FakeAccessibilityFeatures(disableAnimations: true);
        addTearDown(
          tester.platformDispatcher.clearAccessibilityFeaturesTestValue,
        );
        final item = await shop(
          tester,
          palette: MarketPalette.tomato,
          brightness: Brightness.dark,
          german: true,
          size: Size(width, height),
          scale: scale,
          quantity: '500 g',
        );
        final row = _row(item.name);
        await tester.ensureVisible(row);
        await tester.pumpAndSettle();
        await tester.tap(row);
        await tester.pumpAndSettle();
        _expectFieldOrder(tester);
        await shoot(
          'editor-large-${width.toInt()}-${scale.toStringAsFixed(1)}',
        );
        await _tap(tester, 'edit-name');
        final first = FocusManager.instance.primaryFocus;
        await _keyboard(tester, height: keyboard);
        expect(FocusManager.instance.primaryFocus, same(first));
        await tester.enterText(_key('edit-name'), 'Cherrytomaten');
        await tester.pumpAndSettle();
        await _tap(tester, 'edit-quantity-plus');
        expect(_value(tester, 'quantity'), '600 g');
        await _tap(tester, 'edit-quantity');
        await tester.enterText(_key('edit-quantity'), 'eine große Packung');
        await tester.pumpAndSettle();
        expect(
          tester.widget<IconButton>(_key('edit-quantity-plus')).onPressed,
          isNull,
        );
        await tester.enterText(_key('edit-quantity'), '600 g');
        await tester.pumpAndSettle();
        final quantity = _key('edit-quantity');
        final scroll = find.descendant(
          of: quantity,
          matching: find.byType(Scrollable),
        );
        final position = tester.state<ScrollableState>(scroll).position;
        expect(
          position.maxScrollExtent,
          0,
          reason: 'Show all of 600 g on focus',
        );
        await _keyboard(tester, height: 0);
        await tester.ensureVisible(_key('edit-name'));
        await tester.pumpAndSettle();
        await shoot(
          'editor-scale-${width.toInt()}-${scale.toStringAsFixed(1)}',
        );
        await _tap(tester, 'edit-claim');
        expect(_key('edit-claim-amount').hitTestable(), findsOneWidget);
        await _tap(tester, 'edit-done');
        expect(fixture.repo.rows[item.id]?.quantity, '600 g');
        expect(fixture.repo.rows[item.id]?.name, 'Cherrytomaten');
        expect(tester.takeException(), isNull);
      },
    );
  }

  testWidgets(
    'the form reveals the claim amount and store choices above a keyboard',
    (tester) async {
      final item = await shop(
        tester,
        sharing: true,
        brightness: Brightness.dark,
        palette: MarketPalette.berry,
      );
      await tester.tap(_row(item.name));
      await tester.pumpAndSettle();
      await _tap(tester, 'edit-properties');
      await _keyboard(tester);
      final footer = tester.getRect(_key('edit-done'));
      final header = tester.getRect(_key('edit-name'));
      await _tap(tester, 'chip-store');
      expect(_key('store-option-new').hitTestable(), findsOneWidget);
      expect(tester.getRect(_key('edit-done')), footer);
      await _tap(tester, 'store-option-dm');
      await _tap(tester, 'edit-claim');
      expect(_key('edit-claim-amount').hitTestable(), findsOneWidget);
      expect(tester.getRect(_key('edit-done')), footer);
      expect(tester.getRect(_key('edit-name')), header);
      await shoot('editor-revealed');
      await _tap(tester, 'edit-cancel');
      expect(fixture.repo.sent, isEmpty);
    },
  );

  testWidgets('Tab goes from Details to Brand before reaching Done', (
    tester,
  ) async {
    final item = await shop(tester, palette: MarketPalette.berry);
    final row = _row(item.name);
    await tester.tap(row);
    await tester.pumpAndSettle();
    await _tap(tester, 'edit-quantity-plus');
    await tester.enterText(_key('edit-properties'), 'Two ripe');
    await tester.pumpAndSettle();
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pumpAndSettle();
    expect(
      tester
          .widget<EditableText>(
            find.descendant(
              of: _key('edit-brand'),
              matching: find.byType(EditableText),
            ),
          )
          .focusNode
          .hasFocus,
      isTrue,
    );
    tester.testTextInput.enterText('Fairtrade');
    await tester.pumpAndSettle();
    final done = find.descendant(
      of: _key('edit-done'),
      matching: find.text('Done'),
    );
    for (var i = 0; i < 9 && !Focus.of(tester.element(done)).hasFocus; i++) {
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pumpAndSettle();
    }
    expect(Focus.of(tester.element(done)).hasFocus, isTrue);
    await shoot('editor-keyboard');
    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    await tester.pumpAndSettle();
    expect(tester.widget<ItemRow>(row).item.properties, 'Two ripe');
    expect(tester.widget<ItemRow>(row).item.brand, 'Fairtrade');
    await tester.tap(row);
    await tester.pumpAndSettle();
    await _tap(tester, 'edit-quantity-minus');
    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    await tester.pumpAndSettle();
    expect(tester.widget<ItemRow>(row).item.quantity, '5');
    expect(fixture.repo.sent, hasLength(1));
  });

  testWidgets(
    'creating a store saves the store only, Cancel keeps the old assignment',
    (tester) async {
      final item = await shop(
        tester,
        palette: MarketPalette.berry,
        sharing: true,
      );
      await tester.tap(_row(item.name));
      await tester.pumpAndSettle();
      await _tap(tester, 'chip-store');
      await _tap(tester, 'store-option-new');
      await _keyboard(tester);
      await tester.enterText(_key('store-new-field'), 'Corner shop');
      await tester.pumpAndSettle();
      expect(_key('store-new-confirm').hitTestable(), findsOneWidget);
      expect(_key('store-new-cancel').hitTestable(), findsOneWidget);
      await shoot('editor-new-store');
      await _tap(tester, 'store-new-confirm');
      expect(_key('store-new-field'), findsNothing);
      expect(fixture.repo.stores.map((s) => s.name), contains('Corner shop'));
      await _tap(tester, 'edit-cancel');
      expect(fixture.repo.rows[item.id]?.storeId, item.storeId);
      expect(fixture.repo.sent, isEmpty);
    },
  );

  testWidgets('Store apps in the editor leave the item untouched until Done', (
    tester,
  ) async {
    final flags = Flags(forced: {...marketFlags, openStoreAppFlag});
    addTearDown(flags.close);
    final item = await shop(tester, flags: flags);
    seedRetailers(fixture.repo);
    await tester.tap(_row(item.name));
    await tester.pumpAndSettle();
    await _tap(tester, 'chip-store');
    await _tap(tester, 'store-option-new');
    await tester.enterText(_key('store-new-field'), 'Re');
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));
    await tester.pumpAndSettle();
    await _tap(tester, 'chain-suggestion-rewe-DE');
    await _tap(tester, 'store-app-back');
    expect(fixture.repo.stores.map((s) => s.name), isNot(contains('REWE')));
    await tester.enterText(_key('store-new-field'), 'Lidl near work');
    await tester.pumpAndSettle();
    await _tap(tester, 'store-new-confirm');
    await _tap(tester, 'store-app-connect');
    expect(fixture.repo.stores.last.retailer?.key, lidl.key);
    expect(fixture.repo.stores.last.name, 'Lidl near work');
    expect(fixture.repo.rows[item.id]?.storeId, item.storeId);
    await _tap(tester, 'edit-done');
    expect(fixture.repo.rows[item.id]?.storeId, fixture.repo.stores.last.id);
  });

  testWidgets(
    'learned order replaces category and moving stores clears the placement',
    (tester) async {
      final item = await shop(
        tester,
        flags: Flags(forced: {...marketFlags, learnedOrderFlag}),
      );
      await tester.tap(_row(item.name));
      await tester.pumpAndSettle();
      expect(_key('chip-category'), findsNothing);
      await _tap(tester, 'chip-place');
      await _tap(tester, 'place-option-start');
      await _tap(tester, 'chip-store');
      await _tap(tester, 'store-option-dm');
      expect(_key('chip-place'), findsNothing);
      await _tap(tester, 'edit-done');
      expect((fixture.repo.sent.single as EditItem).changes.toColumns(), {
        'store_id': 'dm',
      });
    },
  );
}
