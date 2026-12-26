import 'dart:io';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/localizations.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/dictation.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/list_screen.dart';
import 'package:family_groceries/list/list_view/item_row.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:visibility_detector/visibility_detector.dart';

import 'dictation_test.dart' show FakeDictation, SpeakingDictation;
import 'fake_repository.dart';
import 'list_preview.dart';
import 'memory_cache.dart';

Future<void> _shot(String name) async {
  final dir = Platform.environment['SCREENSHOT_DIR'];
  if (dir == null) {
    return;
  }
  Directory(dir).createSync(recursive: true);
  await expectLater(
    find.byType(MaterialApp),
    matchesGoldenFile('$dir/$name.png'),
  );
}

Flags _marketFlags() => Flags(
  forced: {
    marketQuickAddFlag,
    addFeedbackListFlag,
    addSheetCompactFlag,
    addAe2ListPeeksFlag,
    addMatchRowsFlag,
  },
);

Future<FakeRepository> _pumpDictation(
  WidgetTester tester,
  Dictation dictation,
) async {
  tester.view
    ..devicePixelRatio = 3
    ..physicalSize = const Size(390 * 3, 844 * 3);
  addTearDown(tester.view.reset);
  final repo = FakeRepository();
  final flags = _marketFlags();
  addTearDown(flags.close);
  await tester.pumpWidget(
    MaterialApp(
      localizationsDelegates: appLocalizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      locale: const Locale('en'),
      home: MultiBlocProvider(
        providers: [
          BlocProvider.value(value: flags),
          BlocProvider(
            create: (_) =>
                ListCubit(repo, MemoryListCache(), userId: 'peter')..start(),
          ),
        ],
        child: ShoppingList(dictation: dictation),
      ),
    ),
  );
  await tester.pumpAndSettle();
  return repo;
}

void main() {
  final preview = ListPreview();

  setUpAll(() async {
    await loadListFonts();
    VisibilityDetectorController.instance.updateInterval = Duration.zero;
  });

  testWidgets('sheet open keeps the add field in view', (tester) async {
    await preview.pumpList(
      tester,
      market: true,
      keyboard: 280,
      returning: true,
      locale: const Locale('en'),
    );
    await tester.tap(find.byKey(const ValueKey('add-item-field')));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const ValueKey('add-item-field')), 'mil');
    await tester.pumpAndSettle();
    await _shot('market-suggestions-sheet');
  });

  testWidgets('voice listening shows cancel and send', (tester) async {
    final speaking = SpeakingDictation();
    await _pumpDictation(tester, speaking);
    await tester.tap(find.byTooltip('Dictate'));
    await tester.pump();
    speaking.say!('Milk and bread');
    await tester.pump();
    expect(find.byKey(const ValueKey('dictation-cancel')), findsOneWidget);
    expect(find.byKey(const ValueKey('dictation-send')), findsOneWidget);
    await _shot('market-voice-listening');
    await speaking.cancel();
    await tester.pumpAndSettle();
  });

  testWidgets('Market dictation failure uses the list palette', (tester) async {
    await _pumpDictation(
      tester,
      FakeDictation(problem: DictationProblem.unavailable),
    );
    await tester.tap(find.byTooltip('Dictate'));
    await tester.pumpAndSettle();
    expect(
      Theme.of(tester.element(find.byType(SnackBar)))
          .snackBarTheme
          .backgroundColor,
      MarketPalette.pickle.of(Brightness.light).notice,
    );
  });

  testWidgets('spotlighted voice add on the list', (tester) async {
    final dictation = FakeDictation();
    await _pumpDictation(tester, dictation);
    await tester.tap(find.byTooltip('Dictate'));
    await tester.pump();
    dictation.finish.complete(Heard('Milk and bread'));
    await tester.pumpAndSettle();
    final cubit = tester
        .element(find.byKey(const ValueKey('add-item-field')))
        .read<ListCubit>();
    expect(cubit.spotlight, isNotEmpty);
    await _shot('market-voice-spotlight');
    await tester.pump(const Duration(milliseconds: 1300));
  });

  testWidgets('spotlighted own MCP add on the list', (tester) async {
    await preview.pumpList(
      tester,
      market: true,
      returning: true,
      locale: const Locale('en'),
    );
    final cubit = tester.element(find.byType(ItemRow).first).read<ListCubit>();
    final milk = preview.repo.remoteAdd('Oat milk', addedBy: 'peter');
    preview.repo.emitItem!(milk);
    await tester.pumpAndSettle();
    expect(cubit.spotlight, contains(milk.id));
    await _shot('market-mcp-spotlight');
    await tester.pump(const Duration(milliseconds: 1300));
  });
}
