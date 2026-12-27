import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/list/list_repository.dart';
import 'package:family_groceries/list/list_view/item_row.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:visibility_detector/visibility_detector.dart';

import '../design/market_fixture.dart';
import 'list_preview.dart';

/// The real list for the website's "See the current app" disclosure.
/// SCREENSHOT_DIR selects a private output directory; see its capture notes.
void main() {
  setUpAll(() async {
    await loadListFonts();
    VisibilityDetectorController.instance.updateInterval = Duration.zero;
  });

  for (final locale in ['de', 'en']) {
    for (final brightness in Brightness.values) {
      for (final (width, size) in [
        ('compact', const Size(358, 400)),
        ('wide', const Size(500, 540)),
      ]) {
        testWidgets('site $width $locale ${brightness.name}', (tester) async {
          final de = locale == 'de';
          final names = de
              ? ['Olivenöl', 'Tomaten', 'Zitronen', 'Brot']
              : ['Olive oil', 'Tomatoes', 'Lemons', 'Bread'];
          final home = Household(
            id: 'list-home',
            listId: 'main',
            name: de ? 'Einkauf' : 'Groceries',
          );
          final fixture = ListPreview();
          await fixture.pumpList(
            tester,
            market: true,
            returning: true,
            size: size,
            statusBar: 0,
            locale: Locale(locale),
            brightness: brightness,
            session: signedIn(membership: InHousehold('peter', home, [home])),
            previewFlags: Flags(
              forced: {
                ...marketFlags,
                independentListsFlag,
                listDeclutterFlag,
                hideCategoriesFlag,
                inputStableRowsFlag,
                onDeviceCatalogFlag,
              },
            ),
            recordingProducts: names,
            seed: (repo) {
              repo
                ..lists = [
                  HouseholdList(id: 'main', name: home.name, position: 1),
                ]
                ..stores = [
                  Store(
                    id: 'market',
                    name: de ? 'Wochenmarkt' : 'Market',
                    sortOrder: 10,
                  ),
                  Store(
                    id: 'bakery',
                    name: de ? 'Bäckerei' : 'Bakery',
                    sortOrder: 20,
                  ),
                ]
                ..rows.clear()
                ..remoteAdd(
                  names[0],
                  storeId: 'market',
                  quantity: '1',
                  addedBy: 'peter',
                )
                ..remoteAdd(
                  names[1],
                  storeId: 'market',
                  quantity: de ? '500 g' : '1 lb',
                  addedBy: 'peter',
                )
                ..remoteAdd(
                  names[2],
                  storeId: 'market',
                  quantity: '2',
                  addedBy: 'peter',
                )
                ..remoteAdd(
                  names[3],
                  storeId: 'bakery',
                  quantity: '1',
                  addedBy: 'peter',
                );
            },
          );
          fixture.repo.emitStatus!(ConnectionStatus.online);
          await tester.pumpAndSettle();
          final field = find.byKey(const ValueKey('add-item-field'));
          expect(field, findsOneWidget);
          for (final name in names.take(3)) {
            final row = find.byWidgetPredicate(
              (widget) => widget is ItemRow && widget.item.name == name,
            );
            expect(row, findsOneWidget);
            expect(
              tester.getRect(row).bottom,
              lessThan(tester.getRect(field).top),
            );
          }
          final suffix = brightness == Brightness.dark ? '-dark' : '';
          await shoot('hero-$locale-$width$suffix');
        });
      }
    }
  }
}
