import 'dart:async';
import 'dart:io';
import 'dart:ui' show CheckedState, Tristate;

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/device_cache.dart';
import 'package:family_groceries/core/language.dart';
import 'package:family_groceries/core/localizations.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/settings/market_picker.dart';
import 'package:family_groceries/settings/settings_screen.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../design/fonts.dart';
import '../design/market_fixture.dart';

void main() {
  setUpAll(loadAppFonts);
  final captures = Platform.environment['SCREENSHOT_DIR'];

  test(
    'a late read and failed writes revert to the last saved choice',
    () async {
      final cache = PaletteCache(name: 'lemon')
        ..read = Completer<void>()
        ..fail.addAll(['berry', 'tomato']);
      final preference = MarketPreference(cache);
      addTearDown(preference.close);
      final first = preference.pick(MarketPalette.berry);
      final second = preference.pick(MarketPalette.tomato);
      expect(preference.state, MarketPalette.tomato);
      cache.read!.complete();
      expect(await first, isTrue, reason: 'older failures show no notice');
      expect(await second, isFalse);
      expect(cache.writes, ['berry', 'tomato']);
      expect(preference.state, MarketPalette.lemon);
      expect(cache.saved, 'lemon');
    },
  );

  test('rapid picks persist in order even when the screen closes', () async {
    final cache = PaletteCache()..write = Completer<void>();
    final preference = MarketPreference(cache);
    final first = preference.pick(MarketPalette.tomato);
    final second = preference.pick(MarketPalette.lemon);
    await preference.close();
    cache.write!.complete();
    await Future.wait([first, second]);
    expect(cache.writes, ['tomato', 'lemon']);
    expect(cache.saved, 'lemon');
  });

  Finder choice(String value) => find.byKey(ValueKey('list-theme-$value'));
  CheckedState checked(WidgetTester tester, String value) => tester
      .getSemantics(choice(value))
      .getSemanticsData()
      .flagsCollection
      .isChecked;

  Future<MarketPreference> pumpSettings(
    WidgetTester tester,
    PaletteCache cache, {
    Set<String> flags = const <String>{},
    double width = 358,
    double scale = 1,
    Brightness mode = Brightness.light,
    String lang = 'en',
  }) async {
    tester.view
      ..devicePixelRatio = 3
      ..physicalSize = Size(width, 780) * 3;
    addTearDown(tester.view.reset);
    tester.platformDispatcher.textScaleFactorTestValue = scale;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    final preference = MarketPreference(cache);
    addTearDown(preference.close);
    await tester.pumpWidget(
      MultiBlocProvider(
        providers: [
          RepositoryProvider<DeviceCache>.value(value: cache),
          BlocProvider(create: (_) => Flags(forced: flags)),
          BlocProvider(create: (_) => ThemeCubit(cache, ThemeMode.system)),
          BlocProvider(create: (_) => LanguageCubit(cache, null)),
          BlocProvider.value(value: preference),
        ],
        child: MaterialApp(
          debugShowCheckedModeBanner: false,
          theme: appTheme(mode),
          localizationsDelegates: appLocalizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          locale: Locale(lang),
          home: const Scaffold(body: SafeArea(child: SettingsScreen())),
        ),
      ),
    );
    await tester.pumpAndSettle();
    return preference;
  }

  testWidgets(
    'the default settings screen offers Market palettes with Pickle selected',
    (tester) async {
      await pumpSettings(tester, PaletteCache(), flags: {});
      expect(find.byType(MarketThemePicker), findsOneWidget);
      expect(checked(tester, 'pickle'), CheckedState.isTrue);
    },
  );

  testWidgets('immediate selection and local failure with a recovery notice', (
    tester,
  ) async {
    final cache = PaletteCache(name: 'berry')
      ..write = Completer<void>()
      ..fail.add('tomato');
    final preference = await pumpSettings(tester, cache);
    expect(checked(tester, 'berry'), CheckedState.isTrue);
    await tester.tap(choice('tomato'));
    await tester.pump();
    expect(preference.state, MarketPalette.tomato);
    expect(checked(tester, 'tomato'), CheckedState.isTrue);
    expect(cache.saved, 'berry');
    cache.write!.complete();
    await tester.pumpAndSettle();
    expect(checked(tester, 'berry'), CheckedState.isTrue);
    expect(checked(tester, 'tomato'), CheckedState.isFalse);
    expect(find.byType(SnackBar), findsOneWidget);
    expect(cache.saved, 'berry');
  });

  testWidgets(
    'unknown names fall back to Pickle and arrow keys change the choice',
    (tester) async {
      final cache = PaletteCache(name: 'missing');
      await pumpSettings(tester, cache);
      expect(checked(tester, 'pickle'), CheckedState.isTrue);
      final radio = tester.widget<RawRadio<MarketPalette>>(
        find.descendant(
          of: choice('pickle'),
          matching: find.byType(RawRadio<MarketPalette>),
        ),
      );
      radio.focusNode.requestFocus();
      await tester.pumpAndSettle();
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
      await tester.pumpAndSettle();
      expect(cache.saved, 'berry');
      expect(checked(tester, 'berry'), CheckedState.isTrue);
    },
  );

  testWidgets('start collapsed changes immediately and reverts on failure', (
    tester,
  ) async {
    final cache = PaletteCache()..write = Completer<void>();
    await pumpSettings(tester, cache);
    final toggle = find.byKey(const ValueKey('settings-start-collapsed'));
    await tester.ensureVisible(toggle);
    await tester.pumpAndSettle();
    expect(find.text('Display'), findsOneWidget);
    expect(
      find.descendant(
        of: toggle,
        matching: find.text('Fold all sections when the app starts.'),
      ),
      findsOneWidget,
    );
    bool on() =>
        tester
            .getSemantics(toggle)
            .getSemanticsData()
            .flagsCollection
            .isToggled ==
        Tristate.isTrue;
    expect(on(), isFalse);
    await tester.tap(toggle);
    await tester.pump();
    expect(on(), isTrue);
    cache.write!.completeError(StateError('Storage unavailable'));
    await tester.pumpAndSettle();
    expect(on(), isFalse);
    expect(find.byType(SnackBar), findsOneWidget);
  });

  for (final (width, scale, mode, lang) in const [
    (358.0, 1.0, Brightness.light, 'en'),
    (358.0, 1.0, Brightness.dark, 'de'),
    (320.0, 2.0, Brightness.dark, 'de'),
    (700.0, 1.0, Brightness.light, 'en'),
  ]) {
    testWidgets('theme tiles at $width / $scale / ${mode.name}', (
      tester,
    ) async {
      final cache = PaletteCache(name: 'berry');
      await pumpSettings(
        tester,
        cache,
        width: width,
        scale: scale,
        mode: mode,
        lang: lang,
      );
      if (captures != null && width == 358) {
        final context = tester.element(find.byType(SettingsScreen));
        await tester.runAsync(() async {
          for (final palette in MarketPalette.values) {
            await precacheImage(
              AssetImage('assets/market/${palette.name}.png'),
              context,
            );
          }
        });
        await tester.pumpAndSettle();
        await expectLater(
          find.byType(MaterialApp),
          matchesGoldenFile(Uri.file('$captures/settings-${mode.name}.png')),
        );
      }
      for (final palette in MarketPalette.values) {
        final tile = choice(palette.name);
        await tester.ensureVisible(tile);
        await tester.pumpAndSettle();
        expect(tester.getRect(tile).shortestSide, greaterThanOrEqualTo(48));
        // The character names stay the same in both languages.
        expect(tester.getSemantics(tile).label, palette.label);
        await tester.tap(tile);
        await tester.pumpAndSettle();
        expect(cache.saved, palette.name);
        expect(checked(tester, palette.name), CheckedState.isTrue);
        expect(tester.takeException(), isNull);
      }
    });
  }
}
