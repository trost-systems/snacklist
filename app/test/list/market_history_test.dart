import 'dart:convert';
import 'dart:io';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/list/add_sheet/suggestion.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/list_view/item_row.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../design/market_fixture.dart';
import 'item_targets.dart';
import 'list_preview.dart';

/// Use the same typed text, store and last purchase through the picker, the
/// correction step and the final row. Optionally capture this path for the
/// short in design/studio/campaign/squeeze. No account or real history.
void main() {
  setUpAll(loadListFonts);
  for (final language in ['en', 'de']) {
    testWidgets(
      'a previous purchase keeps the right shop and stays open · $language',
      (tester) async {
        final de = language == 'de';
        final name = de ? 'Zahnpasta' : 'Toothpaste';
        final detail = de ? 'Minze' : 'Mint';
        final store = de ? 'Drogerie' : 'Chemist';
        final purchase = Suggestion(
          SuggestionSource.history,
          ParsedEntry(
            name: name,
            properties: detail,
            storeId: 'dm',
            categoryId: 'other',
          ),
        );
        final query = de ? 'zahn' : 'tooth';
        final home = Household(
          id: 'home',
          name: de ? 'Einkauf' : 'Groceries',
          listId: 'groceries',
          memberCount: 2,
          isDefault: true,
        );
        final choice = MarketPreference(PaletteCache(name: 'lemon'));
        addTearDown(choice.close);
        final fixture = ListPreview();
        await fixture.pumpList(
          tester,
          size: const Size(360, 780),
          statusBar: 0,
          locale: Locale(language),
          market: true,
          preference: choice,
          session: signedIn(membership: InHousehold('peter', home, [home])),
          previewFlags: Flags(
            forced: const {
              ...marketFlags,
              independentListsFlag,
              listDeclutterFlag,
              inputStableRowsFlag,
              hideCategoriesFlag,
            },
          ),
          returning: true,
          seed: (r) {
            r
              ..stores = [
                Store(id: 'dm', name: store, sortOrder: 10),
                Store(id: 'lidl', name: de ? 'Markt' : 'Market', sortOrder: 20),
              ]
              ..lists = [
                HouseholdList(id: 'groceries', name: home.name, position: 1),
              ]
              ..rows.clear()
              ..remoteAdd(de ? 'Brot' : 'Bread', storeId: 'lidl');
            for (var i = 1; i <= query.length; i++) {
              final prefix = query.substring(0, i);
              r.suggestions[prefix] = [
                Suggestion(SuggestionSource.typed, ParsedEntry(name: prefix)),
                purchase,
                Suggestion(
                  SuggestionSource.catalog,
                  ParsedEntry(name: de ? 'Zahnbürste' : 'Toothbrush'),
                ),
              ];
            }
          },
        );
        final field = find.byKey(const ValueKey('add-item-field'));
        final sheet = find.byKey(const ValueKey('add-sheet-surface'));
        await tester.tap(field);
        tester.view
          ..padding = FakeViewPadding.zero
          ..viewInsets = const FakeViewPadding(bottom: 1260);
        await tester.pumpAndSettle();
        final id = 'squeeze-$language';
        final target = find.byKey(ValueKey('suggestion-${purchase.key}'));
        final bar = find.byKey(const ValueKey('add-bar-hex'));
        final input = tester.getRect(bar);
        for (var i = 1; i <= query.length; i++) {
          await tester.enterText(field, query.substring(0, i));
          // Let the debounced suggestion request reach the fixture.
          await tester.pump(const Duration(milliseconds: 120));
          await tester.pumpAndSettle();
          expect(tester.getRect(bar), input);
          expect(target.hitTestable(), findsOneWidget);
          await shoot('$id-type-$i');
        }
        final bounds = tester.getRect(target);
        final top = tester.getRect(sheet).top;
        expect(bounds.shortestSide, greaterThanOrEqualTo(48));
        expect(input.top, greaterThan(bounds.bottom));
        final tap = Offset(bounds.right - 24, bounds.center.dy);
        final recording = Platform.environment['MARKET_FILM'] == 'squeeze';
        final dir = Platform.environment['SCREENSHOT_DIR'];
        if (recording && dir != null) {
          final finger = await tester.startGesture(tap);
          for (var i = 0; i < 21; i++) {
            if (i == 6) {
              await finger.up();
            }
            await tester.pump(const Duration(microseconds: 33333));
            await shoot('$id-tap-$i');
          }
          File('$dir/$id.json').writeAsStringSync(
            jsonEncode({
              'length': query.length,
              'release': 6,
              'row': [bounds.left, bounds.top, bounds.width, bounds.height],
              'x': tap.dx,
              'y': tap.dy,
              'top': top,
              'bottom': tester.getRect(bar).bottom,
            }),
          );
        } else {
          await tester.tapAt(tap);
        }
        await tester.pumpAndSettle();
        final items = tester
            .element(field)
            .read<ListCubit>()
            .state
            .items
            .values;
        final added = items.singleWhere((item) => item.name == name);
        expect(added.status, ItemStatus.active);
        expect(added.storeId, 'dm');
        expect(added.properties, detail);
        expect(tester.getRect(sheet).top, greaterThan(top));
        expect(tester.getRect(bar), input);
        await shoot('$id-added');
        await tester.tap(find.byKey(const ValueKey('add-sheet-grabber')));
        tester.view
          ..padding = const FakeViewPadding(bottom: 102)
          ..viewInsets = FakeViewPadding.zero;
        await tester.pumpAndSettle();
        final row = find.byWidgetPredicate(
          (w) =>
              w is ItemRow &&
              w.item.name == name &&
              w.item.status == ItemStatus.active,
        );
        expect(itemCheckbox(row).hitTestable(), findsOneWidget);
        expect(
          tester.getRect(row).top,
          greaterThanOrEqualTo(tester.getRect(find.text(store).first).bottom),
        );
        expect(
          tester.getRect(row).bottom,
          lessThan(tester.getRect(find.text(de ? 'Brot' : 'Bread').first).top),
        );
        await shoot('$id-list');
        expect(tester.takeException(), isNull);
      },
    );
  }
}
