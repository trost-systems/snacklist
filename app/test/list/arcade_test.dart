import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/list/arcade/flight.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/list_view/item_row.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:visibility_detector/visibility_detector.dart';

import '../more/more_harness.dart';

void main() {
  setUpAll(fakeSupabase);
  setUp(
    () => VisibilityDetectorController.instance.updateInterval = Duration.zero,
  );

  Future<More> enter(
    WidgetTester tester,
    String game, {
    Size size = const Size(390, 844),
  }) async {
    final more = await pumpMore(
      tester,
      location: listPath,
      app: true,
      flags: const {listDeclutterFlag},
      deviceBrightness: Brightness.dark,
      size: size,
      seed: (repo) => repo
        ..boughtAtDelay = const Duration(milliseconds: 350)
        ..lists = const [
          HouseholdList(id: 'weekly', name: 'Wocheneinkauf', position: 0),
          HouseholdList(id: 'diy', name: 'Baumarkt', position: 1),
        ]
        ..remoteAdd('Milch', quantity: '2', brand: 'Alm')
        ..remoteAdd('Butter', status: ItemStatus.bought)
        ..remoteAdd('Schrauben', listId: 'diy'),
    );
    await tester.tap(find.byKey(const ValueKey('list-arcade')));
    await tester.pumpAndSettle();
    expect(find.text('1 offen'), findsOneWidget);
    expect(find.text('Wocheneinkauf'), findsOneWidget);
    await tester.ensureVisible(find.text(game));
    await tester.pumpAndSettle();
    await tester.tap(find.text(game));
    await tester.pumpAndSettle();
    expect(find.text('Schrauben'), findsNothing);
    expect(find.text('Butter'), findsNothing);
    expect(find.textContaining('Alm'), findsOneWidget);
    return more;
  }

  Offset point(WidgetTester tester, double x, double y) => tester
      .renderObject<RenderBox>(find.byKey(const ValueKey('arcade-field')))
      .localToGlobal(Offset(x, y));

  Future<void> cut(WidgetTester tester) async {
    final swipe = await tester.startGesture(point(tester, 85, 120));
    await swipe.moveTo(point(tester, 245, 120));
    await swipe.up();
  }

  const landscape = [
    'DeviceOrientation.landscapeLeft',
    'DeviceOrientation.landscapeRight',
  ];

  List<Object?> rotations(WidgetTester tester, {bool denied = false}) {
    final requests = <Object?>[];
    final messenger = tester.binding.defaultBinaryMessenger
      ..setMockMethodCallHandler(SystemChannels.platform, (call) async {
        if (call.method == 'SystemChrome.setPreferredOrientations') {
          requests.add(call.arguments);
          if (denied) {
            throw PlatformException(code: 'unsupported');
          }
        }
        return null;
      });
    addTearDown(
      () => messenger.setMockMethodCallHandler(SystemChannels.platform, null),
    );
    return requests;
  }

  testWidgets('one landscape request covers the chooser and game changes', (
    tester,
  ) async {
    const channel = MethodChannel('familygroceries/arcade_orientation');
    final requests = <Object?>[];
    final messenger = tester.binding.defaultBinaryMessenger
      ..setMockMethodCallHandler(channel, (call) async {
        expect(call.method, 'setActive');
        requests.add(call.arguments);
        return null;
      });
    addTearDown(() => messenger.setMockMethodCallHandler(channel, null));
    await enter(tester, 'Beerenschleuder');
    expect(requests, [true]);
    tester.view
      ..physicalSize = const Size(844, 390)
      ..padding = const FakeViewPadding(left: 47, right: 47, bottom: 21);
    await tester.pumpAndSettle();
    expect(point(tester, 0, 0).dx, greaterThanOrEqualTo(47));
    expect(point(tester, 360, 270).dy, lessThanOrEqualTo(369));
    expect(point(tester, 360, 0).dx - point(tester, 0, 0).dx, greaterThan(450));
    expect(
      tester.getTopLeft(find.text('Milch')).dx,
      greaterThan(point(tester, 360, 0).dx),
    );
    await tester.tap(find.byTooltip('Arkade'));
    await tester.pumpAndSettle();
    for (final name in [
      'Beerenschleuder',
      'Bananenwurf',
      'Kühlschrankmagnete',
      'Angelspaß',
      'Sticker-Schnitt',
      'Gut eingeschenkt',
    ]) {
      expect(find.text(name).hitTestable(), findsOneWidget);
    }
    await tester.tap(find.text('Sticker-Schnitt'));
    await tester.pumpAndSettle();
    expect(requests, [true]);
    await tester.tap(find.byKey(const ValueKey('arcade-list')));
    await tester.pumpAndSettle();
    expect(requests, [true, false]);
  }, variant: TargetPlatformVariant.only(TargetPlatform.iOS));

  testWidgets('a declined rotation still allows portrait play and Back', (
    tester,
  ) async {
    final requests = rotations(tester, denied: true);
    final more = await enter(tester, 'Sticker-Schnitt');
    await tester.tap(find.text('Milch'));
    await tester.pumpAndSettle();
    await cut(tester);
    await tester.pumpAndSettle();
    expect(more.repo.rows['remote-0']?.status, ItemStatus.bought);
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(requests, [landscape]);
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(requests, [landscape, isEmpty]);
  });

  testWidgets('a compact landscape phone keeps the field still after a win', (
    tester,
  ) async {
    final more = await enter(
      tester,
      'Sticker-Schnitt',
      size: const Size(568, 320),
    );
    more.repo.emitItem!(more.repo.remoteAdd('Birnen'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Milch'));
    await tester.pumpAndSettle();
    final centre = point(tester, 180, 120);
    await cut(tester);
    await tester.pumpAndSettle();
    expect(point(tester, 180, 120), centre);
    expect(find.text('Birnen').hitTestable(), findsOneWidget);
    await tester.tap(find.text('Rückgängig'));
    await tester.pumpAndSettle();
    expect(more.repo.rows['remote-0']?.status, ItemStatus.active);
  });

  for (final (title, start, end, hold) in [
    ('Beerenschleuder', Flight.fork, const Offset(32, 202), 100),
    ('Bananenwurf', Flight.hand, const Offset(188, 124), 100),
    ('Angelspaß', const Offset(170, 150), const Offset(170, 150), 10),
    ('Gut eingeschenkt', const Offset(220, 148), const Offset(220, 148), 800),
  ]) {
    testWidgets('$title checks off the selected grocery', (tester) async {
      final more = await enter(tester, title, size: const Size(358, 720));
      await tester.tap(find.text('Milch'));
      await tester.pump();
      final play = await tester.startGesture(point(tester, start.dx, start.dy));
      await play.moveTo(point(tester, end.dx, end.dy));
      await play.up(timeStamp: Duration(milliseconds: hold));
      await tester.pump();
      await tester.pump(const Duration(seconds: 2));
      await tester.pump();
      expect(more.repo.rows['remote-0']?.status, ItemStatus.bought);
      expect(find.text('Alles abgehakt!'), findsOneWidget);
    });
  }

  testWidgets('a list change dismisses the game and cancels a late hit', (
    tester,
  ) async {
    final requests = rotations(tester);
    final more = await enter(tester, 'Sticker-Schnitt');
    await tester.tap(find.text('Milch'));
    await tester.pumpAndSettle();
    await cut(tester);
    tester
        .element(find.text('Sticker-Schnitt'))
        .read<ListCubit>()
        .showList('diy');
    await tester.pumpAndSettle();
    expect(find.text('Sticker-Schnitt'), findsNothing);
    expect(requests, [landscape, isEmpty]);
    expect(tester.widget<ItemRow>(find.byType(ItemRow)).item.name, 'Schrauben');
    expect(more.repo.rows['remote-0']?.status, ItemStatus.active);
  });

  testWidgets('a rejected tick puts the item back and dismisses Undo', (
    tester,
  ) async {
    final more = await enter(tester, 'Sticker-Schnitt');
    more.repo.reject = true;
    await tester.tap(find.text('Milch'));
    await tester.pumpAndSettle();
    await cut(tester);
    await tester.pumpAndSettle();
    expect(more.repo.rows['remote-0']?.status, ItemStatus.active);
    expect(find.text('1 offen'), findsOneWidget);
    expect(find.text('Rückgängig'), findsNothing);
  });

  testWidgets(
    'a win ticks only the chosen row, Undo survives the server clock, '
    'and Back shows the same list',
    (tester) async {
      final more = await enter(tester, 'Sticker-Schnitt');
      final rows = more.repo.rows;
      await cut(tester);
      await tester.pumpAndSettle();
      expect(rows['remote-0']?.status, ItemStatus.active);
      await tester.tap(find.text('Milch'));
      await tester.pumpAndSettle();
      await tester.tapAt(point(tester, 180, 120));
      await tester.pumpAndSettle();
      expect(rows['remote-0']?.status, ItemStatus.active);
      await cut(tester);
      await tester.pumpAndSettle();
      expect(rows['remote-0']?.status, ItemStatus.bought);
      expect(rows['remote-2']?.status, ItemStatus.active);
      expect(find.text('Alles abgehakt!'), findsOneWidget);
      await tester.tap(find.text('Rückgängig'));
      await tester.pumpAndSettle();
      expect(rows['remote-0']?.status, ItemStatus.active);
      expect(find.text('1 offen'), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey('arcade-list')));
      await tester.pumpAndSettle();
      expect(tester.widget<ItemRow>(find.byType(ItemRow)).item.name, 'Milch');
    },
  );

  testWidgets('an incoming edit cancels a round, and new groceries appear', (
    tester,
  ) async {
    final more = await enter(tester, 'Sticker-Schnitt');
    await tester.tap(find.text('Milch'));
    await tester.pumpAndSettle();
    await cut(tester);
    final repo = more.repo;
    final milk = repo.rows['remote-0']!;
    final changed = Item.fromJson({
      ...milk.toJson(),
      'brand': 'Tal',
      'updated_at': milk.updatedAt
          .add(const Duration(seconds: 1))
          .toIso8601String(),
    });
    repo.rows[milk.id] = changed;
    repo.emitItem!(changed);
    repo.emitItem!(repo.remoteAdd('Birnen'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Tal'), findsOneWidget);
    expect(find.text('Birnen'), findsOneWidget);
    expect(find.text('2 offen'), findsOneWidget);
    expect(repo.rows[milk.id]?.status, ItemStatus.active);
    expect(find.text('Rückgängig'), findsNothing);
  });

  testWidgets('a magnet requires a drop inside the basket on a tablet', (
    tester,
  ) async {
    final requests = rotations(tester);
    final more = await enter(
      tester,
      'Kühlschrankmagnete',
      size: const Size(1024, 768),
    );
    await tester.tapAt(point(tester, 61, 42));
    await tester.pumpAndSettle();
    expect(more.repo.rows['remote-0']?.status, ItemStatus.active);
    final drag = await tester.startGesture(point(tester, 61, 42));
    await drag.moveTo(point(tester, 180, 221));
    await drag.up();
    await tester.pumpAndSettle();
    expect(more.repo.rows['remote-0']?.status, ItemStatus.bought);
    await tester.tap(find.byKey(const ValueKey('arcade-list')));
    await tester.pumpAndSettle();
    expect(find.byType(ItemRow), findsNothing);
    expect(requests, [landscape, isEmpty]);
  });

  test('aim stays continuous through a hit on either trajectory', () {
    for (final (make, vector) in [
      (Flight.sling, const Offset(-44, 43)),
      (Flight.loop, const Offset(122, -18)),
    ]) {
      final shot = make(vector);
      final near = make(vector + const Offset(.5, 0));
      expect(shot.trace().hit, isNotNull);
      expect(near.trace().hit, isNotNull);
      expect((shot.at(.4) - near.at(.4)).distance, inExclusiveRange(0, 2));
      expect(make(const Offset(0, -40)).trace().hit, isNull);
    }
  });
}
