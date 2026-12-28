import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:cupertino_ui/cupertino_ui.dart' show CupertinoPicker;
import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/localizations.dart';
import 'package:family_groceries/core/notices.dart';
import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/section_label.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/settings/shopping_reminders.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'shopping_day_test.dart' show FixedZone;

/// Thursday 26 November 2026, 10:30 on the device's clock.
final thursday = DateTime(2026, 11, 26, 10, 30);

ReminderSlot slot(int weekday, ReminderOffset offset, int hour, [int m = 0]) =>
    ReminderSlot(weekday: weekday, offset: offset, minute: hour * 60 + m);

const before = ReminderOffset.dayBefore;
const onDay = ReminderOffset.onTheDay;

/// The person's reminders on the server: a save at or after today's time
/// counts today as sent, a duplicate and a 15th are refused, as the RPCs do.
class FakeRemindersServer({
  final List<ReminderSlot> initial = const [],
  final DateTime Function()? clock,

  /// The date the initial reminders last went out.
  final DateTime? sentOn,
}) implements ShoppingRemindersRepository {
  late final rows = <ShoppingReminder>[
    for (final (i, slot) in initial.indexed)
      ShoppingReminder(id: 'r$i', slot: slot, sentOn: sentOn),
  ];
  final calls = <String>[];
  var failing = false;

  /// How many of the next writes fail, then the rest go through.
  var failNext = 0;

  /// How many of the next reads fail.
  var readFails = 0;

  /// Set, the next write is refused for it, whatever the rows say (another
  /// device got there first).
  ReminderRefusal? refuse;

  /// Set, a write waits for it.
  Completer<void>? hold;
  var _ids = 100;

  DateTime get _now => (clock ?? () => thursday)();

  @override
  Future<List<ShoppingReminder>> read() async {
    if (readFails > 0) {
      readFails--;
      throw StateError('offline');
    }
    calls.add('read');
    return [...rows];
  }

  Future<void> _gate() async {
    await hold?.future;
    if (failing) {
      throw StateError('offline');
    }
    if (failNext > 0) {
      failNext--;
      throw StateError('offline');
    }
    if (refuse case final reason?) {
      refuse = null;
      throw ReminderRefused(reason);
    }
  }

  /// As `update_shopping_reminder`: the old date only on the same days,
  /// today once today's time has passed, never back.
  ShoppingReminder _row(String id, ReminderSlot slot, ShoppingReminder? old) =>
      ShoppingReminder(
        id: id,
        slot: slot,
        sentOn: sentAfterSave(old, slot, _now),
      );

  @override
  Future<ShoppingReminder> add(
    ReminderSlot slot,
    String timeZone,
    String locale,
  ) async {
    await _gate();
    if (rows.any((r) => r.slot == slot)) {
      throw const ReminderRefused(ReminderRefusal.duplicate);
    }
    if (rows.length >= reminderLimit) {
      throw const ReminderRefused(ReminderRefusal.limit);
    }
    calls.add('add $slot $timeZone $locale');
    final row = _row('r${_ids++}', slot, null);
    rows.add(row);
    return row;
  }

  @override
  Future<ShoppingReminder> update(
    String id,
    ReminderSlot slot,
    String timeZone,
    String locale,
  ) async {
    await _gate();
    if (rows.any((r) => r.slot == slot && r.id != id)) {
      throw const ReminderRefused(ReminderRefusal.duplicate);
    }
    calls.add('update $id $slot $timeZone $locale');
    final at = rows.indexWhere((r) => r.id == id);
    final row = _row(id, slot, rows[at]);
    rows[at] = row;
    return row;
  }

  @override
  Future<void> delete(String id) async {
    await _gate();
    calls.add('delete $id');
    rows.removeWhere((r) => r.id == id);
  }

  @override
  Future<void> refresh(String timeZone, String locale) async {
    calls.add('refresh $timeZone $locale');
  }
}

/// PushRegistration as SR1 sees it.
class FakeReminderPush() {
  var allowed = true;
  var on = true;
  var householdAdd = false;
  final calls = <String>[];

  /// What the weekday chips' clear waiting on the device saw: settled
  /// before each call, dropped after a save that worked.
  final clear = <String>[];

  ShoppingReminders service(
    FakeRemindersServer server, {
    DateTime Function()? now,
  }) => ShoppingReminders(
    server,
    const FixedZone('Europe/Berlin'),
    () async {
      calls.add('optIn');
      return allowed;
    },
    () async {
      calls.add('resume');
      return on;
    },
    () async => calls.add('forget'),
    () async => householdAdd,
    now: now ?? () => thursday,
    settlePendingClear: () async => clear.add('settle'),
    dropPendingClear: () async => clear.add('drop'),
  );
}

/// A device clock a test can move.
final class TestClock(var DateTime now);

void main() {
  group('ReminderSlot', () {
    test('the day before a Monday shop fires on Sunday', () {
      expect(slot(1, before, 19).fireWeekday, 7);
      expect(slot(6, before, 19).fireWeekday, 5);
      expect(slot(6, onDay, 9).fireWeekday, 6);
    });

    test('next firing: the coming fire day at its time, a real date', () {
      expect(
        slot(6, before, 19).nextFire(thursday),
        DateTime(2026, 11, 27, 19),
      );
      expect(
        slot(6, onDay, 9, 15).nextFire(thursday),
        DateTime(2026, 11, 28, 9, 15),
      );
      // SR-Q11: the day before at 00:30 is Friday 00:30.
      expect(
        slot(6, before, 0, 30).nextFire(thursday),
        DateTime(2026, 11, 27, 0, 30),
      );
    });

    test("today's time passed: next week (SR-Q7)", () {
      final evening = DateTime(2026, 11, 27, 20);
      final saturday = slot(6, before, 19);
      expect(saturday.passedToday(evening), isTrue);
      expect(saturday.nextFire(evening), DateTime(2026, 12, 4, 19));
      expect(saturday.passedToday(thursday), isFalse);
      final now = DateTime(2026, 11, 27, 19);
      expect(saturday.passedToday(now), isTrue, reason: 'at the minute');
      expect(saturday.nextFire(now), DateTime(2026, 12, 4, 19));
    });

    test('a day that already went out is skipped', () {
      final early = DateTime(2026, 11, 27, 8);
      final sent = DateTime(2026, 11, 27);
      expect(
        slot(6, before, 19).nextFire(early, sentOn: sent),
        DateTime(2026, 12, 4, 19),
      );
    });
  });

  group('ShoppingReminders', () {
    test('opening with none: no prompt, no push call, no write (C2)', () async {
      final server = FakeRemindersServer();
      final push = FakeReminderPush();
      expect(await push.service(server).load('de'), isEmpty);
      expect(push.calls, isEmpty);
      expect(server.calls, ['read']);
    });

    test(
      'opening with reminders and push on refreshes the zone only',
      () async {
        final server = FakeRemindersServer(initial: [slot(6, before, 19)]);
        final push = FakeReminderPush();
        await push.service(server).load('en');
        await pumpEventQueue();
        expect(push.calls, ['resume']);
        expect(server.calls, ['read', 'refresh Europe/Berlin en']);
      },
    );

    test('a device without push leaves the zone alone', () async {
      final server = FakeRemindersServer(initial: [slot(6, before, 19)]);
      final push = FakeReminderPush()..on = false;
      await push.service(server).load('de');
      await pumpEventQueue();
      expect(server.calls, ['read']);
    });

    test('a save asks for push first, then saves with the zone', () async {
      final server = FakeRemindersServer();
      final push = FakeReminderPush();
      final (result, saved) = await push
          .service(server)
          .save(slot(6, before, 19), 'de');
      expect(result, ReminderSaved.saved);
      expect(saved?.slot, slot(6, before, 19));
      expect(push.calls, ['optIn']);
      expect(server.calls, ['add 6 dayBefore 1140 Europe/Berlin de']);
    });

    test('refused permission saves nothing on the server (SR-Q12)', () async {
      final server = FakeRemindersServer();
      final push = FakeReminderPush()..allowed = false;
      final (result, _) = await push
          .service(server)
          .save(slot(6, before, 19), 'de');
      expect(result, ReminderSaved.pushBlocked);
      expect(server.calls, isEmpty);
    });

    test("the server's refusals are told apart", () async {
      final server = FakeRemindersServer()..refuse = ReminderRefusal.limit;
      final service = FakeReminderPush().service(server);
      expect(
        (await service.save(slot(1, onDay, 8), 'de')).$1,
        ReminderSaved.limit,
      );
      server.refuse = ReminderRefusal.duplicate;
      expect(
        (await service.save(slot(1, onDay, 8), 'de')).$1,
        ReminderSaved.duplicate,
      );
      server.failing = true;
      expect(
        (await service.save(slot(1, onDay, 8), 'de')).$1,
        ReminderSaved.failed,
      );
    });

    test(
      'the last one deleted with the alert off forgets the device',
      () async {
        final server = FakeRemindersServer(initial: [slot(6, before, 19)]);
        final push = FakeReminderPush();
        expect(await push.service(server).delete('r0', last: true), isTrue);
        expect(push.calls, ['forget']);
        expect(server.rows, isEmpty);
      },
    );

    test('the alert still on, or one left: the device keeps push', () async {
      final server = FakeRemindersServer(
        initial: [slot(6, before, 19), slot(2, before, 18)],
      );
      final push = FakeReminderPush()..householdAdd = true;
      final service = push.service(server);
      await service.delete('r0', last: false);
      await service.delete('r1', last: true);
      expect(push.calls, isEmpty);
    });

    test('the server decides whether a delete was the last one', () async {
      final server = FakeRemindersServer(
        initial: [slot(6, before, 19), slot(2, before, 18)],
      );
      final push = FakeReminderPush();
      await push.service(server).delete('r1', last: true);
      expect(push.calls, isEmpty, reason: 'r0 is still on the server');
    });

    test("the page's guess only when the server cannot be read", () async {
      final server = FakeRemindersServer(initial: [slot(6, before, 19)])
        ..readFails = 1;
      final push = FakeReminderPush();
      await push.service(server).delete('r0', last: true);
      expect(push.calls, ['forget']);
    });

    test("the chips' clear waiting offline goes first; a save that works "
        'supersedes it', () async {
      final server = FakeRemindersServer();
      final push = FakeReminderPush();
      final service = push.service(server);
      await service.load('de');
      expect(push.clear, ['settle']);
      server.failing = true;
      await service.save(slot(6, before, 19), 'de');
      expect(push.clear, ['settle', 'settle'], reason: 'kept: not saved');
      server.failing = false;
      await service.save(slot(6, before, 19), 'de');
      expect(push.clear, ['settle', 'settle', 'settle', 'drop']);
      await service.delete('r100', last: true);
      expect(push.clear.last, 'settle');
    });

    test('a delete the server refused keeps the device on push', () async {
      final server = FakeRemindersServer(initial: [slot(6, before, 19)])
        ..failing = true;
      final push = FakeReminderPush();
      expect(await push.service(server).delete('r0', last: true), isFalse);
      expect(push.calls, isEmpty);
    });
  });

  group('the SR1 section', () {
    Future<(FakeRemindersServer, FakeReminderPush)> pump(
      WidgetTester tester, {
      List<ReminderSlot> initial = const [],
      Locale locale = const Locale('de'),
      bool flag = true,
      bool always24 = false,
      DateTime? now,
      TestClock? clock,
      DateTime? sentOn,
      void Function(FakeRemindersServer server)? seed,
      void Function(FakeReminderPush push)? before,
    }) async {
      tester.view
        ..devicePixelRatio = 1
        ..physicalSize = const Size(390, 2400);
      addTearDown(tester.view.reset);
      final time = clock ?? TestClock(now ?? thursday);
      final server = FakeRemindersServer(
        initial: initial,
        clock: () => time.now,
        sentOn: sentOn,
      );
      seed?.call(server);
      final push = FakeReminderPush();
      before?.call(push);
      final shown = Flags(forced: {if (flag) shoppingRemindersFlag});
      addTearDown(shown.close);
      final popups = Popups();
      await tester.pumpWidget(
        MultiBlocProvider(
          providers: [BlocProvider.value(value: shown)],
          child: RepositoryProvider<ShoppingReminders?>.value(
            value: push.service(server, now: () => time.now),
            child: MaterialApp(
              theme: appTheme(Brightness.light),
              localizationsDelegates: appLocalizationsDelegates,
              supportedLocales: AppLocalizations.supportedLocales,
              locale: locale,
              navigatorObservers: [popups],
              builder: (context, child) => MediaQuery(
                data: MediaQuery.of(context)
                    .copyWith(alwaysUse24HourFormat: always24),
                child: NoticesHost(popups: popups, child: child!),
              ),
              home: const Scaffold(
                body: SingleChildScrollView(child: ShoppingRemindersSettings()),
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      return (server, push);
    }

    Finder key(String k) => find.byKey(ValueKey(k));
    Finder row(ReminderSlot s) => key('reminder-$s');

    Future<void> tap(WidgetTester tester, String k) async {
      await tester.ensureVisible(key(k));
      await tester.pumpAndSettle();
      await tester.tap(key(k));
      await tester.pumpAndSettle();
    }

    /// Types [hour] and [minute] into the readout's dialog: on Android
    /// the dial first, switched to the keyboard; on iOS the keyboard.
    Future<void> setTime(WidgetTester tester, int hour, int minute) async {
      await tap(tester, 'reminder-time-button');
      expect(find.byType(TimePickerDialog), findsOneWidget);
      final toggle = find.descendant(
        of: find.byType(TimePickerDialog),
        matching: find.byIcon(Icons.keyboard_outlined),
      );
      if (toggle.evaluate().isNotEmpty) {
        await tester.tap(toggle);
        await tester.pumpAndSettle();
      }
      final fields = find.descendant(
        of: find.byType(TimePickerDialog),
        matching: find.byType(TextField),
      );
      await tester.enterText(fields.at(0), '$hour');
      await tester.enterText(fields.at(1), '$minute'.padLeft(2, '0'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('OK'));
      await tester.pumpAndSettle();
      expect(find.byType(TimePickerDialog), findsNothing);
    }

    /// Opens the add sheet and picks [s]; Save is the caller's.
    Future<void> compose(WidgetTester tester, ReminderSlot s) async {
      await tap(tester, 'reminder-add');
      await tap(tester, 'reminder-day-${s.weekday}');
      await tap(
        tester,
        s.offset == before ? 'reminder-day-before' : 'reminder-on-the-day',
      );
      await setTime(tester, s.minute ~/ 60, s.minute % 60);
    }

    List<String> rowsShown(WidgetTester tester) => [
      for (final element
          in find
              .byWidgetPredicate(
                (w) =>
                    w.key is ValueKey<String> &&
                    (w.key! as ValueKey<String>).value.startsWith(
                      'reminder-',
                    ) &&
                    w is MarketMenuRow,
              )
              .evaluate())
        (element.widget.key! as ValueKey<String>).value,
    ];

    testWidgets('empty: the title inside the card, a short line and the add '
        'button; opening asks nothing and writes nothing (C2)', (tester) async {
      final (server, push) = await pump(tester);
      expect(
        find.descendant(
          of: key('shopping-reminders'),
          matching: key('reminders-title'),
        ),
        findsOneWidget,
        reason: 'job 500: the title sits in the card, no label above it',
      );
      expect(find.byType(HlSectionLabel), findsNothing);
      expect(
        find.textContaining('Lege Erinnerungen für deine Einkaufstage an'),
        findsNothing,
        reason: 'job 500: no description',
      );
      expect(find.text('Noch keine Erinnerung.'), findsOneWidget);
      expect(find.text('Erinnerung hinzufügen'), findsOneWidget);
      expect(push.calls, isEmpty, reason: 'no OS prompt, no token');
      expect(server.calls, ['read'], reason: 'no row');
    });

    testWidgets('nothing without the flag', (tester) async {
      final (server, _) = await pump(tester, flag: false);
      expect(key('shopping-reminders'), findsNothing);
      expect(server.calls, isEmpty);
    });

    testWidgets('the sheet starts at the day before, 19:00, with no day; '
        'closing it stores nothing (SR-Q3, C2)', (tester) async {
      final (server, push) = await pump(tester);
      await tap(tester, 'reminder-add');
      expect(find.text('Neue Erinnerung'), findsOneWidget);
      expect(tester.widget<Text>(key('reminder-time')).data, '19:00');
      expect(key('reminder-wheel'), findsNothing, reason: 'iOS only');
      for (var day = 1; day <= 7; day++) {
        expect(
          find
              .descendant(
                of: key('reminder-day-$day'),
                matching: find.byIcon(Icons.check_rounded),
              )
              .evaluate()
              .isNotEmpty,
          isFalse,
        );
      }
      expect(
        tester.widget<MarketButton>(key('reminder-save')).onPressed,
        isNull,
        reason: 'no day picked yet',
      );
      await tap(tester, 'reminder-cancel');
      expect(key('reminder-sheet'), findsNothing);
      expect(push.calls, isEmpty);
      expect(server.calls, ['read']);
      expect(find.text('Noch keine Erinnerung.'), findsOneWidget);
    });

    testWidgets('one reminder: shown at once, then saved; the first Save '
        'asks for push', (tester) async {
      final (server, push) = await pump(tester);
      server.hold = Completer();
      await compose(tester, slot(6, before, 19));
      expect(find.text('Nächste: Fr., 27. Nov., 19:00'), findsOneWidget);
      await tester.tap(key('reminder-save'));
      await tester.pumpAndSettle();
      expect(row(slot(6, before, 19)), findsOneWidget, reason: 'optimistic');
      expect(server.rows, isEmpty);
      server.hold!.complete();
      await tester.pumpAndSettle();
      expect(push.calls, ['optIn']);
      expect(server.calls, ['read', 'add 6 dayBefore 1140 Europe/Berlin de']);
      expect(find.text('Am Tag davor, 19:00'), findsOneWidget);
      expect(find.text('Samstag'), findsOneWidget);
      expect(find.text('Nächste: Fr., 27. Nov., 19:00'), findsOneWidget);
      expect(find.text('Noch keine Erinnerung.'), findsNothing);
      expect(find.byType(SnackBar), findsNothing);
    });

    testWidgets('three and more across days, in shopping-day order; the day '
        'before and on the day; two on one shopping day both shown', (
      tester,
    ) async {
      await pump(
        tester,
        initial: [
          slot(6, onDay, 9, 15),
          slot(2, before, 18),
          slot(6, before, 20),
          slot(4, onDay, 17, 30),
        ],
      );
      expect(rowsShown(tester), [
        'reminder-${slot(2, before, 18)}',
        'reminder-${slot(4, onDay, 17, 30)}',
        'reminder-${slot(6, before, 20)}',
        'reminder-${slot(6, onDay, 9, 15)}',
      ]);
      expect(find.text('Am Tag davor, 18:00'), findsOneWidget);
      expect(find.text('Nächste: Mo., 30. Nov., 18:00'), findsOneWidget);
      expect(find.text('Am Tag davor, 20:00'), findsOneWidget);
      expect(find.text('Am Einkaufstag, 09:15'), findsOneWidget);
      expect(find.text('Nächste: Sa., 28. Nov., 09:15'), findsOneWidget);
      expect(find.text('Am Einkaufstag, 17:30'), findsOneWidget);
      expect(find.text('Nächste: Do., 26. Nov., 17:30'), findsOneWidget);
      expect(find.textContaining('Vorabend'), findsNothing);
    });

    testWidgets('time already passed today: saved, today skipped, and said '
        'so (SR-Q7)', (tester) async {
      final (server, _) = await pump(
        tester,
        now: DateTime(2026, 11, 27, 20, 15),
      );
      await compose(tester, slot(6, before, 19));
      expect(find.text('Nächste: Fr., 4. Dez., 19:00'), findsOneWidget);
      await tap(tester, 'reminder-save');
      expect(server.rows.single.sentOn, DateTime(2026, 11, 27));
      expect(
        find.text(
          'Gespeichert. Heute ist 19:00 schon vorbei, die erste Erinnerung '
          'kommt am Fr., 4. Dez., 19:00.',
        ),
        findsOneWidget,
      );
      expect(find.text('Nächste: Fr., 4. Dez., 19:00'), findsOneWidget);
    });

    testWidgets('refused permission: the row goes again, nothing is saved, '
        'and the blocked notice shows (SR-Q12, C2)', (tester) async {
      final (server, push) = await pump(
        tester,
        before: (push) => push.allowed = false,
      );
      await compose(tester, slot(6, before, 19));
      await tap(tester, 'reminder-save');
      expect(push.calls, ['optIn']);
      expect(server.calls, ['read']);
      expect(row(slot(6, before, 19)), findsNothing);
      expect(find.text('Noch keine Erinnerung.'), findsOneWidget);
      expect(
        find.text(
          'Mitteilungen sind für Snacklist ausgeschaltet. Schalte sie in den '
          'Einstellungen deines Handys ein.',
        ),
        findsOneWidget,
      );
    });

    testWidgets('a duplicate is refused in the sheet, before the server '
        '(SR-Q6)', (tester) async {
      final (server, push) = await pump(tester, initial: [slot(6, before, 19)]);
      await compose(tester, slot(6, before, 19));
      await tap(tester, 'reminder-save');
      expect(key('reminder-sheet'), findsOneWidget, reason: 'stays open');
      expect(find.text('Diese Erinnerung hast du schon.'), findsOneWidget);
      expect(push.calls, isNot(contains('optIn')));
      expect(server.calls.where((c) => c.startsWith('add')), isEmpty);
      await setTime(tester, 20, 0);
      expect(find.text('Diese Erinnerung hast du schon.'), findsNothing);
      await tap(tester, 'reminder-save');
      expect(server.rows, hasLength(2), reason: 'same day, another time');
    });

    testWidgets("one another device made meanwhile: the server's refusal "
        'takes the row back, with the notice', (tester) async {
      final (server, _) = await pump(tester);
      server.refuse = ReminderRefusal.duplicate;
      await compose(tester, slot(3, onDay, 8));
      await tap(tester, 'reminder-save');
      expect(row(slot(3, onDay, 8)), findsNothing);
      expect(find.text('Diese Erinnerung hast du schon.'), findsOneWidget);
    });

    testWidgets('at 14 the add button is off and the cap is said (SR-Q9)', (
      tester,
    ) async {
      await pump(
        tester,
        initial: [
          for (var day = 1; day <= 7; day++) ...[
            slot(day, before, 19),
            slot(day, onDay, 8),
          ],
        ],
      );
      expect(rowsShown(tester), hasLength(14));
      expect(
        tester.widget<MarketButton>(key('reminder-add')).onPressed,
        isNull,
      );
      expect(
        find.text(
          'Das sind 14 Erinnerungen, mehr geht nicht. Lösch eine, um eine '
          'neue anzulegen.',
        ),
        findsOneWidget,
      );
    });

    testWidgets("the server's cap takes a 14th made meanwhile back", (
      tester,
    ) async {
      final (server, _) = await pump(tester, initial: [slot(1, before, 19)]);
      server.refuse = ReminderRefusal.limit;
      await compose(tester, slot(2, before, 19));
      await tap(tester, 'reminder-save');
      expect(row(slot(2, before, 19)), findsNothing);
      expect(
        find.text(
          'Das sind 14 Erinnerungen, mehr geht nicht. Lösch eine, um eine '
          'neue anzulegen.',
        ),
        findsOneWidget,
      );
    });

    testWidgets('a row opens its sheet; a new time is saved to it', (
      tester,
    ) async {
      final (server, _) = await pump(tester, initial: [slot(6, before, 19)]);
      await tester.tap(row(slot(6, before, 19)));
      await tester.pumpAndSettle();
      expect(find.text('Erinnerung bearbeiten'), findsOneWidget);
      expect(
        find
            .descendant(
              of: key('reminder-day-6'),
              matching: find.byIcon(Icons.check_rounded),
            )
            .evaluate()
            .isNotEmpty,
        isTrue,
      );
      await setTime(tester, 18, 30);
      await tap(tester, 'reminder-save');
      expect(server.calls.last, 'update r0 6 dayBefore 1110 Europe/Berlin de');
      expect(find.text('Am Tag davor, 18:30'), findsOneWidget);
    });

    testWidgets('an edit the server refuses goes back to what it was', (
      tester,
    ) async {
      final (server, _) = await pump(tester, initial: [slot(6, before, 19)]);
      server.failing = true;
      await tester.tap(row(slot(6, before, 19)));
      await tester.pumpAndSettle();
      await tap(tester, 'reminder-on-the-day');
      await tap(tester, 'reminder-save');
      expect(find.text('Am Tag davor, 19:00'), findsOneWidget);
      expect(find.text('Am Einkaufstag, 19:00'), findsNothing);
      expect(
        find.text('Die Änderung konnte nicht gespeichert werden.'),
        findsOneWidget,
      );
    });

    testWidgets('deleting the last one turns the feature off: no rows, and '
        'the device forgets push with the alert off (SR-Q4)', (tester) async {
      final (server, push) = await pump(tester, initial: [slot(6, before, 19)]);
      await tester.tap(row(slot(6, before, 19)));
      await tester.pumpAndSettle();
      await tap(tester, 'reminder-delete');
      expect(server.rows, isEmpty);
      expect(push.calls, contains('forget'));
      expect(find.text('Noch keine Erinnerung.'), findsOneWidget);
    });

    testWidgets('a delete the server refuses brings the row back', (
      tester,
    ) async {
      final (server, push) = await pump(tester, initial: [slot(6, before, 19)]);
      server.failing = true;
      await tester.tap(row(slot(6, before, 19)));
      await tester.pumpAndSettle();
      await tap(tester, 'reminder-delete');
      expect(row(slot(6, before, 19)), findsOneWidget);
      expect(push.calls, isNot(contains('forget')));
      expect(
        find.text('Die Änderung konnte nicht gespeichert werden.'),
        findsOneWidget,
      );
    });

    testWidgets('a delete that failed, then the other one: the row that '
        'came back keeps the device on push', (tester) async {
      final (server, push) = await pump(
        tester,
        initial: [slot(6, before, 19), slot(2, before, 18)],
      );
      server.failNext = 1;
      await tester.tap(row(slot(6, before, 19)));
      await tester.pumpAndSettle();
      await tap(tester, 'reminder-delete');
      expect(row(slot(6, before, 19)), findsOneWidget, reason: 'back');
      await tester.tap(row(slot(2, before, 18)));
      await tester.pumpAndSettle();
      await tap(tester, 'reminder-delete');
      expect(server.rows.single.slot, slot(6, before, 19));
      expect(push.calls, isNot(contains('forget')));
    });

    testWidgets('a reminder that went out today, moved to another day that '
        'fires later today, still comes today', (tester) async {
      final (server, _) = await pump(
        tester,
        initial: [slot(4, onDay, 8)],
        sentOn: DateTime(2026, 11, 26),
      );
      expect(find.text('Nächste: Do., 3. Dez., 08:00'), findsOneWidget);
      await tester.tap(row(slot(4, onDay, 8)));
      await tester.pumpAndSettle();
      await setTime(tester, 18, 0);
      expect(
        find.text('Nächste: Do., 3. Dez., 18:00'),
        findsOneWidget,
        reason: 'the same days: today already went out',
      );
      await tap(tester, 'reminder-day-5');
      await tap(tester, 'reminder-day-before');
      expect(find.text('Nächste: Do., 26. Nov., 18:00'), findsOneWidget);
      await tap(tester, 'reminder-save');
      expect(server.rows.single.sentOn, isNull);
      expect(find.text('Nächste: Do., 26. Nov., 18:00'), findsOneWidget);
      expect(find.byType(SnackBar), findsNothing);
    });

    testWidgets('a save that reached the server after its time says today '
        'is skipped, whatever the time of the tap', (tester) async {
      final clock = TestClock(DateTime(2026, 11, 27, 18, 58));
      final (server, _) = await pump(tester, clock: clock);
      await compose(tester, slot(6, before, 19));
      expect(find.text('Nächste: Fr., 27. Nov., 19:00'), findsOneWidget);
      server.hold = Completer();
      await tap(tester, 'reminder-save');
      clock.now = DateTime(2026, 11, 27, 19, 0, 30);
      server.hold!.complete();
      await tester.pumpAndSettle();
      expect(server.rows.single.sentOn, DateTime(2026, 11, 27));
      expect(
        find.text(
          'Gespeichert. Heute ist 19:00 schon vorbei, die erste Erinnerung '
          'kommt am Fr., 4. Dez., 19:00.',
        ),
        findsOneWidget,
      );
    });

    testWidgets('the sheet checks for a duplicate on Save, against the list '
        'as it is then', (tester) async {
      final (server, _) = await pump(tester);
      server.hold = Completer();
      await compose(tester, slot(3, onDay, 8));
      await tap(tester, 'reminder-save');
      expect(row(slot(3, onDay, 8)), findsOneWidget, reason: 'pending');
      await compose(tester, slot(3, onDay, 8));
      await tap(tester, 'reminder-save');
      expect(find.text('Diese Erinnerung hast du schon.'), findsOneWidget);
      server.failNext = 1;
      server.hold!.complete();
      await tester.pumpAndSettle();
      expect(row(slot(3, onDay, 8)), findsNothing, reason: 'failed, gone');
      // The failure's notice covers the sheet's buttons until it goes.
      await tester.pump(const Duration(seconds: 5));
      await tester.pumpAndSettle();
      await tap(tester, 'reminder-save');
      expect(key('reminder-sheet'), findsNothing);
      expect(server.rows.single.slot, slot(3, onDay, 8));
    });

    testWidgets('a first read that fails is tried again', (tester) async {
      final (server, _) = await pump(
        tester,
        seed: (server) => server.readFails = 1,
      );
      expect(key('shopping-reminders'), findsNothing);
      await tester.pump(const Duration(seconds: 10));
      await tester.pumpAndSettle();
      expect(find.text('Noch keine Erinnerung.'), findsOneWidget);
      expect(server.calls, ['read']);
    });

    /// The row a wheel column has in its band: the one drawn nearest its
    /// middle (the wheel draws rows above and below smaller).
    RenderParagraph picked(WidgetTester tester, String column) {
      final middle = tester.getCenter(key(column)).dy;
      final rows = tester
          .renderObjectList<RenderParagraph>(
            find.descendant(of: key(column), matching: find.byType(RichText)),
          )
          .toList();
      double off(RenderParagraph row) =>
          (row.localToGlobal(row.size.center(Offset.zero)).dy - middle).abs();
      rows.sort((a, b) => off(a).compareTo(off(b)));
      return rows.first;
    }

    String pickedText(WidgetTester tester, String column) =>
        picked(tester, column).text.toPlainText();

    String readout(WidgetTester tester) =>
        tester.widget<Text>(key('reminder-time')).data!;

    Future<void> openOnSaturday(WidgetTester tester) async {
      await tap(tester, 'reminder-add');
      await tap(tester, 'reminder-day-6');
    }

    final iOS = TargetPlatformVariant.only(TargetPlatform.iOS);

    testWidgets(
      'iOS: dragging the wheel sets the time and Next; the sheet '
      'stays put',
      variant: iOS,
      (tester) async {
        await pump(tester);
        await openOnSaturday(tester);
        expect(readout(tester), '19:00');
        expect(pickedText(tester, 'reminder-wheel-hour'), '19');
        expect(pickedText(tester, 'reminder-wheel-minute'), '00');
        final list = find
            .descendant(
              of: key('reminder-sheet'),
              matching: find.byType(Scrollable),
            )
            .first;
        final scrolled = tester.state<ScrollableState>(list).position.pixels;
        await tester.drag(key('reminder-wheel-hour'), const Offset(0, -40));
        await tester.pumpAndSettle();
        expect(readout(tester), '20:00');
        expect(find.text('Nächste: Fr., 27. Nov., 20:00'), findsOneWidget);
        await tester.drag(key('reminder-wheel-minute'), const Offset(0, -80));
        await tester.pumpAndSettle();
        expect(readout(tester), '20:10');
        expect(find.text('Nächste: Fr., 27. Nov., 20:10'), findsOneWidget);
        expect(
          tester.state<ScrollableState>(list).position.pixels,
          scrolled,
          reason: 'the wheel took the drag, not the sheet',
        );
      },
    );

    testWidgets(
      'iOS: each column is one adjustable node, named; increase '
      'and decrease set the time',
      variant: iOS,
      (tester) async {
        final semantics = tester.ensureSemantics();
        await pump(tester);
        await openOnSaturday(tester);
        final hour = find.semantics.byLabel(RegExp(r'^Stunde$'));
        final minute = find.semantics.byLabel(RegExp(r'^Minute$'));
        expect(
          hour,
          isSemantics(
            label: 'Stunde',
            value: '19',
            increasedValue: '20',
            decreasedValue: '18',
            hasIncreaseAction: true,
            hasDecreaseAction: true,
          ),
        );
        expect(
          minute,
          isSemantics(
            label: 'Minute',
            value: '00',
            increasedValue: '05',
            decreasedValue: '55',
            hasIncreaseAction: true,
            hasDecreaseAction: true,
          ),
        );
        tester.semantics.performAction(hour, SemanticsAction.increase);
        await tester.pumpAndSettle();
        expect(readout(tester), '20:00');
        expect(pickedText(tester, 'reminder-wheel-hour'), '20');
        expect(find.text('Nächste: Fr., 27. Nov., 20:00'), findsOneWidget);
        tester.semantics.performAction(minute, SemanticsAction.decrease);
        await tester.pumpAndSettle();
        expect(readout(tester), '20:55', reason: 'round, within the hour');
        expect(pickedText(tester, 'reminder-wheel-minute'), '55');
        expect(
          tester.getSemantics(key('reminder-time-button')),
          isSemantics(
            label: 'Uhrzeit',
            value: '20:55',
            isButton: true,
            hasTapAction: true,
          ),
        );
        semantics.dispose();
      },
    );

    testWidgets(
      'iOS: the readout opens typed entry, keyboard only; the '
      'time snaps to five minutes and the wheel follows',
      variant: iOS,
      (tester) async {
        await pump(tester);
        await openOnSaturday(tester);
        await tap(tester, 'reminder-time-button');
        final dialog = find.byType(TimePickerDialog);
        expect(dialog, findsOneWidget);
        expect(
          find.descendant(of: dialog, matching: find.byType(TextField)),
          findsNWidgets(2),
        );
        for (final toggle in [Icons.access_time, Icons.keyboard_outlined]) {
          expect(
            find.descendant(of: dialog, matching: find.byIcon(toggle)),
            findsNothing,
            reason: 'no dial to switch to',
          );
        }
        await tester.tap(
          find.descendant(of: dialog, matching: find.text('Abbrechen')),
        );
        await tester.pumpAndSettle();
        await setTime(tester, 7, 42);
        expect(readout(tester), '07:40');
        expect(pickedText(tester, 'reminder-wheel-hour'), '07');
        expect(pickedText(tester, 'reminder-wheel-minute'), '40');
        expect(find.text('Nächste: Fr., 27. Nov., 07:40'), findsOneWidget);
      },
    );

    testWidgets('Android: the readout opens the dial with its keyboard '
        'toggle; typed minutes snap to five', (tester) async {
      await pump(tester);
      await openOnSaturday(tester);
      expect(key('reminder-wheel'), findsNothing);
      await tap(tester, 'reminder-time-button');
      final dialog = find.byType(TimePickerDialog);
      expect(
        find.descendant(
          of: dialog,
          matching: find.byIcon(Icons.keyboard_outlined),
        ),
        findsOneWidget,
      );
      expect(
        find.descendant(of: dialog, matching: find.byType(TextField)),
        findsNothing,
        reason: 'the dial first',
      );
      await tester.tap(
        find.descendant(of: dialog, matching: find.text('Abbrechen')),
      );
      await tester.pumpAndSettle();
      await setTime(tester, 18, 32);
      expect(readout(tester), '18:30');
      expect(find.text('Nächste: Fr., 27. Nov., 18:30'), findsOneWidget);
      await setTime(tester, 18, 58);
      expect(readout(tester), '18:55', reason: 'never the next hour');
    });

    test('typed minutes snap to the nearest five within the hour', () {
      for (final (minute, snapped) in [
        (0, 0),
        (2, 0),
        (3, 5),
        (7, 5),
        (8, 10),
        (32, 30),
        (33, 35),
        (55, 55),
        (57, 55),
        (59, 55),
      ]) {
        expect(
          snapToFive(TimeOfDay(hour: 18, minute: minute)),
          18 * 60 + snapped,
          reason: '18:$minute',
        );
      }
      expect(snapToFive(const TimeOfDay(hour: 23, minute: 59)), 23 * 60 + 55);
    });

    testWidgets('iOS: five-minute steps only, German 24 hours', variant: iOS, (
      tester,
    ) async {
      await pump(tester);
      await openOnSaturday(tester);
      final minutes =
          tester
                  .widget<CupertinoPicker>(key('reminder-wheel-minute'))
                  .childDelegate
              as ListWheelChildLoopingListDelegate;
      expect(
        [
          for (final row in minutes.children)
            ((row as Center).child! as Text).data,
        ],
        [for (var m = 0; m < 60; m += 5) m.toString().padLeft(2, '0')],
      );
      expect(pickedText(tester, 'reminder-wheel-hour'), '19');
      expect(key('reminder-wheel-period'), findsNothing);
    });

    testWidgets('English: the device clock decides 12 or 24 hours (SR-Q10)', (
      tester,
    ) async {
      await pump(
        tester,
        locale: const Locale('en'),
        initial: [slot(6, before, 19)],
      );
      expect(find.text('The day before, 7:00 PM'), findsOneWidget);
      expect(find.text('Next: Fri, Nov 27, 7:00 PM'), findsOneWidget);
      await tap(tester, 'reminder-add');
      expect(readout(tester), '7:00 PM');
    });

    testWidgets(
      'iOS, English on a 12-hour device: 7 and PM; AM moves the '
      'time 12 hours back',
      variant: iOS,
      (tester) async {
        final semantics = tester.ensureSemantics();
        await pump(tester, locale: const Locale('en'));
        await openOnSaturday(tester);
        expect(readout(tester), '7:00 PM');
        expect(pickedText(tester, 'reminder-wheel-hour'), '7');
        expect(pickedText(tester, 'reminder-wheel-period'), 'PM');
        expect(
          find.semantics.byLabel(RegExp(r'^Hour$')),
          isSemantics(value: '7 PM', increasedValue: '8 PM'),
        );
        await tester.drag(key('reminder-wheel-period'), const Offset(0, 40));
        await tester.pumpAndSettle();
        expect(readout(tester), '7:00 AM');
        expect(pickedText(tester, 'reminder-wheel-hour'), '7');
        expect(find.text('Next: Fri, Nov 27, 7:00 AM'), findsOneWidget);
        for (var i = 0; i < 5; i++) {
          tester.semantics.performAction(
            find.semantics.byLabel(RegExp(r'^Hour$')),
            SemanticsAction.increase,
          );
          await tester.pumpAndSettle();
        }
        expect(readout(tester), '12:00 PM');
        expect(pickedText(tester, 'reminder-wheel-hour'), '12');
        expect(
          pickedText(tester, 'reminder-wheel-period'),
          'PM',
          reason: 'past noon, the period follows',
        );
        semantics.dispose();
      },
    );

    testWidgets('iOS, English on a 24-hour device; German always 24 hours', (
      tester,
    ) async {
      await pump(
        tester,
        locale: const Locale('en'),
        always24: true,
        initial: [slot(6, onDay, 9, 5)],
      );
      expect(find.text('On the day, 09:05'), findsOneWidget);
      await openOnSaturday(tester);
      expect(readout(tester), '19:00');
      expect(pickedText(tester, 'reminder-wheel-hour'), '19');
      expect(key('reminder-wheel-period'), findsNothing);
    }, variant: iOS);

    testWidgets(
      'iOS at 200 %: rows twice as tall, the time at full size, '
      'Save on screen',
      variant: iOS,
      (tester) async {
        tester.platformDispatcher.textScaleFactorTestValue = 2;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
        tester.view.physicalSize = const Size(390, 844);
        await pump(tester);
        tester.view.physicalSize = const Size(390, 844);
        await tester.pumpAndSettle();
        await openOnSaturday(tester);
        expect(
          tester.widget<CupertinoPicker>(key('reminder-wheel-hour')).itemExtent,
          80,
        );
        final hour = picked(tester, 'reminder-wheel-hour');
        expect(hour.text.toPlainText(), '19');
        expect(hour.textScaler.scale(10), 20);
        final drawn = MatrixUtils.transformRect(
          hour.getTransformTo(null),
          Offset.zero & hour.size,
        );
        expect(drawn.height / hour.size.height, closeTo(1, 0.01));
        expect(drawn.height, lessThanOrEqualTo(80));
        await tester.ensureVisible(key('reminder-save'));
        await tester.pumpAndSettle();
        final save = tester.getRect(key('reminder-save'));
        expect(save.bottom, lessThanOrEqualTo(844));
        expect(save.top, greaterThanOrEqualTo(0));
        await tester.tap(key('reminder-save'));
        await tester.pumpAndSettle();
        expect(
          key('reminder-sheet'),
          findsNothing,
          reason: 'Save took the tap',
        );
      },
    );
  });

  group('copy (Legal M1)', () {
    Map<String, Object?> arb(String language) =>
        jsonDecode(File('l10n/app_$language.arb').readAsStringSync())
            as Map<String, Object?>;

    test('no SR1 string says Vorabend or evening before', () {
      for (final language in ['de', 'en']) {
        for (final MapEntry(:key, :value) in arb(language).entries) {
          if (key.startsWith('reminder') && value is String) {
            expect(
              value,
              isNot(matches(RegExp('Vorabend|evening', caseSensitive: false))),
              reason: key,
            );
          }
        }
      }
    });
  });
}
