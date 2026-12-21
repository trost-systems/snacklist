import 'dart:async';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/language.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/design/look.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/report/report_cubit.dart';
import 'package:family_groceries/report/report_repository.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../design/market_fixture.dart';
import '../design/recording_art.dart';
import '../feedback/fb2_harness.dart'
    show android, key, markUpAndFinish, tapKey, until;
import '../list/list_preview.dart' show loadListFonts, shoot;
import '../more/more_harness.dart';
import 'fakes.dart';
import 'report_harness.dart'
    show fillIn, location, mia, openRow, reportFb4, send;

class const _View(
  final MarketPalette? palette,
  final Size size, {
  final bool english = false,
  final double scale = 1,
  final double keyboard = 0,
}) {
  Brightness get light => english ? Brightness.dark : Brightness.light;
  String get id =>
      '${palette?.name ?? 'regular'}-${size.width.round()}-'
      '${english ? 'en' : 'de'}-${scale == 1.5 ? '1.5' : scale.toInt()}';

  void surface(WidgetTester tester, String name) {
    final context = tester.element(key(name));
    expect(Theme.of(context).brightness, light);
    expect(activeMarketColors(context), palette?.of(light), reason: name);
    expect(tester.takeException(), isNull);
  }

  Future<More> open(
    WidgetTester tester, {
    Stream<Session> sessions = const Stream.empty(),
    bool photo = false,
    void Function(({Rect milk, Rect soap}) rows)? beforeMore,
  }) async {
    appLook = Look.soft;
    addTearDown(() => appLook = Look.hex);
    final preference = MarketPreference(PaletteCache(name: palette?.name));
    addTearDown(preference.close);
    tester.platformDispatcher.textScaleFactorTestValue = scale;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    final home = Household(id: 'home', name: english ? 'Home' : 'Zuhause');
    final items = english ? ['Oat milk', 'Soap'] : ['Hafermilch', 'Seife'];
    final more = await pumpMore(
      tester,
      location: photo ? listPath : feedbackPath,
      app: true,
      sessions: sessions,
      size: size,
      pixelRatio: size == _phone ? 3 : 1,
      padding: size.height >= 700 && size.width < 800
          ? const EdgeInsets.only(top: 47, bottom: 34)
          : EdgeInsets.zero,
      showDebugBanner: false,
      language: english ? AppLanguage.en : AppLanguage.de,
      initial: InHousehold('reporter', home, [home]),
      preference: preference,
      flags: {
        ...reportFb4,
        if (palette != null) ...marketFlags,
        if (photo) feedbackFb2Flag,
      },
      deviceBrightness: light,
      report: FakeReportRepository(who: mia),
      seed: (repo) {
        repo
          ..lists = [
            HouseholdList(
              id: 'weekly',
              name: english ? 'Weekly shop' : 'Wocheneinkauf',
              position: 0,
            ),
          ]
          ..remoteAdd(items.first, listId: 'weekly')
          ..remoteAdd(items.last, listId: 'weekly');
      },
    );
    if (palette != null && Platform.environment['SCREENSHOT_DIR'] != null) {
      final context = tester.element(find.byType(Scaffold).first);
      await tester.runAsync(() async {
        await precacheImage(
          AssetImage('assets/market/${palette!.name}.png'),
          context,
        );
        await loadRecordingArt(context, items);
      });
      await tester.pumpAndSettle();
    }
    if (photo) {
      Rect row(String name) {
        final text = tester.getRect(find.text(name));
        final art = find.byWidgetPredicate(
          (w) => w is MarketProduct && w.name == name,
        );
        return art.evaluate().isEmpty
            ? text
            : text.expandToInclude(tester.getRect(art));
      }

      if (beforeMore != null) {
        beforeMore((milk: row(items.first), soap: row(items.last)));
        await shoot('report-$id-source');
      }
      await tapKey(tester, 'tab-more');
      await until(tester, () => more.capture.beforeMore != null);
      await openRow(tester);
    }
    await tapKey(tester, 'report-entry');
    surface(tester, 'report-form');
    return more;
  }
}

const _small = Size(320, 568);
const _phone = Size(358, 780);
const _largeText = _View(MarketPalette.berry, _small, scale: 2, keyboard: 260);

const _readingChecks = [
  _View(MarketPalette.pickle, _phone, keyboard: 288),
  _View(MarketPalette.pickle, _phone, scale: 1.5, keyboard: 288),
  _View(MarketPalette.pickle, _phone, scale: 2, keyboard: 288),
  _View(MarketPalette.berry, _phone, english: true, keyboard: 288),
  _View(MarketPalette.berry, _phone, english: true, scale: 1.5, keyboard: 288),
  _View(MarketPalette.berry, _phone, english: true, scale: 2, keyboard: 288),
];

/// Drag around an actual item on the list frozen just before More.
Future<void> _cover(WidgetTester tester, Size screen, Rect area) async {
  final preview = tester.getRect(key('annotator-canvas'));
  Offset point(Offset p) =>
      preview.topLeft +
      Offset(
        p.dx * preview.width / screen.width,
        p.dy * preview.height / screen.height,
      );
  final box = area.inflate(4);
  final start = point(box.topLeft);
  final end = point(box.bottomRight);
  final drag = await tester.startGesture(start);
  for (final t in const [.03, .33, .66, 1.0]) {
    await drag.moveTo(Offset.lerp(start, end, t)!);
    await tester.pump(const Duration(milliseconds: 16));
  }
  await drag.up();
  await tester.pumpAndSettle();
}

Future<void> _done(WidgetTester tester) async {
  await tester.tap(key('annotator-done'));
  await until(tester, () => key('annotator-canvas').evaluate().isEmpty);
}

/// Check the actual attachment pixels, including the product artwork.
Future<void> _checkMasks(
  WidgetTester tester,
  Uint8List png,
  _View view,
  ({Rect milk, Rect soap}) rows, {
  required bool both,
}) async {
  await tester.runAsync(() async {
    final codec = await ui.instantiateImageCodec(png);
    final image = (await codec.getNextFrame()).image;
    try {
      final bytes = (await image.toByteData())!;
      final ink = SnacklistColors.of(view.light).ink;
      bool covered(Rect row) {
        final xScale = image.width / view.size.width;
        final yScale = image.height / view.size.height;
        for (var y = (row.top * yScale).ceil(); y < row.bottom * yScale; y++) {
          for (
            var x = (row.left * xScale).ceil();
            x < row.right * xScale;
            x++
          ) {
            final i = (y * image.width + x) * 4;
            if (Color.fromARGB(
                  bytes.getUint8(i + 3),
                  bytes.getUint8(i),
                  bytes.getUint8(i + 1),
                  bytes.getUint8(i + 2),
                ) !=
                ink) {
              return false;
            }
          }
        }
        return true;
      }

      expect(covered(rows.soap), isTrue);
      expect(covered(rows.milk), both);
    } finally {
      image.dispose();
      codec.dispose();
    }
  });
}

void main() {
  setUpAll(fakeSupabase);
  setUpAll(loadListFonts);
  for (final picker in [false, true]) {
    testWidgets(
      'Switching accounts closes the report and its private picker · $picker',
      (tester) async {
        final sessions = StreamController<Session>.broadcast();
        addTearDown(sessions.close);
        final more = await _largeText.open(tester, sessions: sessions.stream);
        await tapKey(tester, 'report-category-other');
        if (picker) {
          await tapKey(tester, 'report-where-choose');
          _largeText.surface(tester, 'report-picker');
        }
        sessions.add(const SessionLoading());
        await tester.pumpAndSettle();
        expect(key(picker ? 'report-picker' : 'report-form'), findsOneWidget);
        const h = Household(id: 'home', name: 'Zuhause');
        sessions.add(const InHousehold('someone-else', h, [h]));
        await tester.pumpAndSettle();
        expect(key('report-picker'), findsNothing);
        expect(key('report-form'), findsNothing);
        expect(more.report.sent, isEmpty);
        expect(tester.takeException(), isNull);
      },
    );
  }

  for (final view in const [
    _View(null, _phone, keyboard: 288),
    _View(null, _small, scale: 2, keyboard: 260),
    _View(null, _small, english: true, scale: 2, keyboard: 260),
    _largeText,
    _View(MarketPalette.pickle, _small, english: true, scale: 2, keyboard: 260),
    _View(MarketPalette.lemon, _phone, scale: 2, keyboard: 288),
    ..._readingChecks,
    _View(MarketPalette.tomato, Size(1120, 800)),
    _View(MarketPalette.berry, Size(568, 320), keyboard: 160, scale: 2),
  ]) {
    final name = 'report-${view.id}';
    testWidgets('Validation, keyboard search, retry and receipt · ${view.id}', (
      tester,
    ) async {
      final more = await view.open(tester);
      await shoot('$name-form');
      await send(tester);
      expect(key('report-error-category').hitTestable(), findsOneWidget);
      await shoot('$name-errors');
      await tapKey(tester, 'report-category-other');
      await tapKey(tester, 'report-where-choose');
      view.surface(tester, 'report-picker');
      await shoot('$name-choose');
      await tester.tap(key('report-picker-search'));
      await tester.pump();
      tester.view.viewInsets = FakeViewPadding(
        bottom: view.keyboard * tester.view.devicePixelRatio,
      );
      await tester.pumpAndSettle();
      // Retain the original input connection as the keyboard moves the
      // controls. Re-focusing with enterText would hide a dropped query.
      expect(tester.testTextInput.isVisible, isTrue);
      tester.testTextInput.enterText(view.english ? 'oat' : 'hafer');
      await tester.pumpAndSettle();
      expect(key('report-pick-item-remote-1'), findsNothing);
      final result = key('report-pick-item-remote-0');
      await shoot('$name-search');
      expect(result.hitTestable(), findsOneWidget);
      if (view == _largeText) {
        await tester.tap(key('report-clear-search'));
        await tester.pumpAndSettle();
        expect(key('report-picker'), findsOneWidget);
        expect(
          tester
              .widget<TextField>(key('report-picker-search'))
              .controller!
              .text,
          isEmpty,
        );
        await tester.enterText(key('report-picker-search'), 'hafer');
        await tester.pumpAndSettle();
      }
      await tester.tap(result);
      tester.view.resetViewInsets();
      await tester.pumpAndSettle();
      expect(key('report-picked'), findsOneWidget);
      await tester.enterText(
        key('report-reason'),
        view.english
            ? 'This photo shows me without my permission.'
            : 'Das Foto zeigt mich ohne meine Erlaubnis.',
      );
      await tester.pumpAndSettle();
      await Scrollable.ensureVisible(
        tester.element(key('report-good-faith')),
        alignment: .5,
      );
      await tester.pumpAndSettle();
      await tester.tap(key('report-good-faith'));
      await tester.pumpAndSettle();
      more.report.failNext = 1;
      await send(tester);
      expect(key('report-failed').hitTestable(), findsOneWidget);
      expect(key('report-send').hitTestable(), findsOneWidget);
      await shoot('$name-offline');
      final retry = tester.getRect(key('report-send'));
      if (view.size == _phone) {
        expect(retry.bottom, lessThanOrEqualTo(view.size.height - 34));
      }
      await tester.tap(key('report-send'));
      await tester.pumpAndSettle();
      view.surface(tester, 'report-sent');
      expect(more.report.sent, hasLength(2));
      expect(more.report.sent.last.body, more.report.sent.first.body);
      expect(more.report.sent.last.body['target'], {
        'kind': 'item',
        'id': 'remote-0',
      });
      expect(more.report.sent.last.body.containsKey('screenshot'), isFalse);
      expect(more.feedback.rows, isEmpty);
      await shoot('$name-receipt');
      if (view.palette != null) {
        expect(find.byType(MarketCharacter), findsNothing);
        expect(find.byType(CloseButton).hitTestable(), findsOneWidget);
        if (view == _largeText) {
          await tester.tap(find.byType(CloseButton));
          await tester.pumpAndSettle();
          expect(location(more), feedbackPath);
          return;
        }
      }
      await tester.scrollUntilVisible(
        key('report-done'),
        160,
        scrollable: find
            .descendant(
              of: key('report-sent'),
              matching: find.byType(Scrollable),
            )
            .first,
      );
      await tapKey(tester, 'report-done');
      expect(location(more), feedbackPath);
    });
  }

  for (final ref in const [
    'M-7K2M-4Q9P',
    'M-WWWW-WWWW',
    'M-1111-1111',
    'M-711W-QQQ0',
  ]) {
    testWidgets(
      'Report number wraps and copies without changing at 200% · $ref',
      (tester) async {
        final more = await _largeText.open(tester);
        more.report.ref = ref;
        await fillIn(tester);
        await send(tester);
        final identifier = key('report-ref');
        expect(tester.widget<SelectableText>(identifier).data, ref);
        expect(tester.getRect(identifier).height, greaterThan(100));
        await shoot('report-${_largeText.id}-receipt-$ref');
        final clipboard = <Object?>[];
        tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
          SystemChannels.platform,
          (call) async {
            if (call.method == 'Clipboard.setData') {
              clipboard.add((call.arguments as Map<Object?, Object?>)['text']);
            }
            return null;
          },
        );
        addTearDown(
          () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
            SystemChannels.platform,
            null,
          ),
        );
        await tapKey(tester, 'report-copy');
        expect(clipboard, [ref]);
      },
    );
  }

  testWidgets('A very short landscape surface scrolls search with results', (
    tester,
  ) async {
    const view = _View(MarketPalette.berry, Size(568, 320), scale: 2);
    await view.open(tester);
    await tapKey(tester, 'report-where-choose');
    await tester.tap(key('report-picker-search'));
    await tester.pump();
    tester.view.viewInsets = const FakeViewPadding(bottom: 240);
    await tester.pumpAndSettle();
    expect(tester.testTextInput.isVisible, isTrue);
    tester.testTextInput.enterText('hafer');
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    final input = tester.widget<TextField>(key('report-picker-search'));
    expect(input.controller?.text, 'hafer');
    await tester.scrollUntilVisible(
      key('report-pick-item-remote-0'),
      48,
      scrollable: find
          .descendant(
            of: key('report-picker'),
            matching: find.byType(Scrollable),
          )
          .first,
    );
    await tester.pumpAndSettle();
    expect(key('report-pick-item-remote-1'), findsNothing);
    await tapKey(tester, 'report-pick-item-remote-0');
    tester.view.resetViewInsets();
    await tester.pumpAndSettle();
    expect(key('report-picked'), findsOneWidget);
  });

  testWidgets('No hub • closing a report returns to More without sending', (
    tester,
  ) async {
    final preference = MarketPreference(PaletteCache(name: 'berry'));
    addTearDown(preference.close);
    final more = await pumpMore(
      tester,
      app: true,
      preference: preference,
      flags: {...marketFlags, reportContentEntryFlag},
    );
    await openRow(tester);
    await tapKey(tester, 'report-entry');
    _largeText.surface(tester, 'report-form');
    await tester.tap(find.byType(CloseButton));
    await tester.pumpAndSettle();
    expect(location(more), morePath);
    expect(more.report.sent, isEmpty);
    expect(more.feedback.rows, isEmpty);
  });

  testWidgets('Keyboard submission returns to the missing radio group', (
    tester,
  ) async {
    await _largeText.open(tester);
    await tester.ensureVisible(key('report-send'));
    await tester.pumpAndSettle();
    final text = find.descendant(
      of: key('report-send'),
      matching: find.byType(Text),
    );
    Focus.of(tester.element(text)).requestFocus();
    await tester.pumpAndSettle();
    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    await tester.pumpAndSettle();
    expect(key('report-error-category').hitTestable(), findsOneWidget);
    await tester.sendKeyEvent(LogicalKeyboardKey.space);
    await tester.pumpAndSettle();
    final state = tester.element(key('report-form')).read<ReportCubit>().state;
    expect(state.category, ReportCategory.hate);
    expect(key('report-error-category'), findsNothing);
  });

  for (final view in const [
    _largeText,
    ..._readingChecks,
    _View(MarketPalette.pickle, _phone, english: true),
  ]) {
    testWidgets('Only a confirmed review adds to the cover · ${view.id}', (
      tester,
    ) async {
      late ({Rect milk, Rect soap}) rows;
      final more = await view.open(
        tester,
        photo: true,
        beforeMore: (boxes) => rows = boxes,
      );
      await fillIn(tester);
      await tapKey(tester, 'report-screenshot-add');
      await _cover(tester, view.size, rows.soap);
      await _done(tester);
      final context = tester.element(key('report-form'));
      final draft = context.read<ReportCubit>();
      final first = draft.state.screenshot!;
      await _checkMasks(tester, first, view, rows, both: false);
      await tester.runAsync(() => precacheImage(MemoryImage(first), context));
      await Scrollable.ensureVisible(
        tester.element(key('report-screenshot')),
        alignment: .5,
      );
      await tester.pumpAndSettle();
      final preview = key('report-screenshot-preview');
      final button = key('report-screenshot-review');
      expect(preview.hitTestable(), findsOneWidget);
      expect(tester.getRect(button).shortestSide, greaterThanOrEqualTo(48));
      expect(
        find.bySemanticsLabel(
          AppLocalizations.of(context).feedbackReviewScreenshot,
        ),
        findsOneWidget,
      );
      await shoot('report-${view.id}-attached');
      final label = find.descendant(of: button, matching: find.byType(Text));
      final receiver = Focus.of(tester.element(label));
      Future<void> review({bool keyboard = false}) async {
        expect(preview.hitTestable(), findsOneWidget);
        if (keyboard) {
          receiver.requestFocus();
          await tester.pumpAndSettle();
          await tester.sendKeyEvent(LogicalKeyboardKey.enter);
        } else {
          await tester.tap(preview);
        }
        await until(
          tester,
          () => key('annotator-canvas').evaluate().isNotEmpty,
        );
        view.surface(tester, 'annotator-done');
        expect(
          tester.widget<IconButton>(key('annotator-undo')).onPressed,
          isNull,
        );
        expect(
          find.text(AppLocalizations.of(context).feedbackCoverGesture),
          findsOneWidget,
        );
      }

      await review();
      await shoot('report-${view.id}-review');
      await _cover(tester, view.size, rows.milk);
      if (view.english) {
        await tester.tap(key('annotator-close'));
      } else {
        await tester.binding.handlePopRoute();
      }
      await tester.pumpAndSettle();
      expect(preview.hitTestable(), findsOneWidget);
      expect(draft.state.screenshot, same(first));
      await review(keyboard: true);
      await _cover(tester, view.size, rows.milk);
      await tester.tap(key('annotator-undo'));
      await tester.pumpAndSettle();
      await _done(tester);
      expect(receiver.hasPrimaryFocus, isTrue);
      expect(draft.state.screenshot, same(first));

      // Closing while the PNG is still being rendered must also cancel.
      await review();
      await _cover(tester, view.size, rows.milk);
      await tester.tap(key('annotator-done'));
      await tester.pump(const Duration(milliseconds: 16));
      await tester.binding.handlePopRoute();
      await until(tester, () => key('annotator-canvas').evaluate().isEmpty);
      expect(draft.state.screenshot, same(first));

      await review();
      await _cover(tester, view.size, rows.milk);
      await shoot('report-${view.id}-revised');
      await _done(tester);
      expect(preview.hitTestable(), findsOneWidget);
      final edited = draft.state.screenshot!;
      expect(edited, isNot(same(first)));
      await _checkMasks(tester, edited, view, rows, both: true);
      await tester.runAsync(() => precacheImage(MemoryImage(edited), context));
      await tester.pumpAndSettle();
      await shoot('report-${view.id}-updated');
      expect(more.report.sent, isEmpty);
      await send(tester);
      expect(more.report.sent.single.screenshot, same(edited));
      expect(more.feedback.rows, isEmpty);
    }, variant: android);
  }

  testWidgets('A damaged attachment never opens the unmarked original', (
    tester,
  ) async {
    final more = await _largeText.open(tester, photo: true);
    expect(more.capture.beforeMore, isNotNull);
    final context = tester.element(key('report-form'));
    final draft = context.read<ReportCubit>();
    final bad = Uint8List.fromList([0, 1, 2]);
    draft.attach(bad);
    await tester.pumpAndSettle();
    await tester.ensureVisible(key('report-screenshot-review'));
    await tester.pumpAndSettle();
    await tester.tap(key('report-screenshot-review'));
    await until(tester, () => find.byType(AlertDialog).evaluate().isNotEmpty);
    expect(
      find.text(AppLocalizations.of(context).feedbackScreenshotOpenFailed),
      findsOneWidget,
    );
    expect(key('annotator-canvas'), findsNothing);
    await shoot('report-${_largeText.id}-unreadable');
    await tester.tap(
      find.descendant(
        of: find.byType(AlertDialog),
        matching: find.byType(TextButton),
      ),
    );
    await tester.pumpAndSettle();
    expect(draft.state.screenshot, same(bad));
    expect(more.report.sent, isEmpty);
  }, variant: android);

  for (final view in const [
    _View(null, _small, scale: 2),
    _largeText,
    _View(MarketPalette.tomato, _phone, english: true, scale: 2),
  ]) {
    testWidgets('A covered screenshot can be removed at 200% · ${view.id}', (
      tester,
    ) async {
      late Rect soap;
      final more = await view.open(
        tester,
        photo: true,
        beforeMore: view.palette == null ? null : (boxes) => soap = boxes.soap,
      );
      await fillIn(tester);
      await tapKey(tester, 'report-screenshot-add');
      expect(key('annotator-tool-cover'), findsOneWidget);
      await shoot('report-${view.id}-annotator');
      view.surface(tester, 'annotator-done');
      expect(key('annotator-done').hitTestable(), findsOneWidget);
      expect(key('annotator-tool-cover').hitTestable(), findsOneWidget);
      expect(tester.getRect(key('annotator-active-tool')).height, lessThan(40));
      if (view.palette == null) {
        await markUpAndFinish(tester);
        expect(key('report-screenshot-review'), findsNothing);
      } else {
        await _cover(tester, view.size, soap);
        await _done(tester);
      }
      final context = tester.element(key('report-form'));
      final draft = context.read<ReportCubit>();
      final png = draft.state.screenshot!;
      await tester.runAsync(() => precacheImage(MemoryImage(png), context));
      await Scrollable.ensureVisible(
        tester.element(key('report-screenshot')),
        alignment: .5,
      );
      await tester.pumpAndSettle();
      expect(key('report-screenshot-remove').hitTestable(), findsOneWidget);
      expect(tester.getSize(key('report-screenshot')).height, lessThan(420));
      await shoot('report-${view.id}-photo');
      if (view.english) {
        await tapKey(tester, 'report-category-csam');
        expect(key('report-contact'), findsNothing);
        expect(key('report-screenshot'), findsNothing);
      } else {
        await tester.tap(key('report-screenshot-remove'));
        await tester.pumpAndSettle();
      }
      expect(draft.state.screenshot, isNull);
      await send(tester);
      expect(more.report.sent.single.body.containsKey('screenshot'), isFalse);
      if (view.english) {
        expect(more.report.sent.single.name, isNull);
        expect(more.report.sent.single.email, isNull);
      }
    }, variant: android);
  }
}
