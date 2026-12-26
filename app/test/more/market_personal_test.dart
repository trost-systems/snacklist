import 'dart:async';
import 'dart:io';

import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/language.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/design/look.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/market_selection.dart';
import 'package:family_groceries/purchases/premium_server.dart';
import 'package:family_groceries/push/household_add_alert.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/session/your_name.dart';
import 'package:family_groceries/settings/account_repository.dart';
import 'package:family_groceries/settings/shopping_reminders.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show AuthState;

import '../analytics/fakes.dart';
import '../design/market_fixture.dart';
import '../list/list_preview.dart';
import '../purchases/fakes.dart';
import '../push/household_add_alert_test.dart' show FakePrefs;
import '../session/fake_your_name.dart';
import '../settings/fake_account.dart';
import '../settings/shopping_day_test.dart'
    show FakePush, FakeShoppingDayServer;
import '../settings/shopping_reminders_test.dart'
    show FakeReminderPush, FakeRemindersServer;
import 'more_harness.dart';

Finder _key(String id) => find.byKey(ValueKey(id));

Future<void> _press(WidgetTester tester, String id) async {
  final target = _key(id);
  if (target.evaluate().isEmpty) {
    final parent = id == 'account-delete'
        ? 'account-screen'
        : 'notifications-page';
    await tester.scrollUntilVisible(
      target,
      140,
      scrollable: find
          .descendant(of: _key(parent), matching: find.byType(Scrollable))
          .first,
    );
  }
  expect(target, findsOneWidget);
  await Scrollable.ensureVisible(tester.element(target), alignment: .5);
  await tester.pumpAndSettle();
  await tester.tap(target);
  await tester.pumpAndSettle();
  expect(tester.takeException(), isNull);
}

class const _Case(
  final MarketPalette palette,
  final Brightness mode, {
  final bool german = false,
  final Size size = const Size(358, 780),
  final double scale = 1,
}) {
  String get id =>
      '${palette.name}-${mode.name}-'
      '${german ? 'de' : 'en'}-${size.width.round()}';

  void checkSurface(WidgetTester tester, String id) {
    final context = tester.element(_key(id));
    expect(activeMarketColors(context), palette.of(mode), reason: id);
    expect(Theme.of(context).brightness, mode);
    expect(tester.takeException(), isNull);
  }

  Future<void> open(
    WidgetTester tester,
    String path, {
    FakeAccountRepository? account,
    FakeNameRepository? server,
    FakePrefs? prefs,
    FakeRemindersServer? reminders,
    Analytics? analytics,
    bool premium = false,
    bool classicDays = false,
  }) async {
    appLook = Look.soft;
    addTearDown(() => appLook = Look.hex);
    final preference = MarketPreference(PaletteCache(name: palette.name));
    addTearDown(preference.close);
    tester.platformDispatcher.textScaleFactorTestValue = scale;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    final auth = StreamController<AuthState>.broadcast();
    addTearDown(auth.close);
    final names = YourNameCubit(
      server ?? FakeNameRepository(),
      MemoryPostponements(),
      auth.stream,
    );
    addTearDown(names.close);
    auth.add(signedInAs('peter'));
    final alert = HouseholdAddAlert(null, prefs ?? FakePrefs());
    addTearDown(alert.close);
    final home = Household(
      id: 'home',
      name: german ? 'Einkauf' : 'Groceries',
      listId: 'main',
      isDefault: true,
    );
    await pumpMore(
      tester,
      app: true,
      size: size,
      pixelRatio: size.width > 800 ? 1 : 3,
      padding: size.height >= 700 && size.width < 800
          ? const EdgeInsets.only(top: 47, bottom: 34)
          : EdgeInsets.zero,
      location: path,
      showDebugBanner: false,
      initial: InHousehold('peter', home, [home]),
      preference: preference,
      names: names,
      account: account,
      householdAdd: alert,
      shoppingReminders: reminders == null
          ? null
          : FakeReminderPush().service(reminders),
      shoppingDay: classicDays
          ? FakePush().service(FakeShoppingDayServer({}))
          : null,
      analytics: analytics,
      premium: FakePremiumServer(
        premium: premium ? MyPremium.active : MyPremium.none,
      ),
      flags: {
        ...marketFlags,
        independentListsFlag,
        displayNameFlag,
        marketFirstTripFlag,
        pushHouseholdAddFlag,
        shoppingDayFlag,
        if (!classicDays) shoppingRemindersFlag,
      },
      language: AppLanguage.byCode(german ? 'de' : 'en'),
      deviceBrightness: mode,
    );
    if (Platform.environment['SCREENSHOT_DIR'] != null) {
      final context = tester.element(find.byType(Scaffold).first);
      await tester.runAsync(
        () => precacheImage(
          AssetImage('assets/market/${palette.name}.png'),
          context,
        ),
      );
    }
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
  }
}

const _small = _Case(
  MarketPalette.lemon,
  Brightness.dark,
  size: Size(320, 568),
  german: true,
  scale: 2,
);

void main() {
  setUpAll(loadListFonts);
  setUpAll(fakeSupabase);
  for (final study in const [
    _Case(MarketPalette.pickle, Brightness.light),
    _Case(MarketPalette.pickle, Brightness.light, german: true),
    _Case(MarketPalette.berry, Brightness.dark),
    _Case(MarketPalette.berry, Brightness.dark, german: true),
    _Case(MarketPalette.tomato, Brightness.light, size: Size(1120, 800)),
    _Case(
      MarketPalette.lemon,
      Brightness.light,
      size: Size(568, 320),
      scale: 1.4,
    ),
    _Case(
      MarketPalette.berry,
      Brightness.light,
      german: true,
      size: Size(320, 568),
      scale: 3.1,
    ),
    _small,
  ]) {
    final id = study.id;
    testWidgets('Account and display name follow the personal theme · $id', (
      tester,
    ) async {
      final name = FakeNameRepository(
        row: (name: 'Lea', chosen: true, fromEmail: false),
      );
      await study.open(
        tester,
        accountPath,
        account: FakeAccountRepository()..email = 'lea@example.org',
        server: name,
      );
      study.checkSurface(tester, 'account-name');
      await shoot('$id-account');
      await _press(tester, 'account-name');
      study.checkSurface(tester, 'your-name-sheet-save');
      expect(
        find.textContaining(study.german ? 'Einladungslink' : 'invite link'),
        findsOneWidget,
      );
      await shoot('$id-name');
      tester.view.viewInsets = FakeViewPadding(
        bottom: 212 * tester.view.devicePixelRatio,
      );
      await tester.pumpAndSettle();
      final field = find.descendant(
        of: _key('your-name-sheet'),
        matching: find.byType(TextField),
      );
      await tester.enterText(field, 'Lea Sommer');
      await tester.pumpAndSettle();
      final clear = study.size.height - 212;
      expect(tester.getCenter(field).dy, lessThan(clear + 1));
      await shoot('$id-typing');
      name.saveError = const NameOffline();
      await _press(tester, 'your-name-sheet-save');
      expect(_key('your-name-sheet-problem'), findsOneWidget);
      expect(find.text('Lea Sommer'), findsOneWidget);
      name.saveError = null;
      await _press(tester, 'your-name-sheet-save');
      expect(_key('your-name-sheet'), findsNothing);
      expect(name.row?.name, 'Lea Sommer');
      expect(find.text('Lea Sommer'), findsOneWidget);
    });

    testWidgets(
      'Delete requires the full word and a separate acknowledgement · $id',
      (tester) async {
        final account = FakeAccountRepository()
          ..email = 'lea@example.org'
          ..fateResult = [
            FateKept(study.german ? 'Einkauf' : 'Groceries', const [
              'Sam',
            ], isList: true),
          ];
        await study.open(tester, accountPath, account: account, premium: true);
        await _press(tester, 'account-delete');
        study.checkSurface(tester, 'account-delete-confirm');
        await shoot('$id-delete');
        bool enabled() =>
            tester
                .widget<MarketButton>(_key('account-delete-confirm'))
                .onPressed !=
            null;
        expect(enabled(), isFalse);
        final field = _key('account-delete-confirm-field');
        await tester.ensureVisible(field);
        await tester.enterText(field, study.german ? 'LÖSCHEN' : 'DELETE');
        await tester.pumpAndSettle();
        expect(enabled(), isFalse);
        await _press(tester, 'account-delete-premium-ack');
        expect(enabled(), isTrue);
        await tester.enterText(field, '');
        await tester.pumpAndSettle();
        expect(enabled(), isFalse);
        await _press(tester, 'account-delete-cancel');
        expect(_key('account-delete-dialog'), findsNothing);
        expect(account.deleteCalls, 0);
      },
    );

    testWidgets(
      'Reminder stays local until Save, can be edited and removed · $id',
      (tester) async {
        final server = FakeRemindersServer();
        await study.open(tester, notificationsPath, reminders: server);
        study.checkSurface(tester, 'settings-push-name-hidden');
        await shoot('$id-notifications');
        await _press(tester, 'reminder-add');
        study.checkSurface(tester, 'reminder-sheet');
        expect(
          tester.widget<MarketButton>(_key('reminder-save')).onPressed,
          isNull,
        );
        await _press(tester, 'reminder-day-6');
        await shoot('$id-eve');
        expect(
          tester.getSemantics(_key('reminder-day-6')),
          isSemantics(
            label: study.german ? 'Samstag' : 'Saturday',
            isSelected: true,
            isButton: true,
            hasTapAction: true,
          ),
        );
        await _press(tester, 'reminder-on-the-day');
        expect(server.rows, isEmpty);
        final clock = _key('reminder-time');
        expect(tester.widget<Text>(clock).maxLines, 1);
        if (study.scale > 1) {
          await Scrollable.ensureVisible(tester.element(clock), alignment: .35);
          await tester.pumpAndSettle();
        }
        await shoot('$id-choice');
        await _press(tester, 'reminder-save');
        final slot = server.rows.single.slot;
        expect(slot.weekday, 6);
        expect(slot.offset, ReminderOffset.onTheDay);
        expect(_key('reminder-sheet'), findsNothing);
        await Scrollable.ensureVisible(
          tester.element(_key('reminder-add')),
          alignment: .85,
        );
        await tester.pumpAndSettle();
        await shoot('$id-saved');
        await _press(tester, 'reminder-$slot');
        await _press(tester, 'reminder-delete');
        expect(server.rows, isEmpty);
      },
    );

    testWidgets(
      'Usage data starts with a separate choice and accepts No · $id',
      (tester) async {
        final store = MemoryAnalyticsStore();
        final sink = NativePostHog()..install();
        final analytics = await loadedAnalytics(store);
        await analytics.decide(granted: false);
        await study.open(tester, usageDataPath, analytics: analytics);
        await _press(tester, 'more-analytics');
        study.checkSurface(tester, 'analytics-consent-decline');
        expect(analytics.state.consent, isFalse);
        expect(store.id, isNull);
        await shoot('$id-privacy');
        await _press(tester, 'analytics-consent-decline');
        expect(analytics.state.consent, isFalse);
        expect(store.id, isNull);
        expect(sink.names, isEmpty);
        expect(
          tester.widget<MarketToggleRow>(_key('more-analytics')).value,
          isFalse,
        );
      },
    );
  }

  testWidgets(
    'A failed delete announces its reason and leaves Cancel in reach',
    (tester) async {
      final account = FakeAccountRepository()
        ..deleteError = const AccountOffline();
      await _small.open(tester, accountPath, account: account);
      await _press(tester, 'account-delete');
      final field = _key('account-delete-confirm-field');
      await tester.ensureVisible(field);
      await tester.enterText(field, 'LÖSCHEN');
      await tester.pumpAndSettle();
      await _press(tester, 'account-delete-confirm');
      expect(_key('account-delete-problem').hitTestable(), findsOneWidget);
      expect(_key('account-delete-cancel').hitTestable(), findsOneWidget);
      await _press(tester, 'account-delete-cancel');
      expect(_key('account-delete-dialog'), findsNothing);
      expect(account.deleteCalls, 1);
    },
  );

  testWidgets(
    'Reminder dial and typed time keep the dark list palette until Save',
    (tester) async {
      const study = _Case(MarketPalette.berry, Brightness.dark);
      final server = FakeRemindersServer();
      await study.open(tester, notificationsPath, reminders: server);
      await _press(tester, 'reminder-add');
      await _press(tester, 'reminder-day-6');
      await _press(tester, 'reminder-time-button');
      final clock = find.byType(TimePickerDialog);
      final theme = Theme.of(tester.element(clock));
      final colors = study.palette.of(study.mode);
      expect(theme.timePickerTheme.backgroundColor, colors.paper);
      expect(theme.colorScheme.primaryContainer, colors.selection);
      await shoot('reminder-clock');
      await tester.tap(find.byIcon(Icons.keyboard_outlined));
      await tester.pumpAndSettle();
      final fields = find.descendant(
        of: clock,
        matching: find.byType(TextField),
      );
      await tester.enterText(fields.first, '6');
      await tester.enterText(fields.last, '30');
      await tester.tap(find.text('OK'));
      await tester.pumpAndSettle();
      expect(server.rows, isEmpty);
      await _press(tester, 'reminder-save');
      expect(server.rows.single.slot.minute, 18 * 60 + 30);
    },
  );

  testWidgets('A first read can be retried before the automatic attempt', (
    tester,
  ) async {
    final server = FakeRemindersServer()..readFails = 1;
    await _small.open(tester, notificationsPath, reminders: server);
    expect(_key('reminder-add'), findsNothing);
    await _press(tester, 'reminders-retry');
    await tester.pump(const Duration(seconds: 11));
    await tester.pumpAndSettle();
    expect(server.calls, ['read']);
    expect(_key('reminders-retry'), findsNothing);
    expect(_key('reminder-add'), findsOneWidget);
  });

  testWidgets(
    'The privacy switch waits for a retry, then rolls back a failed save',
    (tester) async {
      final prefs = FakePrefs()..offline = true;
      await _small.open(tester, notificationsPath, prefs: prefs);
      const hidden = 'settings-push-name-hidden';
      expect(_key(hidden), findsNothing);
      expect(
        tester.widget<MarketRetryLine>(find.byType(MarketRetryLine)).message,
        contains('deinen Namen in Mitteilungen'),
      );
      final read = Completer<void>();
      prefs
        ..loadHold = read
        ..offline = false;
      await _press(tester, 'settings-push-retry');
      expect(
        tester.widget<MarketAction>(_key('settings-push-retry')).onPressed,
        isNull,
      );
      read.complete();
      await tester.pumpAndSettle();
      bool value() => tester.widget<MarketToggleRow>(_key(hidden)).value;
      expect(value(), isFalse);
      final gate = Completer<void>();
      prefs
        ..hold = gate
        ..offline = true;
      await _press(tester, hidden);
      expect(value(), isTrue);
      gate.complete();
      await tester.pumpAndSettle();
      expect(value(), isFalse);
      expect(find.byType(SnackBar), findsOneWidget);
    },
  );

  testWidgets(
    'The weekday-only mode supports multiple selections at large text',
    (tester) async {
      await _small.open(tester, notificationsPath, classicDays: true);
      for (final id in ['shopping-day-1', 'shopping-day-7']) {
        await _press(tester, id);
      }
      await shoot('${_small.id}-weekdays');
      for (final id in ['shopping-day-1', 'shopping-day-7']) {
        expect(
          tester.getSemantics(_key(id)),
          isSemantics(
            label: id.endsWith('1') ? 'Montag' : 'Sonntag',
            isSelected: true,
            isButton: true,
            hasTapAction: true,
          ),
        );
      }
    },
  );
}
