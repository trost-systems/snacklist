import 'dart:async';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/localizations.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/add_sheet/add_sheet_cubit.dart';
import 'package:family_groceries/list/list_cache.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/list_link.dart';
import 'package:family_groceries/list/list_parts.dart';
import 'package:family_groceries/list/list_view/item_row.dart';
import 'package:family_groceries/list/list_view/shopping_list_view.dart';
import 'package:family_groceries/tips/hints.dart';
import 'package:family_groceries/tips/hints_cubit.dart';
import 'package:family_groceries/tips/usage_log.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../list/fake_repository.dart';
import '../list/memory_cache.dart';
import 'hints_cubit_test.dart' show MemoryHintStore;

void main() {
  testWidgets('a hold marks the edit tip done, and cancelling keeps it done', (
    tester,
  ) async {
    final repo = FakeRepository();
    ['Brot', 'Milch', 'Käse', 'Eier', 'Butter'].forEach(repo.remoteAdd);
    final cache = MemoryListCache()
      ..prefs = const ListPrefs(hintDismissed: true);
    final store = MemoryHintStore();
    var now = DateTime(2026, 11, 8, 9);
    store.logs['peter'] = UsageLog(since: now).toJson();
    final list = ListCubit(repo, cache, userId: 'peter', clock: () => now)
      ..start();

    await tester.pumpWidget(
      MaterialApp(
        localizationsDelegates: appLocalizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        locale: const Locale('de'),
        home: Scaffold(
          body: MultiRepositoryProvider(
            providers: [
              RepositoryProvider<Flags?>.value(value: null),
              RepositoryProvider<AddSheetCubit?>.value(value: null),
              RepositoryProvider<ListLinks?>.value(value: null),
              RepositoryProvider<ListParts?>.value(value: null),
            ],
            child: MultiBlocProvider(
              providers: [
                BlocProvider.value(value: list),
                BlocProvider(
                  create: (context) {
                    final hints = HintsCubit(
                      store,
                      context.read<ListCubit>(),
                      platform: HintPlatform.android,
                      clock: () => now,
                    );
                    unawaited(hints.load());
                    return hints;
                  },
                ),
              ],
              child: const ShoppingListView(),
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    final card = find.byKey(const ValueKey('tip-edit-long-press'));
    expect(card, findsNothing, reason: 'the quiet start');
    now = now.add(const Duration(seconds: 11));
    await tester.pump(const Duration(seconds: 11));
    await tester.pumpAndSettle();
    expect(card, findsOneWidget);

    final row = find.byWidgetPredicate(
      (w) => w is ItemRow && w.item.name == 'Brot',
    );
    await tester.longPress(row);
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('edit-sheet')), findsOneWidget);
    expect(card, findsNothing, reason: 'done as the sheet opens');
    expect(store.of('peter').saw(Signal.editOpened), isTrue);
    expect(store.of('peter').saw(Signal.itemEdited), isFalse);

    await tester.tap(find.byKey(const ValueKey('edit-cancel')));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('edit-sheet')), findsNothing);
    expect(card, findsNothing, reason: 'cancelling keeps it done');
    expect(tester.widget<ItemRow>(row).item.name, 'Brot');

    await tester.pumpWidget(const SizedBox());
    await list.close();
  });
}
