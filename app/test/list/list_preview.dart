import 'dart:io';

import 'package:bloc_test/bloc_test.dart';
import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/localizations.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/design/look.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/list_cache.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/list_holds.dart';
import 'package:family_groceries/list/list_screen.dart';
import 'package:family_groceries/list/list_view/item_row.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../design/fonts.dart';
import '../design/recording_art.dart';
import 'fake_repository.dart';
import 'memory_cache.dart';

/// Drive the same Flutter list and in-memory server for entry and shopping.
/// Capture real frames only when SCREENSHOT_DIR is set.
class _Session() extends MockCubit<Session> implements SessionCubit {
  @override
  Future<List<ShoppingOffer>> listOffers() async => const [];
}

final _screenshots = Platform.environment['SCREENSHOT_DIR'];

Future<void> loadListFonts() async {
  await loadAppFonts();
  if (Platform.environment['SCREENSHOT_EMOJI_FONT'] case final font?
      when _screenshots != null) {
    final bytes = File(font).readAsBytesSync();
    await (FontLoader(
      'Noto Color Emoji',
    )..addFont(Future.value(ByteData.view(bytes.buffer)))).load();
  }
}

SessionCubit signedIn({InHousehold? membership}) {
  final session = _Session();
  const home = Household(id: 'home', name: 'Home');
  whenListen(
    session,
    const Stream<Session>.empty(),
    initialState: membership ?? const InHousehold('peter', home, [home]),
  );
  return session;
}

Future<void> shoot(
  String name, {
  Map<String, String> withNotes = const {},
}) async {
  if (_screenshots case final dir?) {
    final products = checkRecordingArt(name, withNotes: withNotes);
    final frame = File('$dir/$name.png');
    await expectLater(find.byType(MaterialApp), matchesGoldenFile(frame.uri));
    recordProducts(frame, products);
  }
}

class ListPreview() {
  late FakeRepository repo;

  Future<void> pumpList(
    WidgetTester tester, {
    bool peeks = true,
    bool market = false,
    MarketPreference? preference,
    SessionCubit? session,
    Flags? previewFlags,
    bool returning = false,
    Size size = const Size(390, 844),
    double textScale = 1,
    double keyboard = 0,
    double statusBar = 47,
    Locale locale = const Locale('de'),
    Brightness brightness = Brightness.light,
    Map<String, ImageProvider<Object>> photos = const {},
    List<String> recordingProducts = const [],
    void Function(FakeRepository repo)? seed,
  }) async {
    if (market) {
      appLook = Look.soft;
      addTearDown(() => appLook = Look.hex);
    }
    tester.view
      ..devicePixelRatio = 3
      ..physicalSize = size * 3
      ..padding = FakeViewPadding(
        top: statusBar * 3,
        bottom: keyboard > 0 ? 0 : 34.0 * 3,
      )
      ..viewInsets = FakeViewPadding(bottom: keyboard * 3);
    addTearDown(tester.view.reset);
    tester.platformDispatcher.textScaleFactorTestValue = textScale;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    repo = FakeRepository()
      ..remoteAdd('Äpfel', storeId: 'lidl', categoryId: 'produce')
      ..remoteAdd('Joghurt', storeId: 'lidl', categoryId: 'chilled')
      ..remoteAdd('Seife', storeId: 'dm', categoryId: 'other')
      ..parsed['Milch'] = const ParsedEntry(
        name: 'Milch',
        categoryId: 'chilled',
        storeId: 'lidl',
      );
    seed?.call(repo);
    final memory = MemoryListCache();
    if (returning) {
      memory.prefs = const ListPrefs(hintDismissed: true);
    }
    final list = ListCubit(
      repo,
      memory,
      userId: 'peter',
      learnedOrder: () => previewFlags?.isOn(learnedOrderFlag) ?? false,
    )..start();
    final flags =
        previewFlags ??
        Flags(
          forced: {
            addFeedbackListFlag,
            inputStableRowsFlag,
            addSheetCompactFlag,
            addMatchRowsFlag,
            if (peeks) addAe2ListPeeksFlag,
            if (market) ...[marketQuickAddFlag, hideCategoriesFlag],
            if (session != null) listDeclutterFlag,
          },
        );
    addTearDown(list.close);
    addTearDown(flags.close);
    // The preview has no tabs. Forward the same refusals as ListScope
    // to the real list, including during the exit animation.
    final notices = RejectionNotices();
    final rejections = list.rejections.listen(
      (rejection) => notices.listTab?.call(rejection),
    );
    addTearDown(rejections.cancel);
    await tester.pumpWidget(
      MultiBlocProvider(
        providers: [
          RepositoryProvider.value(value: notices),
          BlocProvider.value(value: flags),
          BlocProvider.value(value: list),
          if (preference != null) BlocProvider.value(value: preference),
          if (session != null) BlocProvider.value(value: session),
        ],
        child: MaterialApp.router(
          debugShowCheckedModeBanner: false,
          theme: appTheme(brightness),
          localizationsDelegates: appLocalizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          locale: locale,
          routerConfig: GoRouter(
            routes: [
              GoRoute(
                path: '/',
                builder: (_, _) => Scaffold(
                  body: photos.isEmpty
                      ? const ShoppingList()
                      : ItemPhotos(images: photos, child: const ShoppingList()),
                ),
              ),
            ],
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    if (market && _screenshots != null) {
      final context = tester.element(find.byType(ShoppingList));
      await tester.runAsync(() async {
        await loadRecordingArt(context, recordingProducts);
        for (final name in [
          'bag',
          'pickle',
          'berry',
          'lemon',
          'tomato',
          'sprig-full',
          'sprig-reverse',
        ]) {
          await precacheImage(AssetImage('assets/market/$name.png'), context);
        }
      });
      await tester.pumpAndSettle();
    }
  }
}
