import 'dart:io';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/list/add_sheet/suggestion.dart';
import 'package:family_groceries/list/list_repository.dart';
import 'package:family_groceries/list/list_screen.dart';
import 'package:family_groceries/list/list_view/item_row.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:visibility_detector/visibility_detector.dart';

import '../design/market_fixture.dart';
import '../design/recording_art.dart';
import '../list/item_targets.dart';
import '../list/list_preview.dart';
import '../more/more_harness.dart';
import 'switcher_harness.dart';

Finder _key(String key) => find.byKey(ValueKey(key));

/// Each account sees the same groceries and its own theme. The second list
/// has its own partition, with a single member. No real user or invite.
void main() {
  setUpAll(loadListFonts);
  setUpAll(fakeSupabase);
  setUpAll(() {
    VisibilityDetectorController.instance.updateInterval = Duration.zero;
  });

  final capture = Platform.environment['SCREENSHOT_DIR'] != null;
  for (final (set, width, height, density) in [
    ('appstore-iphone69', 358.0, 778.0, 4.0),
    ('play-phone', 360.0, 800.0, 3.0),
    ('play-tablet7', 600.0, 2560 / 2.4, 2.4),
    ('play-tablet10', 1280.0, 720.0, 2.5),
    ('appstore-ipad13', 1032.0, 1376.0, 3.25),
  ]) {
    // The normal test run exercises the two compact journeys. Store capture
    // also checks every viewport, at or above its destination resolution.
    if (!capture && width != 358) {
      continue;
    }
    final apple = set.startsWith('appstore');
    final phone = width < 600;
    final wide = width >= 1000;
    for (final lang in ['de', 'en']) {
      for (final night in [false, true]) {
        final mode = night ? Brightness.dark : Brightness.light;
        testWidgets(
          'Market shopping list · $set · $lang · ${mode.name}',
          (tester) async {
            final de = lang == 'de';
            final home = Household(
              id: 'home',
              listId: 'food',
              name: de ? 'Einkauf' : 'Groceries',
              isDefault: true,
              memberCount: 2,
              role: HouseholdRole.owner,
            );
            final gifts = Household(
              id: 'club',
              listId: 'gifts',
              name: de ? 'Geschenke' : 'Gifts',
              role: HouseholdRole.owner,
            );
            final oil = de ? 'Olivenöl' : 'Olive oil';
            final olives = de ? 'Oliven' : 'Olives';
            final bread = de ? 'Brot' : 'Bread';
            final detail = de ? 'Nativ extra' : 'Extra virgin';
            final sourdough = de ? 'Sauerteig' : 'Sourdough';
            final market = de ? 'Wochenmarkt' : 'Farmers market';
            final bakery = de ? 'Bäckerei' : 'Bakery';
            final preference = MarketPreference(PaletteCache());
            addTearDown(preference.close);
            final tomatoes = de ? 'Tomaten' : 'Tomatoes';
            final produce = [
              (tomatoes, de ? '500 g' : '1 lb'),
              (de ? 'Basilikum' : 'Basil', null),
              (de ? 'Zitronen' : 'Lemons', '2'),
              (de ? 'Knoblauch' : 'Garlic', null),
            ];
            final baked = [
              ('Croissants', '2'),
              ('Baguette', null),
              (de ? 'Brötchen' : 'Bread rolls', '4'),
            ];
            final staples = [
              ('Spaghetti', de ? '500 g' : '1 lb'),
              ('Mozzarella', '2'),
              (de ? 'Hafermilch' : 'Oat milk', null),
              (de ? 'Kaffee' : 'Coffee', null),
            ];
            final farm = [
              (de ? 'Himbeeren' : 'Raspberries', null),
              (de ? 'Joghurt' : 'Yogurt', null),
              (de ? 'Honig' : 'Honey', null),
            ];
            const query = 'Oli';
            final usual = Suggestion(
              SuggestionSource.history,
              ParsedEntry(name: oil, storeId: 'market', properties: detail),
            );
            final app = await pumpSwitcher(
              tester,
              households: [home, gifts],
              homeLists: [
                HouseholdList(id: 'food', name: home.name, position: 0),
              ],
              clubLists: [
                HouseholdList(id: 'gifts', name: gifts.name, position: 0),
              ],
              preference: preference,
              returning: true,
              brightness: mode,
              locale: Locale(lang),
              size: Size(width, height),
              textScale: wide && apple ? 1.15 : 1,
              density: capture ? density : 1,
              flags: const {
                listDeclutterFlag,
                inputStableRowsFlag,
                onDeviceCatalogFlag,
                hideCategoriesFlag,
                recentlyUsedOpenFlag,
                learnedOrderFlag,
              },
              seed: (repo, private) {
                private.rows.clear();
                repo
                  ..members = const [
                    Member(id: 'peter', displayName: 'Sam', role: 'owner'),
                    Member(id: 'lea', displayName: 'Mia'),
                  ]
                  ..stores = [
                    Store(id: 'market', name: market, sortOrder: 1),
                    Store(id: 'bakery', name: bakery, sortOrder: 2),
                    if (!phone)
                      Store(
                        id: 'grocer',
                        name: de ? 'Supermarkt' : 'Supermarket',
                        sortOrder: 3,
                      ),
                    if (wide)
                      Store(
                        id: 'farm',
                        name: de ? 'Hofladen' : 'Farm shop',
                        sortOrder: 4,
                      ),
                  ]
                  ..rows.clear()
                  ..remoteAdd(
                    oil,
                    storeId: 'market',
                    addedBy: 'peter',
                    properties: detail,
                  )
                  ..suggestions[query] = [
                    const Suggestion(
                      SuggestionSource.typed,
                      ParsedEntry(name: query),
                    ),
                    usual,
                    Suggestion(
                      SuggestionSource.catalog,
                      ParsedEntry(name: olives),
                    ),
                  ];
                void fill(String store, Iterable<(String, String?)> products) {
                  for (final (name, amount) in products) {
                    repo.remoteAdd(
                      name,
                      quantity: amount,
                      storeId: store,
                      addedBy: 'peter',
                    );
                  }
                }

                fill(
                  'market',
                  produce.take(
                    phone ? (apple ? 3 : 2) : (wide && !apple ? 3 : 4),
                  ),
                );
                if (!phone) {
                  fill('bakery', baked.take(wide ? 3 : 2));
                  fill('grocer', staples);
                  if (wide) {
                    fill('farm', farm);
                  }
                }
                if (night) {
                  final loaf = repo.remoteAdd(
                    bread,
                    storeId: 'bakery',
                    properties: sourdough,
                  );
                  if (phone) {
                    fill('bakery', baked.take(1));
                  } else {
                    repo.remoteClaim(loaf.id);
                  }
                }
              },
            );
            final repo = app.home;
            repo.emitStatus!(ConnectionStatus.online);
            if (capture) {
              final context = tester.element(find.byType(ShoppingList));
              await tester.runAsync(() async {
                await loadRecordingArt(context, [
                  oil,
                  bread,
                  olives,
                  for (final p in [...produce, ...baked, ...staples, ...farm])
                    p.$1,
                ]);
                for (final palette in MarketPalette.values) {
                  await precacheImage(
                    AssetImage('assets/market/${palette.name}.png'),
                    context,
                  );
                }
              });
            }
            await tester.pumpAndSettle();
            Future<void> frame(String id) async {
              expect(tester.takeException(), isNull);
              await shoot('$set-$lang-$id');
            }

            Future<void> theme(MarketPalette palette) async {
              expect(await preference.pick(palette), isTrue);
              await tester.pumpAndSettle();
            }

            Future<void> press(Finder target) async {
              expect(target.hitTestable(), findsOneWidget);
              await tester.tap(target);
              await tester.pumpAndSettle();
            }

            // Let a temporary highlight or an Undo finish on the widget clock.
            Future<void> settle() async {
              await tester.pump(const Duration(seconds: 6));
              await tester.pumpAndSettle();
            }

            expect(checkboxForItem(oil).hitTestable(), findsOneWidget);
            if (night && !phone) {
              final loaf = repo.rows.values.singleWhere((i) => i.name == bread);
              expect(_key('claims-${loaf.id}'), findsOneWidget);
              await frame('bring');
              return;
            }
            if (night) {
              await press(checkboxForItem(tomatoes));
              await settle();
              await press(checkboxForItem(oil));
              final undo = find.byType(SnackBarAction);
              expect(undo.hitTestable(), findsOneWidget);
              await frame('undo');
              await press(undo);
              expect(checkboxForItem(oil).hitTestable(), findsOneWidget);
              return;
            }
            await frame('drop');
            await theme(MarketPalette.berry);
            final added = repo.remoteAdd(
              bread,
              storeId: 'bakery',
              properties: sourdough,
            );
            repo.emitItem!(added);
            await tester.pumpAndSettle();
            expect(_key('list-status'), findsOneWidget);
            expect(_key('new-${added.id}'), findsOneWidget);
            await frame('together');
            await settle();
            await theme(MarketPalette.lemon);
            await press(_key('list-switcher'));
            expect(_key('household-row-club').hitTestable(), findsOneWidget);
            await frame('lists');
            await press(_key('switcher-close'));
            await theme(MarketPalette.tomato);
            if (phone) {
              for (final (name, amount) in baked.take(apple ? 2 : 1)) {
                repo.emitItem!(
                  repo.remoteAdd(
                    name,
                    storeId: 'bakery',
                    quantity: amount,
                    addedBy: 'peter',
                  ),
                );
              }
              await tester.pumpAndSettle();
              await settle();
            }
            await press(_key('store-market'));
            expect(checkboxForItem(oil), findsNothing);
            expect(checkboxForItem(bread).hitTestable(), findsOneWidget);
            await frame('stores');
            await press(_key('store-market'));
            await theme(MarketPalette.berry);
            if (!phone) {
              await press(
                find.byWidgetPredicate(
                  (w) => w is ItemRow && w.item.name == oil,
                ),
              );
              expect(_key('edit-properties'), findsOneWidget);
              await frame('details');
              await press(_key('edit-cancel'));
              return;
            }
            await press(checkboxForItem(oil));
            await settle();
            final field = _key('add-item-field');
            await press(field);
            // Keep the operating system keyboard outside the crop.
            tester.view.viewInsets = FakeViewPadding(
              bottom: (height - (de ? 345 : 338)) * (capture ? density : 1),
            );
            await tester.pumpAndSettle();
            await tester.enterText(field, query);
            await tester.pump(const Duration(milliseconds: 150));
            await tester.pumpAndSettle();
            final target = _key('suggestion-${usual.key}');
            expect(target.hitTestable(), findsOneWidget);
            await frame('usual');
            await press(target);
            expect(
              repo.rows.values.any(
                (i) =>
                    i.name == oil &&
                    i.properties == detail &&
                    i.status == ItemStatus.active,
              ),
              isTrue,
            );
          },
          variant: TargetPlatformVariant.only(
            apple ? TargetPlatform.iOS : TargetPlatform.android,
          ),
        );
      }
    }
  }
}
