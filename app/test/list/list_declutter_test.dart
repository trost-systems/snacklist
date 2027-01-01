import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/language.dart';
import 'package:family_groceries/design/product_index.dart';
import 'package:family_groceries/list/list_view/item_row.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:visibility_detector/visibility_detector.dart';

import '../design/fonts.dart';
import '../design/recording_art.dart';
import '../more/more_harness.dart';
import 'fake_repository.dart';

const _weekly = HouseholdList(id: 'weekly', name: 'Wocheneinkauf', position: 0);
const _diy = HouseholdList(id: 'diy', name: 'Baumarkt', position: 1);

/// Independent lists have one switcher and no nested list tabs.
void main() {
  setUpAll(() async {
    await fakeSupabase();
    // Real glyphs: widths and line heights depend on them.
    await loadAppFonts();
  });
  setUp(
    () => VisibilityDetectorController.instance.updateInterval = Duration.zero,
  );

  Finder key(String k) => find.byKey(ValueKey(k));
  Finder row(String name) =>
      find.byWidgetPredicate((w) => w is ItemRow && w.item.name == name);

  /// The app on the list tab, on two lists with [rows] open items on the
  /// shown one, all at Lidl.
  Future<More> pumpList(
    WidgetTester tester, {
    Set<String> flags = const {listDeclutterFlag},
    int rows = 3,
    Size size = const Size(390, 844),
    double textScale = 1,
    Brightness brightness = Brightness.light,
    AppLanguage? language,

    /// The status bar and the home indicator, as on an iPhone.
    ({double top, double bottom}) insets = (top: 0, bottom: 0),
    void Function(FakeRepository repo)? seed,
  }) {
    tester.view
      ..padding = FakeViewPadding(top: insets.top, bottom: insets.bottom)
      ..viewPadding = FakeViewPadding(top: insets.top, bottom: insets.bottom);
    tester.platformDispatcher.textScaleFactorTestValue = textScale;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    return pumpMore(
      tester,
      location: listPath,
      app: true,
      size: size,
      deviceBrightness: brightness,
      language: language,
      flags: flags,
      seed: (repo) {
        repo
          ..lists = const [_weekly, _diy]
          ..remoteAdd('Schrauben', listId: 'diy');
        for (var i = 0; i < rows; i++) {
          repo.remoteAdd('Artikel $i', storeId: 'lidl');
        }
        seed?.call(repo);
      },
    );
  }

  testWidgets('the list switcher works before the first flag response', (
    tester,
  ) async {
    await pumpList(tester, flags: const {});
    expect(key('household-chip'), findsNothing);
    expect(key('list-tabs'), findsNothing);
    expect(key('list-switcher'), findsOneWidget);
    await tester.tap(key('list-switcher'));
    await tester.pumpAndSettle();
    expect(key('switcher-sheet'), findsOneWidget);
  });

  testWidgets('the switcher names just the current list', (tester) async {
    final semantics = tester.ensureSemantics();
    await pumpList(tester);
    expect(key('list-tabs'), findsNothing);
    expect(key('household-chip'), findsNothing);
    final switcher = key('list-switcher');
    expect(
      find.descendant(of: switcher, matching: find.text('Zuhause')),
      findsNothing,
    );
    expect(
      find.descendant(of: switcher, matching: find.text('Wocheneinkauf')),
      findsOneWidget,
    );
    expect(
      find.descendant(of: switcher, matching: find.byIcon(Icons.unfold_more)),
      findsOneWidget,
    );
    expect(tester.getSize(switcher).height, greaterThanOrEqualTo(48));
    expect(
      tester.getSemantics(switcher),
      matchesSemantics(
        label: 'Wocheneinkauf',
        hint: 'Liste wechseln',
        isButton: true,
        isEnabled: true,
        hasEnabledState: true,
        hasTapAction: true,
        isFocusable: true,
        hasFocusAction: true,
      ),
    );
    semantics.dispose();
  });

  testWidgets('a tap on the switcher opens the switcher sheet', (tester) async {
    await pumpList(tester);
    await tester.tap(key('list-switcher'));
    await tester.pumpAndSettle();
    expect(key('switcher-sheet'), findsOneWidget);
  });

  testWidgets('one household and one list: the switcher still shows', (
    tester,
  ) async {
    await pumpMore(
      tester,
      location: listPath,
      app: true,
      flags: {listDeclutterFlag},
      seed: (repo) => repo
        ..lists = const [
          HouseholdList(
            id: 'main',
            name: 'Einkaufsliste',
            position: 0,
            seedKey: 'main',
          ),
        ]
        ..remoteAdd('Milch'),
    );
    expect(
      find.descendant(
        of: key('list-switcher'),
        matching: find.text('Einkaufsliste'),
      ),
      findsOneWidget,
    );
  });

  for (final (name, size, insets) in const [
    ('iPhone', Size(390, 844), (top: 47.0, bottom: 34.0)),
    ('358 px', Size(358, 640), (top: 20.0, bottom: 0.0)),
  ]) {
    for (final brightness in Brightness.values) {
      testWidgets('$name, ${brightness.name}: the pinned header protects the '
          'status bar and stays operable while the list scrolls', (
        tester,
      ) async {
        await pumpList(
          tester,
          rows: 30,
          size: size,
          insets: insets,
          brightness: brightness,
        );
        final header = key('list-header');
        final frame = tester.getRect(header);
        final switcher = key('list-switcher');
        expect(frame.top, insets.top);
        expect(tester.getRect(switcher).top, greaterThanOrEqualTo(insets.top));
        expect(
          tester.getRect(switcher).bottom,
          lessThanOrEqualTo(frame.bottom),
        );
        final item = row('Artikel 5');
        final top = tester.getTopLeft(item).dy;
        await tester.drag(item, const Offset(0, -180));
        await tester.pumpAndSettle();
        expect(tester.getTopLeft(item).dy, lessThan(top));
        expect(tester.getRect(header), frame);
        expect(key('list-status-bar-scrim'), findsNothing);
        await tester.tap(switcher.hitTestable());
        await tester.pumpAndSettle();
        expect(key('switcher-sheet'), findsOneWidget);
      });
    }
  }

  for (final (name, size, insets) in const [
    ('iPhone', Size(390, 844), (top: 47.0, bottom: 34.0)),
    ('358 px', Size(358, 640), (top: 20.0, bottom: 0.0)),
  ]) {
    for (final language in [AppLanguage.de, AppLanguage.en]) {
      testWidgets('$name, ${language.code}: at the end the last '
          'row lies above the add field and takes taps', (tester) async {
        final app = await pumpList(
          tester,
          flags: {listDeclutterFlag},
          rows: 20,
          size: size,
          insets: insets,
          language: language,
          brightness: Brightness.dark,
          seed: (repo) => repo
            ..remoteAdd('Milch', storeId: 'lidl')
            ..remoteAdd('Kaffee', status: ItemStatus.bought),
        );
        for (var i = 0; i < 6; i++) {
          await tester.dragFrom(
            Offset(size.width / 2, size.height / 2),
            const Offset(0, -400),
          );
          await tester.pumpAndSettle();
        }
        final hex = tester.getRect(key('add-bar-hex'));
        final used = key('recently-used');
        expect(tester.getRect(used).bottom, lessThanOrEqualTo(hex.top));
        await tester.tap(used.hitTestable());
        await tester.pumpAndSettle();
        // Open, Zuletzt verwendet's rows scroll clear of the field too.
        await tester.dragFrom(
          Offset(size.width / 2, size.height / 2),
          const Offset(0, -400),
        );
        await tester.pumpAndSettle();
        final kaffee = app.repo.rows.values.firstWhere(
          (i) => i.name == 'Kaffee',
        );
        final coffee = key('used-${kaffee.id}');
        expect(tester.getRect(coffee).bottom, lessThanOrEqualTo(hex.top));
        expect(tester.takeException(), isNull);
      });
    }
  }

  testWidgets('the flag arriving late keeps the scroll position', (
    tester,
  ) async {
    // PostHog answers after the first frames of a cold start.
    await pumpList(tester, flags: const {}, rows: 30);
    await tester.dragFrom(const Offset(195, 422), const Offset(0, -400));
    await tester.pumpAndSettle();
    ScrollPosition list() =>
        tester.state<ScrollableState>(find.byType(Scrollable).first).position;
    final before = list().pixels;
    expect(before, greaterThan(300));
    tester.element(find.byType(Scaffold).first).read<Flags>().replace({
      listDeclutterFlag: true,
    });
    await tester.pumpAndSettle();
    expect(key('list-switcher'), findsOneWidget);
    expect(list().pixels, greaterThan(300), reason: 'was $before');
  });

  testWidgets('the first store starts below the pinned bar', (tester) async {
    await pumpList(tester);
    final layer = tester.getRect(key('list-header'));
    expect(
      tester.getRect(key('store-lidl')).top,
      greaterThanOrEqualTo(layer.bottom),
    );
  });

  for (final scale in const [1.3, 1.6]) {
    for (final brightness in Brightness.values) {
      testWidgets('$scale text, ${brightness.name}: the header fits on '
          '358 px, the list title fits the switcher', (tester) async {
        await pumpList(
          tester,
          flags: {listDeclutterFlag},
          size: const Size(358, 740),
          textScale: scale,
          brightness: brightness,
          seed: (repo) => repo.remoteAdd('Milch', storeId: 'lidl'),
        );
        expect(tester.takeException(), isNull);
        final switcher = key('list-switcher');
        final line = find.descendant(
          of: switcher,
          matching: find.text('Wocheneinkauf'),
        );
        expect(line, findsOneWidget);
        expect(
          tester.getRect(line).bottom,
          lessThanOrEqualTo(tester.getRect(switcher).bottom),
        );
        expect(tester.getSize(switcher).height, greaterThanOrEqualTo(48));
        expect(tester.getRect(key('list-edit')).right, lessThanOrEqualTo(358));
        expect(tester.takeException(), isNull);
      });
    }
  }

  for (final size in const [Size(358, 760), Size(390, 844)]) {
    testWidgets('130 % text on ${size.width.toInt()} px: the tab pill keeps '
        'Liste and Mehr', (tester) async {
      await pumpList(
        tester,
        flags: {listDeclutterFlag},
        size: size,
        textScale: 1.3,
      );
      for (final (tab, label) in [
        ('tab-list', 'Liste'),
        ('tab-more', 'Mehr'),
      ]) {
        final text = find.descendant(of: key(tab), matching: find.text(label));
        expect(text, findsOneWidget, reason: '$label shows');
        expect(
          tester.renderObject<RenderParagraph>(text).didExceedMaxLines,
          isFalse,
          reason: '$label is not cut',
        );
      }
    });
  }

  /// A week's list as on Peter's phone (build 1325): dm, Lidl and items
  /// without a store.
  void weekly(FakeRepository repo) {
    repo
      ..remoteAdd(
        'Windeln',
        storeId: 'dm',
        brand: 'babylove',
        properties: 'Größe 3',
      )
      ..remoteAdd('Zahnpasta', storeId: 'dm')
      ..remoteAdd('Frikadellen', storeId: 'lidl', categoryId: 'chilled')
      ..remoteAdd(
        'Milch',
        storeId: 'lidl',
        categoryId: 'chilled',
        quantity: '2',
      )
      ..remoteAdd('Joghurt', storeId: 'lidl', categoryId: 'chilled')
      ..remoteAdd('Butter', storeId: 'lidl', categoryId: 'chilled')
      ..remoteAdd('Äpfel', storeId: 'lidl', categoryId: 'produce')
      ..remoteAdd('Bananen', storeId: 'lidl', categoryId: 'produce')
      ..remoteAdd('Gurke', storeId: 'lidl', categoryId: 'produce')
      ..remoteAdd('Tomaten', storeId: 'lidl', categoryId: 'produce')
      ..remoteAdd('Paprika', storeId: 'lidl', categoryId: 'produce')
      ..remoteAdd('Brot', storeId: 'lidl')
      ..remoteAdd('Töpfchen')
      ..remoteAdd('Glühbirnen')
      ..remoteAdd('Kaffee', status: ItemStatus.bought);
  }

  group('screenshots (job 242)', () {
    for (final (name, size, insets) in const [
      ('iphone', Size(390, 844), (top: 47.0, bottom: 34.0)),
      ('compact', Size(358, 640), (top: 20.0, bottom: 0.0)),
    ]) {
      for (final (language, brightness) in const [
        (AppLanguage.de, Brightness.dark),
        (AppLanguage.en, Brightness.light),
      ]) {
        final shot = 'goldens/declutter-$name-${language.code}';
        testWidgets('$shot: scrolled, and at the end', (tester) async {
          await pumpList(
            tester,
            flags: {listDeclutterFlag},
            rows: 0,
            size: size,
            insets: insets,
            language: language,
            brightness: brightness,
            seed: weekly,
          );
          final screen = find.byType(Scaffold).first;
          final context = tester.element(screen);
          final bundle = DefaultAssetBundle.of(context);
          await tester.runAsync(() async {
            await ProductIndex.load(bundle);
            if (context.mounted) {
              await loadRecordingArt(context, const [
                'Milch',
                'Brot',
                'Zahnpasta',
                'Joghurt',
                'Frikadellen',
                'Butter',
                'Äpfel',
                'Bananen',
                'Gurke',
                'Tomaten',
                'Paprika',
                'Windeln',
                'Kaffee',
                'Glühbirnen',
              ]);
            }
          });
          await tester.pumpAndSettle();
          await tester.dragFrom(
            Offset(size.width / 2, size.height / 2),
            const Offset(0, -150),
          );
          await tester.pumpAndSettle();
          await expectLater(screen, matchesGoldenFile('$shot-scrolled.png'));
          for (var i = 0; i < 4; i++) {
            await tester.dragFrom(
              Offset(size.width / 2, size.height / 2),
              const Offset(0, -400),
            );
            await tester.pumpAndSettle();
          }
          await tester.dragFrom(
            Offset(size.width / 2, size.height / 2),
            const Offset(0, 60),
          );
          await tester.pumpAndSettle();
          await expectLater(screen, matchesGoldenFile('$shot-end.png'));
        });
      }
    }
  });
}
