import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/store_badge.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../more/more_harness.dart';
import 'fake_repository.dart';

/// Store details never expose the old category editor.
void main() {
  late FakeRepository repo;
  Finder key(String k) => find.byKey(ValueKey(k));

  setUpAll(fakeSupabase);

  Future<void> pump(
    WidgetTester tester,
    String? storeId, {
    List<Locale> device = const [Locale('de', 'DE')],
    Set<String> flags = const {},
  }) async {
    repo = (await pumpMore(
      tester,
      location: storeDetailsPath(storeId),
      size: const Size(358, 800),
      routes: listTabRoutes(),
      device: device,
      flags: flags,
    )).repo;
  }

  /// The rows' names top to bottom.
  List<String> shown(WidgetTester tester) =>
      [
        for (final name in ['Obst & Gemüse', 'Kühlregal', 'Sonstiges'])
          if (find.text(name).evaluate().isNotEmpty) name,
      ]..sort(
        (a, b) => tester
            .getTopLeft(find.text(a))
            .dy
            .compareTo(tester.getTopLeft(find.text(b)).dy),
      );

  Future<void> enterName(WidgetTester tester, String name) async {
    await tester.enterText(key('name-dialog-field'), name);
    await tester.pumpAndSettle();
    await tester.tap(key('name-dialog-confirm'));
    await tester.pumpAndSettle();
  }

  group('flag hide-categories', () {
    testWidgets('a store is its name alone: no categories, no order', (
      tester,
    ) async {
      await pump(tester, 'lidl', flags: {hideCategoriesFlag});
      expect(
        find.descendant(of: key('store-rename'), matching: find.text('Lidl')),
        findsOneWidget,
      );
      expect(key('store-rename'), findsOneWidget);
      expect(shown(tester), isEmpty);
      expect(key('category-add'), findsNothing);
      expect(find.textContaining('Kategorie'), findsNothing);
    });

    testWidgets('the section without a store has no screen: back to the '
        'stores', (tester) async {
      await pump(tester, null, flags: {hideCategoriesFlag});
      expect(key('stores-screen'), findsOneWidget);
      expect(find.textContaining('Kategorie'), findsNothing);
    });
  });

  group('a store', () {
    testWidgets('does not request a layout when no flags are cached', (
      tester,
    ) async {
      await pump(tester, 'lidl');
      expect(
        find.descendant(of: key('store-rename'), matching: find.text('Lidl')),
        findsOneWidget,
      );
      expect(shown(tester), isEmpty);
      expect(key('category-add'), findsNothing);
      expect(repo.catalogCalls, isEmpty);
    });

    testWidgets('is renamed at the top', (tester) async {
      await pump(tester, 'dm');
      expect(findLabel('Laden umbenennen'), findsOneWidget);
      await tester.tap(key('store-rename'));
      await tester.pumpAndSettle();
      expect(
        tester.widget<TextField>(key('name-dialog-field')).controller!.text,
        'dm',
      );
      await enterName(tester, 'Rossmann');
      expect(repo.catalogCalls, ['renameStore(dm, Rossmann)']);
      expect(
        find.descendant(
          of: key('store-rename'),
          matching: find.text('Rossmann'),
        ),
        findsOneWidget,
      );
    });

    testWidgets('the name and rename action share an edit row', (tester) async {
      await pump(tester, 'dm');
      final pill = key('store-rename');
      expect(
        find.descendant(of: pill, matching: find.text('dm')),
        findsOneWidget,
      );
      expect(
        find.descendant(of: pill, matching: findLabel('Laden umbenennen')),
        findsOneWidget,
      );
      expect(
        find.descendant(of: pill, matching: find.byType(StoreBadge)),
        findsNothing,
        reason: 'the edit icon identifies the action',
      );
      expect(
        find.descendant(of: pill, matching: find.byIcon(Icons.edit_outlined)),
        findsOneWidget,
      );
    });

    testWidgets("a rename onto another store's name keeps the dialog", (
      tester,
    ) async {
      await pump(tester, 'dm');
      await tester.tap(key('store-rename'));
      await tester.pumpAndSettle();
      await enterName(tester, 'lidl');
      expect(key('name-dialog-field'), findsOneWidget);
      expect(find.text('Einen Laden „Lidl“ gibt es schon.'), findsOneWidget);
      expect([for (final s in repo.stores) s.name], ['dm', 'Lidl']);
    });

    testWidgets('deleted on another device: back to the stores', (
      tester,
    ) async {
      final more = await pumpMore(
        tester,
        location: editPath,
        size: const Size(358, 800),
        routes: listTabRoutes(),
      );
      await tester.tap(find.text('dm'));
      await tester.pumpAndSettle();
      expect(key('store-details'), findsOneWidget);
      more.repo.stores = [...more.repo.stores.where((s) => s.id != 'dm')];
      await tester.element(key('store-details')).read<ListCubit>().resync();
      await tester.pumpAndSettle();
      expect(key('store-details'), findsNothing);
      expect(key('stores-screen'), findsOneWidget);
      expect(find.text('dm'), findsNothing);
    });

    testWidgets('a store that does not exist goes to the stores', (
      tester,
    ) async {
      await pump(tester, 'gone');
      expect(key('store-details'), findsNothing);
      expect(key('stores-screen'), findsOneWidget);
    });
  });

  testWidgets('a saved link to the old category editor opens Stores', (
    tester,
  ) async {
    await pump(tester, null);
    expect(key('stores-screen'), findsOneWidget);
    expect(key('category-add'), findsNothing);
    expect(find.text('Ohne Laden'), findsNothing);
    expect(repo.catalogCalls, isEmpty);
  });
}
