import 'dart:io';

import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/product_photo.dart';
import 'package:family_groceries/list/list_repository.dart';
import 'package:family_groceries/list/list_view/item_row.dart';
import 'package:family_groceries/list/model.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../design/market_fixture.dart';
import '../more/more_harness.dart';
import 'item_targets.dart';
import 'list_preview.dart';

final _button = find.byType(MarketPhotoButton);
final _viewer = find.byType(InteractiveViewer);
final _close = find.byKey(const ValueKey('product-photo-close'));
final _row = find.byWidgetPredicate(
  (w) => w is ItemRow && w.item.name == 'Shampoo',
);
const _frame = Duration(microseconds: 33333);

TransformationController _transform(WidgetTester tester) =>
    tester.widget<InteractiveViewer>(_viewer).transformationController!;

Future<void> _open(WidgetTester tester) async {
  await tester.tap(_button);
  await tester.pumpAndSettle();
  expect(_viewer.hitTestable(), findsOneWidget);
}

Future<void> _pinch(WidgetTester tester, {bool record = false}) async {
  final center = tester.getCenter(_viewer);
  const a = Offset(33, 24);
  final left = await tester.startGesture(center - a);
  final right = await tester.startGesture(center + a);
  for (var i = 0; i < 17; i++) {
    final distance = a * (1 + 2.3 * Curves.easeInOut.transform(i / 16));
    await left.moveTo(center - distance);
    await right.moveTo(center + distance);
    await tester.pump(_frame);
    if (record) {
      await shoot('photo-zoom-$i');
    }
  }
  await left.up();
  await right.up();
  await tester.pumpAndSettle();
  expect(_transform(tester).value.getMaxScaleOnAxis(), greaterThan(2));
}

void main() {
  setUpAll(loadListFonts);
  setUpAll(fakeSupabase);
  final photo = MemoryImage(
    File('widgetbook/assets/market/moru-sample.webp').readAsBytesSync(),
  );
  final preview = ListPreview();
  Future<void> shop(
    WidgetTester tester, {
    bool de = false,
    Size size = const Size(358, 780),
    double scale = 1,
    bool reduce = false,
  }) async {
    final preference = MarketPreference(
      PaletteCache(name: de ? 'berry' : 'pickle'),
    );
    addTearDown(preference.close);
    if (reduce) {
      tester.platformDispatcher.accessibilityFeaturesTestValue =
          const FakeAccessibilityFeatures(disableAnimations: true);
      addTearDown(
        tester.platformDispatcher.clearAccessibilityFeaturesTestValue,
      );
    }
    final photos = <String, ImageProvider<Object>>{};
    await preview.pumpList(
      tester,
      market: true,
      returning: true,
      preference: preference,
      size: size,
      textScale: scale,
      session: signedIn(),
      locale: Locale(de ? 'de' : 'en'),
      brightness: de ? Brightness.dark : Brightness.light,
      photos: photos,
      seed: (repo) {
        repo
          ..lists = [
            HouseholdList(
              id: 'main',
              name: de ? 'Einkauf' : 'Groceries',
              position: 1,
            ),
          ]
          ..stores = [
            Store(id: 'dm', name: de ? 'Drogerie' : 'Chemist', sortOrder: 10),
            Store(
              id: 'corner',
              name: de ? 'Supermarkt' : 'Corner shop',
              sortOrder: 20,
            ),
          ]
          ..rows.clear();
        final item = repo.remoteAdd(
          'Shampoo',
          properties: '300 ml',
          storeId: 'dm',
        );
        photos[item.id] = photo;
        repo
          ..remoteAdd(de ? 'Zahnpasta' : 'Toothpaste', storeId: 'dm')
          ..remoteAdd(
            de ? 'Tomaten' : 'Tomatoes',
            quantity: '4',
            storeId: 'corner',
          )
          ..remoteAdd(de ? 'Olivenöl' : 'Olive oil', storeId: 'corner');
      },
    );
    preview.repo.emitStatus!(ConnectionStatus.online);
    await tester.pumpAndSettle();
    final context = tester.element(_row);
    await tester.runAsync(() => precacheImage(photo, context));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
  }

  testWidgets(
    'the phone photo stays below the clock and keeps its zoom across themes',
    (tester) async {
      final device = tester.platformDispatcher
        ..platformBrightnessTestValue = Brightness.dark;
      addTearDown(device.clearPlatformBrightnessTestValue);
      await shop(tester);
      expect(tester.getTopLeft(find.byType(MarketSign)).dy, 47);
      final target = tester.getRect(_button);
      await _open(tester);
      Finder canvas(Color color) => find.ancestor(
        of: _viewer,
        matching: find.byWidgetPredicate(
          (w) => w is ColoredBox && w.color == color,
        ),
      );
      expect(canvas(Colors.black), findsOneWidget);
      expect(tester.getRect(_viewer), const Rect.fromLTRB(0, 47, 358, 780));
      await _pinch(tester);
      final zoom = _transform(tester).value.clone();
      device.platformBrightnessTestValue = Brightness.light;
      await tester.pumpAndSettle();
      expect(canvas(Colors.white), findsOneWidget);
      expect(_transform(tester).value, zoom);
      await tester.tap(_close);
      await tester.pumpAndSettle();
      expect(_viewer, findsNothing);
      expect(tester.getRect(_button), target);
    },
    variant: const TargetPlatformVariant({
      TargetPlatform.iOS,
      TargetPlatform.android,
    }),
  );

  testWidgets(
    'Only a photo and a safe close. Keep editing and ticking on the row',
    (tester) async {
      await shop(tester);
      final box = itemCheckbox(_row);
      final hit = tester.getRect(_button);
      expect(hit.shortestSide, greaterThanOrEqualTo(48));
      expect(hit.overlaps(tester.getRect(box)), isFalse);
      expect(find.bySemanticsLabel('View photo of Shampoo'), findsOneWidget);
      await shoot('photo-list');
      await _open(tester);
      expect(tester.getRect(_viewer), const Rect.fromLTRB(0, 47, 358, 780));
      expect(find.byType(IconButton).hitTestable(), findsOneWidget);
      expect(tester.getRect(_close).top, greaterThanOrEqualTo(47));
      expect(tester.getSize(_close).shortestSide, greaterThanOrEqualTo(48));
      expect(find.byIcon(Icons.close_rounded).hitTestable(), findsOneWidget);
      expect(find.byType(Text).hitTestable(), findsNothing);
      expect(find.byType(Image).hitTestable(), findsOneWidget);
      expect(box.hitTestable(), findsNothing);
      await shoot('photo-view');
      await tester.tap(_close);
      await tester.pumpAndSettle();
      expect(_viewer, findsNothing);
      expect(preview.repo.sent, isEmpty);
      expect(tester.getRect(_button), hit);
      await tester.tap(_row);
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('edit-cancel')));
      await tester.pumpAndSettle();
      expect(preview.repo.sent, isEmpty);
      await tester.tap(box);
      await tester.pumpAndSettle();
      expect(preview.repo.sent, hasLength(1));
      expect(_button, findsNothing);
    },
  );

  testWidgets(
    'Pinch and pan keep the label on screen. Down only dismisses at fit',
    (tester) async {
      await shop(tester);
      await tester.tap(_button);
      for (var i = 0; i < 10; i++) {
        await tester.pump(_frame);
        await shoot('photo-open-$i');
      }
      await tester.pumpAndSettle();
      await _pinch(tester, record: true);
      final matrix = _transform(tester);
      final center = tester.getCenter(_viewer);
      final pan = await tester.startGesture(center);
      for (var i = 0; i < 19; i++) {
        if (i < 16) {
          await pan.moveTo(
            center - const Offset(10, 110) * Curves.easeInOut.transform(i / 15),
          );
        } else if (i == 16) {
          await pan.up();
        }
        await tester.pump(_frame);
        await shoot('photo-label-$i');
      }
      await tester.pumpAndSettle();
      await tester.tapAt(center);
      await tester.pump(const Duration(milliseconds: 125));
      await tester.tapAt(center);
      for (var i = 0; i < 10; i++) {
        await tester.pump(_frame);
        await shoot('photo-fit-$i');
      }
      await tester.pumpAndSettle();
      expect(matrix.value.getMaxScaleOnAxis(), closeTo(1, .001));
      await _pinch(tester);
      final before = matrix.value.getTranslation().x;
      await tester.timedDrag(
        _viewer,
        const Offset(95, 160),
        const Duration(milliseconds: 600),
      );
      await tester.pumpAndSettle();
      expect(matrix.value.getTranslation().x, greaterThan(before));
      expect(_viewer, findsOneWidget);
      await shoot('photo-pan');
      await tester.timedDrag(
        _viewer,
        const Offset(0, 590),
        const Duration(milliseconds: 650),
      );
      await tester.pumpAndSettle();
      expect(_viewer, findsOneWidget);
      // The square image must stop exactly at the top of the usable viewport.
      final viewport = tester.getSize(_viewer);
      final limit =
          (viewport.height - viewport.width) /
          2 *
          matrix.value.getMaxScaleOnAxis();
      expect(matrix.value.getTranslation().y, closeTo(-limit, .01));
      await tester.sendKeyEvent(LogicalKeyboardKey.digit0);
      await tester.pumpAndSettle();
      expect(matrix.value.isIdentity(), isTrue);
      final finger = await tester.startGesture(tester.getCenter(_viewer));
      for (var i = 0; i < 19; i++) {
        if (i < 9) {
          await finger.moveBy(Offset(0, (i + 1) * 4));
        } else if (i == 9) {
          await finger.up();
        }
        await tester.pump(_frame);
        await shoot('photo-down-$i');
      }
      await tester.pumpAndSettle();
      expect(_viewer, findsNothing);
      expect(_button.hitTestable(), findsOneWidget);
      expect(preview.repo.sent, isEmpty);
      await shoot('photo-back');
    },
  );

  testWidgets(
    'A short pull, sideways swipe, cancellation and second finger all stay',
    (tester) async {
      await shop(tester);
      await _open(tester);
      await tester.timedDrag(
        _viewer,
        const Offset(0, 60),
        const Duration(milliseconds: 620),
      );
      await tester.pumpAndSettle();
      await tester.drag(_viewer, const Offset(170, 140));
      await tester.drag(_viewer, const Offset(140, 158));
      await tester.pumpAndSettle();
      final start = tester.getCenter(_viewer);
      final interrupted = await tester.startGesture(start);
      await interrupted.moveBy(const Offset(0, 190));
      await interrupted.cancel();
      await tester.pumpAndSettle();
      final one = await tester.startGesture(start);
      await one.moveBy(const Offset(0, 145));
      final two = await tester.startGesture(start + const Offset(26, 140));
      await two.up();
      await one.moveBy(const Offset(0, 130));
      await one.up();
      await tester.pumpAndSettle();
      expect(_viewer, findsOneWidget);
      expect(preview.repo.sent, isEmpty);
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(_viewer, findsNothing);
    },
  );

  testWidgets('Double-tap zoom respects limits. Rotate and reopen at fit', (
    tester,
  ) async {
    await shop(tester);
    await _open(tester);
    final matrix = _transform(tester);
    final label = tester.getCenter(_viewer) + const Offset(15, 126);
    await tester.tapAt(label);
    await tester.pump(const Duration(milliseconds: 125));
    await tester.tapAt(label);
    await tester.pumpAndSettle();
    expect(matrix.value.getMaxScaleOnAxis(), closeTo(2.5, .001));
    for (var i = 0; i < 6; i++) {
      await tester.sendKeyEvent(LogicalKeyboardKey.equal);
    }
    await tester.pumpAndSettle();
    expect(matrix.value.getMaxScaleOnAxis(), lessThanOrEqualTo(6));
    tester.view.physicalSize = const Size(780, 358) * 3;
    tester.view.padding = FakeViewPadding.zero;
    await tester.pumpAndSettle();
    expect(tester.getRect(_viewer), const Rect.fromLTRB(0, 0, 780, 358));
    expect(matrix.value.isIdentity(), isTrue);
    await tester.sendKeyEvent(LogicalKeyboardKey.equal);
    await tester.pumpAndSettle();
    await tester.tap(_close);
    await tester.pumpAndSettle();
    await _open(tester);
    expect(_transform(tester).value.isIdentity(), isTrue);
    await tester.tap(_close);
    await tester.pumpAndSettle();
    expect(preview.repo.sent, isEmpty);
  });

  for (final size in [const Size(320, 568), const Size(780, 358)]) {
    testWidgets('German, large text and no motion at $size. Keys and zoom', (
      tester,
    ) async {
      await shop(tester, scale: 2, size: size, de: true, reduce: true);
      await tester.ensureVisible(_button);
      await tester.pumpAndSettle();
      expect(find.bySemanticsLabel('Foto von Shampoo ansehen'), findsOneWidget);
      await _open(tester);
      await shoot('photo-de-${size.width.toInt()}');
      expect(tester.getRect(_close).right, lessThanOrEqualTo(size.width));
      await tester.sendKeyEvent(LogicalKeyboardKey.equal);
      await tester.pumpAndSettle();
      final matrix = _transform(tester);
      expect(matrix.value.getMaxScaleOnAxis(), closeTo(1.5, .001));
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
      await tester.sendKeyEvent(LogicalKeyboardKey.minus);
      await tester.pumpAndSettle();
      expect(matrix.value.getMaxScaleOnAxis(), closeTo(1, .001));
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(_viewer, findsNothing);
      expect(_button.hitTestable(), findsOneWidget);
      await _open(tester);
      await tester.fling(_viewer, const Offset(0, 100), 1300);
      await tester.pumpAndSettle();
      expect(_viewer, findsNothing);
      expect(preview.repo.sent, isEmpty);
    });
  }
}
