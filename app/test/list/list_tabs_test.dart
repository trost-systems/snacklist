import 'package:family_groceries/core/localizations.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/list_screen.dart';
import 'package:family_groceries/list/list_view/item_row.dart';
import 'package:family_groceries/list/model.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:visibility_detector/visibility_detector.dart';

import 'fake_repository.dart';
import 'memory_cache.dart';

const _weekly = HouseholdList(id: 'weekly', name: 'Wocheneinkauf', position: 0);
void main() {
  late FakeRepository repo;
  late ListCubit cubit;

  setUp(
    () => VisibilityDetectorController.instance.updateInterval = Duration.zero,
  );

  Future<void> pumpList(
    WidgetTester tester, {
    required List<HouseholdList> lists,
    String locale = 'de',
  }) async {
    tester.view
      ..devicePixelRatio = 3
      ..physicalSize = const Size(1170, 2532);
    addTearDown(tester.view.reset);
    repo = FakeRepository()
      ..lists = lists
      ..remoteAdd('Milch')
      ..remoteAdd('Schrauben')
      ..remoteAdd('Kuchen');
    await tester.pumpWidget(
      MaterialApp(
        localizationsDelegates: appLocalizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        locale: Locale(locale),
        home: BlocProvider(
          create: (_) =>
              cubit = ListCubit(repo, MemoryListCache(), userId: 'peter')
                ..start(),
          child: const ShoppingList(),
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  Finder key(String k) => find.byKey(ValueKey(k));
  List<String> rows(WidgetTester tester) => [
    for (final row in tester.widgetList<ItemRow>(find.byType(ItemRow)))
      row.item.name,
  ]..sort();

  testWidgets('one list: no tabs, every item', (tester) async {
    await pumpList(tester, lists: const [_weekly]);
    expect(key('list-tabs'), findsNothing);
    expect(rows(tester), ['Kuchen', 'Milch', 'Schrauben']);
  });

  testWidgets('a row says who brings it', (tester) async {
    await pumpList(tester, lists: const [_weekly]);
    final milk = repo.rows.values.firstWhere((i) => i.name == 'Milch');
    repo.emitClaim!(repo.remoteClaim(milk.id, quantity: '2'));
    cubit.claim(milk.id);
    await tester.pumpAndSettle();
    expect(find.text('Lea bringt 2 · Du bringst'), findsOneWidget);
    expect(
      find.bySemanticsLabel(RegExp('^Milch\nLea bringt 2 · Du bringst\$')),
      findsOneWidget,
    );
  });
}
