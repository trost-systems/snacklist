import 'dart:io';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/language.dart';
import 'package:family_groceries/list/list_repository.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mocktail/mocktail.dart';

import '../design/fonts.dart';
import '../more/more_harness.dart';
import 'item_targets.dart';

void main() {
  setUpAll(() async {
    await fakeSupabase();
    await loadAppFonts();
  });
  for (final (language, scale, size) in [
    (AppLanguage.de, 2.0, const Size(320, 568)),
    (AppLanguage.en, 2.0, const Size(320, 568)),
    (AppLanguage.de, 1.0, const Size(358, 780)),
    (AppLanguage.en, 1.0, const Size(358, 780)),
  ]) {
    testWidgets('$language $scale $size signed in shell', (tester) async {
      tester.platformDispatcher.textScaleFactorTestValue = scale;
      addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      const first = Household(
        id: 'home',
        name: 'Einkauf',
        listId: 'main',
        isDefault: true,
      );
      const second = Household(
        id: 'other',
        name: 'Wochenende',
        listId: 'other',
      );
      final more = await pumpMore(
        tester,
        location: listPath,
        app: true,
        showDebugBanner: false,
        language: language,
        size: size,
        initial: const InHousehold('peter', first, [first, second]),
        flags: {
          marketQuickAddFlag,
          addFeedbackListFlag,
          addSheetCompactFlag,
          addAe2ListPeeksFlag,
          addMatchRowsFlag,
          independentListsFlag,
          hideCategoriesFlag,
          inputStableRowsFlag,
        },
        seed: (repo) {
          repo
            ..stores = [
              Store(
                id: 'lidl',
                name: language == AppLanguage.de ? 'Supermarkt' : 'Supermarket',
                sortOrder: 10,
              ),
            ]
            ..remoteAdd(
              language == AppLanguage.de ? 'Olivenöl' : 'Olive oil',
              storeId: 'lidl',
            )
            ..remoteAdd(
              language == AppLanguage.de ? 'Brot' : 'Bread',
              storeId: 'lidl',
            );
        },
      );
      await tester.pumpAndSettle();
      final context = tester.element(find.byType(MaterialApp));
      await tester.runAsync(() async {
        for (final n in ['pickle', 'sprig-full', 'sprig-reverse', 'bag']) {
          await precacheImage(AssetImage('assets/market/$n.png'), context);
        }
      });
      await tester.pumpAndSettle();
      Future<void> shot(String state) async {
        final dir = Platform.environment['SCREENSHOT_DIR'];
        if (dir != null) {
          await expectLater(
            find.byType(MaterialApp),
            matchesGoldenFile(
              Uri.file(
                '$dir/shell-${language.name}-${size.width.toInt()}-$state.png',
              ),
            ),
          );
        }
      }

      when(more.session.listOffers).thenAnswer((_) async => []);
      when(() => more.session.switchTo(any())).thenAnswer((_) async {});
      more.repo.emitStatus?.call(ConnectionStatus.online);
      await tester.pumpAndSettle();
      await shot('online');
      final itemName = language == AppLanguage.de ? 'Olivenöl' : 'Olive oil';
      await tester.tap(find.text(itemName));
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('edit-name')), findsOneWidget);
      await shot('edit');
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('add-item-field')));
      tester.view.viewInsets = const FakeViewPadding(bottom: 260);
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byKey(const ValueKey('add-item-field')),
        'Tee',
      );
      await tester.pumpAndSettle();
      await shot('add');
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pumpAndSettle();
      tester.view.resetViewInsets();
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(more.repo.rows.values.any((item) => item.name == 'Tee'), isTrue);
      if (scale == 2) {
        expect(
          tester
              .getSize(
                find.text(
                  language == AppLanguage.de ? 'Supermarkt' : 'Supermarket',
                ),
              )
              .height,
          lessThan(60),
        );
      }
      expect(find.byKey(const ValueKey('tab-list')), findsOneWidget);
      expect(find.byKey(const ValueKey('tab-more')), findsOneWidget);
      more.repo.online = false;
      more.repo.emitStatus?.call(ConnectionStatus.offline);
      await tester.pump(const Duration(seconds: 4));
      await tester.pumpAndSettle();
      await shot('offline');
      expect(find.byKey(const ValueKey('sync-indicator')), findsOneWidget);
      final item = language == AppLanguage.de ? 'Olivenöl' : 'Olive oil';
      await tester.tap(checkboxForItem(item));
      await tester.pumpAndSettle();
      await shot('pending');
      expect(find.byType(SnackBarAction), findsOneWidget);
      await tester.tap(find.byType(SnackBarAction));
      await tester.pumpAndSettle();
      expect(checkboxForItem(item), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey('list-switcher')));
      await tester.pumpAndSettle();
      await shot('switch');
      final row = find.byKey(const ValueKey('household-row-home'));
      final manage = find.byKey(const ValueKey('manage-list-main'));
      expect(row.hitTestable(), findsOneWidget);
      expect(manage.hitTestable(), findsOneWidget);
      expect(tester.getSize(manage).shortestSide, greaterThanOrEqualTo(48));
      final label = find.descendant(of: row, matching: find.text('Einkauf'));
      final manageIcon = find.descendant(
        of: manage,
        matching: find.byIcon(Icons.more_horiz),
      );
      Focus.of(tester.element(label)).requestFocus();
      await tester.pump();
      expect(Focus.of(tester.element(label)).hasPrimaryFocus, isTrue);
      Focus.of(tester.element(manageIcon)).requestFocus();
      await tester.pump();
      expect(Focus.of(tester.element(manageIcon)).hasPrimaryFocus, isTrue);
      if (language == AppLanguage.de && scale == 2) {
        final detail = find.descendant(
          of: row,
          matching: find.textContaining('Spracheingaben'),
        );
        expect(detail, findsOneWidget);
        expect(
          tester.getTopLeft(manage).dy,
          greaterThanOrEqualTo(tester.getBottomLeft(detail).dy),
        );
      }

      await tester.tap(find.text('Wochenende'));
      await tester.pumpAndSettle();
      verify(() => more.session.switchTo('other')).called(1);
      expect(tester.takeException(), isNull);
    });
  }
}
