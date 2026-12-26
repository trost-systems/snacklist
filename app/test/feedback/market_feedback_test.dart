import 'dart:async';
import 'dart:io';
import 'dart:ui' show Tristate;

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/language.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/design/look.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_selection.dart';
import 'package:family_groceries/feedback/feedback_cubit.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:sensors_plus/sensors_plus.dart';

import '../design/market_fixture.dart';
import '../list/list_preview.dart';
import '../more/more_harness.dart';
import 'fakes.dart';
import 'fb2_harness.dart'
    show android, key, markUpAndFinish, shake, tapKey, until;
import 'fb4_harness.dart';

Future<void> _reach(
  WidgetTester tester,
  String id, {
  String parent = 'feedback-hub',
}) async {
  final target = key(id);
  if (target.evaluate().isEmpty) {
    await tester.scrollUntilVisible(
      target,
      220,
      scrollable: find
          .descendant(of: key(parent), matching: find.byType(Scrollable))
          .first,
    );
  }
  await Scrollable.ensureVisible(tester.element(target), alignment: .5);
  await tester.pumpAndSettle();
  expect(target.hitTestable(), findsOneWidget, reason: id);
}

Future<void> _tap(WidgetTester tester, String id) async {
  await _reach(tester, id);
  await tester.tap(key(id));
  await tester.pumpAndSettle();
  expect(tester.takeException(), isNull);
}

class const _Case(
  final MarketPalette palette,
  final Brightness mode, {
  final bool german = false,
  final double scale = 1,
  final Size size = const Size(358, 780),
}) {
  String get id =>
      'support-${palette.name}-${mode.name}-'
      '${german ? 'de' : 'en'}-${size.width.round()}-$scale';

  void themed(WidgetTester tester, String name) {
    expect(
      activeMarketColors(tester.element(key(name))),
      palette.of(mode),
      reason: name,
    );
  }

  Future<More> open(
    WidgetTester tester, {
    FakeFeedbackRepository? server,
    Stream<Session> sessions = const Stream.empty(),
    Stream<AccelerometerEvent> samples = const Stream.empty(),
    bool hub = true,
    bool report = true,
  }) async {
    appLook = Look.soft;
    addTearDown(() => appLook = Look.hex);
    final preference = MarketPreference(PaletteCache(name: palette.name));
    addTearDown(preference.close);
    tester.platformDispatcher.textScaleFactorTestValue = scale;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    final home = Household(
      id: 'home',
      name: german ? 'Einkauf' : 'Groceries',
      listId: 'main',
      isDefault: true,
    );
    final more = await pumpMore(
      tester,
      app: true,
      size: size,
      pixelRatio: size.width >= 800 ? 1 : 3,
      padding: size.height >= 700 && size.width < 800
          ? const EdgeInsets.only(top: 47, bottom: 34)
          : EdgeInsets.zero,
      location: hub ? feedbackPath : morePath,
      shakeSamples: samples,
      sessions: sessions,
      showDebugBanner: false,
      initial: InHousehold('peter', home, [home]),
      preference: preference,
      feedback: server ?? fb4Server(english: !german),
      flags: {
        ...marketFlags,
        if (hub) ...fb4,
        feedbackFb2Flag,
        if (report) reportContentEntryFlag,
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
    return more;
  }
}

const _small = _Case(
  MarketPalette.berry,
  Brightness.dark,
  size: Size(320, 568),
  german: true,
  scale: 2,
);

const _readingChecks = [
  _Case(MarketPalette.pickle, Brightness.light, german: true),
  _Case(MarketPalette.pickle, Brightness.light, german: true, scale: 1.5),
  _Case(MarketPalette.pickle, Brightness.light, german: true, scale: 2),
  _Case(MarketPalette.berry, Brightness.dark),
  _Case(MarketPalette.berry, Brightness.dark, scale: 1.5),
  _Case(MarketPalette.berry, Brightness.dark, scale: 2),
];

void main() {
  setUpAll(loadListFonts);
  setUpAll(fakeSupabase);
  Future<More> startShake(
    WidgetTester tester, {
    Stream<Session> sessions = const Stream.empty(),
    _Case example = _small,
  }) async {
    final samples = StreamController<AccelerometerEvent>.broadcast();
    addTearDown(samples.close);
    final more = await example.open(
      tester,
      sessions: sessions,
      samples: samples.stream,
    );
    await shake(tester, samples);
    await until(tester, () => key('shake-sheet').evaluate().isNotEmpty);
    return more;
  }

  for (final example in const [
    _Case(MarketPalette.pickle, Brightness.light),
    ..._readingChecks,
    _small,
  ]) {
    testWidgets('Attachment consent survives review · ${example.id}', (
      tester,
    ) async {
      final more = await startShake(tester, example: example);
      final id = example.id;
      example.themed(tester, 'shake-sheet');
      expect(key('shake-close').hitTestable(), findsOneWidget);
      await shoot('$id-shake');
      await tapKey(tester, 'shake-with-screenshot');
      await markUpAndFinish(tester);
      await until(
        tester,
        () => key('feedback-screenshot-preview').evaluate().isNotEmpty,
      );
      final cubit = tester.element(key('feedback-sheet')).read<FeedbackCubit>();
      final original = cubit.state.screenshot;
      expect(original, isNotNull);
      final toggle = key('feedback-send-screenshot');
      final note = find.text(
        AppLocalizations.of(tester.element(toggle)).feedbackScreenshotNoteList,
      );
      expect(note, findsOneWidget);
      Future<void> capture(String state) async {
        if (Platform.environment['SCREENSHOT_DIR'] == null) {
          return;
        }
        await Scrollable.ensureVisible(tester.element(toggle), alignment: 0);
        await tester.pumpAndSettle();
        expect(toggle.hitTestable(), findsOneWidget);
        expect(note.hitTestable(), findsOneWidget);
        await shoot('$id-$state');
      }

      expect(cubit.state.sendScreenshot, isTrue);
      await capture('included');
      await Scrollable.ensureVisible(tester.element(toggle), alignment: .4);
      await tester.pumpAndSettle();
      await tester.tap(toggle);
      await tester.pumpAndSettle();
      expect(cubit.state.sendScreenshot, isFalse);
      final excluded = find.text(
        example.german
            ? 'Das Bild wird nicht gesendet.'
            : 'This screenshot won’t be sent.',
      );
      expect(excluded, findsOneWidget);
      await Scrollable.ensureVisible(tester.element(note), alignment: .5);
      await tester.pumpAndSettle();
      await tester.tap(note);
      await tester.pumpAndSettle();
      expect(cubit.state.sendScreenshot, isFalse);
      final review = key('feedback-screenshot-review');
      await Scrollable.ensureVisible(tester.element(review), alignment: .5);
      await tester.pumpAndSettle();
      expect(review.hitTestable(), findsOneWidget);
      if (example.size.height > 700) {
        expect(excluded.hitTestable(), findsOneWidget);
      }
      await capture('attached');
      await Scrollable.ensureVisible(tester.element(review), alignment: .5);
      await tester.pumpAndSettle();
      await tester.tap(key('feedback-screenshot-preview'));
      await until(tester, () => key('annotator-canvas').evaluate().isNotEmpty);
      await tapKey(tester, 'annotator-close');
      expect(cubit.state.screenshot, same(original));
      await tester.ensureVisible(key('feedback-screenshot-review'));
      await tester.pumpAndSettle();
      await tester.tap(key('feedback-screenshot-review'));
      await until(tester, () => key('annotator-canvas').evaluate().isNotEmpty);
      await tapKey(tester, 'annotator-tool-cover');
      await markUpAndFinish(tester);
      expect(cubit.state.screenshot, isNotNull);
      expect(cubit.state.screenshot, isNot(equals(original)));
      expect(cubit.state.sendScreenshot, isFalse);
      await tester.enterText(key('feedback-message'), 'A keyboard question');
      await tester.pumpAndSettle();
      await _reach(tester, 'feedback-send');
      await tester.tap(key('feedback-send'));
      await tester.pumpAndSettle();
      expect(more.feedback.calls.single.screenshot, isNull);
      expect(tester.takeException(), isNull);
    }, variant: android);
  }

  for (final step in ['shake-sheet', 'annotator-canvas', 'feedback-sheet']) {
    testWidgets('Switching accounts dismisses a private $step', (tester) async {
      final sessions = StreamController<Session>.broadcast();
      addTearDown(sessions.close);
      final more = await startShake(tester, sessions: sessions.stream);
      if (step != 'shake-sheet') {
        await tapKey(tester, 'shake-with-screenshot');
        if (step == 'feedback-sheet') {
          await markUpAndFinish(tester);
          await until(
            tester,
            () => key('feedback-sheet').evaluate().isNotEmpty,
          );
          await tester.ensureVisible(key('feedback-screenshot-review'));
          await tester.pumpAndSettle();
          await tester.tap(key('feedback-screenshot-review'));
          await until(
            tester,
            () => key('annotator-canvas').evaluate().isNotEmpty,
          );
        }
      }
      sessions.add(const SessionLoading());
      await tester.pump();
      expect(
        key(step == 'shake-sheet' ? step : 'annotator-canvas'),
        findsOneWidget,
      );
      const h = Household(id: 'home', name: 'Einkauf');
      sessions.add(const InHousehold('someone-else', h, [h]));
      await tester.pumpAndSettle();
      expect(key('shake-sheet'), findsNothing);
      expect(key('annotator-canvas'), findsNothing);
      expect(key('feedback-sheet'), findsNothing);
      expect(more.feedback.calls, isEmpty);
      expect(tester.takeException(), isNull);
    }, variant: android);
  }

  testWidgets('Leaving More discards an unfinished capture', (tester) async {
    final more = await _small.open(tester);
    final pending = more.capture.grabBeforeMore();
    more.capture.visit(Uri.parse(listPath));
    var done = false;
    unawaited(pending.then((_) => done = true));
    await until(tester, () => done);
    expect(more.capture.beforeMore, isNull);
  });

  for (final example in const [
    _Case(MarketPalette.pickle, Brightness.light),
    ..._readingChecks,
    _Case(MarketPalette.lemon, Brightness.light, german: true, scale: 2),
    _Case(
      MarketPalette.tomato,
      Brightness.dark,
      size: Size(320, 568),
      scale: 2,
    ),
    _small,
    _Case(MarketPalette.pickle, Brightness.dark, german: true),
    _Case(MarketPalette.lemon, Brightness.dark, size: Size(1120, 800)),
    _Case(
      MarketPalette.tomato,
      Brightness.light,
      size: Size(1120, 800),
      german: true,
      scale: 2,
    ),
  ]) {
    final id = example.id;
    testWidgets('$id inbox, status, reply and back', (tester) async {
      final more = await example.open(tester);
      example.themed(tester, 'feedback-hub');
      expect(
        find.descendant(
          of: key('feedback-write'),
          matching: find.text(
            example.german ? 'Support schreiben' : 'Contact support',
          ),
        ),
        findsOneWidget,
      );
      await shoot('$id-hub');
      await _tap(tester, 'feedback-note-n-fixed');
      example.themed(tester, 'feedback-thread-n-fixed');
      expect(more.feedback.seen, [fixedNote.id]);
      await shoot('$id-thread');
      await _reach(
        tester,
        'feedback-note-reply',
        parent: 'feedback-thread-n-fixed',
      );
      final reply = key('feedback-note-reply');
      final sender = find.descendant(
        of: reply,
        matching: find.text('Snacklist Support'),
      );
      final words = more.feedback.serverNotes.first.reply!;
      expect(
        tester.getTopLeft(sender).dy,
        lessThan(tester.getTopLeft(find.text(words)).dy),
      );
      await shoot('$id-support');
      await _reach(
        tester,
        'feedback-whats-new',
        parent: 'feedback-thread-n-fixed',
      );
      expect(tester.takeException(), isNull);
      final back = find.byType(BackButton);
      expect(back.hitTestable(), findsOneWidget);
      await tester.tap(back);
      await tester.pumpAndSettle();
      expect(key('feedback-hub'), findsOneWidget);
      expect(more.feedback.seen, [fixedNote.id]);
    });

    testWidgets('$id choose an idea, retry the same draft', (tester) async {
      final more = await example.open(tester);
      await _tap(tester, 'feedback-write');
      example.themed(tester, 'feedback-message');
      await shoot('$id-form');
      final size = example.size;
      final ratio = tester.view.devicePixelRatio;
      final keyboard = size.height > 700 ? 280.0 : 212.0;
      if (size.width < 800) {
        tester.view.viewInsets = FakeViewPadding(bottom: keyboard * ratio);
        await tester.pumpAndSettle();
      }
      final message = key('feedback-message');
      expect(message.hitTestable(), findsOneWidget);
      await shoot('$id-compose');
      final text = example.german
          ? 'Ein zweiter Laden wäre schön.'
          : 'A second shop would help.';
      await tester.enterText(message, text);
      await tester.pumpAndSettle();
      await _tap(tester, 'feedback-category-idea');
      final contact = key('feedback-contact');
      expect(tester.widget<MarketToggleRow>(contact).value, isFalse);
      await _tap(tester, 'feedback-contact');
      expect(tester.widget<MarketToggleRow>(contact).value, isTrue);
      more.feedback.failNext = 1;
      await _reach(tester, 'feedback-send');
      expect(
        tester.widget<MarketButton>(key('feedback-send')).onPressed,
        isNotNull,
      );
      await tester.tap(key('feedback-send'));
      await tester.pumpAndSettle();
      expect(tester.widget<TextField>(message).focusNode?.hasFocus, isFalse);
      expect(key('feedback-error').hitTestable(), findsOneWidget);
      tester.view.viewInsets = FakeViewPadding.zero;
      await tester.pumpAndSettle();
      expect(key('feedback-error').hitTestable(), findsOneWidget);
      expect(key('feedback-retry').hitTestable(), findsOneWidget);
      expect(tester.widget<TextField>(message).controller!.text, text);
      await shoot('$id-error');
      await _tap(tester, 'feedback-retry');
      expect(key('feedback-sheet'), findsNothing);
      final row = more.feedback.rows.values.single;
      expect(row.message, text);
      expect(row.contactOk, isTrue);
      expect(row.category?.name, 'idea');
      expect(row.author, 'peter');
      expect(more.feedback.calls.map((c) => c.id).toSet(), {row.id});
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('The composer still links to reports when the inbox is off', (
    tester,
  ) async {
    await _small.open(tester, hub: false);
    await _reach(tester, 'more-feedback', parent: 'more-screen');
    await _tap(tester, 'more-feedback');
    _small.themed(tester, 'feedback-message');
    expect(
      find.text(
        AppLocalizations.of(tester.element(key('report-entry')))
            .reportEntryHintList,
      ),
      findsOneWidget,
    );
    await _tap(tester, 'report-entry');
    expect(key('feedback-sheet'), findsNothing);
    _small.themed(tester, 'report-form');
    expect(
      find.text(
        AppLocalizations.of(tester.element(key('report-form'))).reportIntroList,
      ),
      findsOneWidget,
    );
  });

  testWidgets('Empty inbox after a retry, then an unavailable reply', (
    tester,
  ) async {
    final server = FakeFeedbackRepository()..failReads = 30;
    final more = await _small.open(tester, server: server, report: false);
    expect(key('report-entry'), findsNothing);
    await _reach(tester, 'feedback-retry-load');
    await shoot('support-offline');
    server.failReads = 0;
    await _tap(tester, 'feedback-retry-load');
    expect(key('feedback-no-notes'), findsOneWidget);
    more.router.go(feedbackNotePath(fixedNote.id));
    await tester.pumpAndSettle();
    expect(key('feedback-note-missing'), findsOneWidget);
    expect(server.seen, isEmpty);
  });

  testWidgets('A vote has one target and rolls back in place', (tester) async {
    final server = fb4Server()..failVotes = 1;
    await _small.open(tester, server: server);
    const id = 'feedback-vote-i-aisle';
    await _reach(tester, id);
    final target = key(id);
    Tristate voted() => tester.getSemantics(target).flagsCollection.isToggled;
    expect(voted(), Tristate.isFalse);
    await shoot('support-vote');
    final waiting = server.holdVote = Completer<void>();
    await tester.tap(target);
    await tester.pump();
    expect(voted(), Tristate.isTrue);
    expect(
      find.descendant(of: target, matching: find.text('Abgestimmt')),
      findsOneWidget,
    );
    await shoot('support-voted');
    waiting.complete();
    await tester.pumpAndSettle();
    expect(voted(), Tristate.isFalse);
    expect(key('feedback-vote-failed'), findsOneWidget);
    expect(server.votes, hasLength(1));
  });
}
