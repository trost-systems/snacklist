// Staged by record.sh next to the app's golden harness for this recording only.
import 'dart:io';
import 'dart:ui' as ui;

import 'package:family_groceries/core/localizations.dart';
import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/list_view/dividers.dart';
import 'package:family_groceries/list/list_view/item_row.dart';
import 'package:family_groceries/list/list_view/leaving_rows.dart';
import 'package:family_groceries/list/list_view/sections.dart';
import 'package:family_groceries/list/model.dart';
import 'package:flutter/rendering.dart' show RenderRepaintBoundary;
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:visibility_detector/visibility_detector.dart';

import 'fonts.dart';

const groceries = [
  ('Avocados', '2'),
  ('Cherry tomatoes', '250 g'),
  ('Bananas', '4'),
  ('Strawberries', null),
];

void main() {
  setUpAll(() async {
    VisibilityDetectorController.instance.updateInterval = Duration.zero;
    await loadAppFonts();
    final bytes = File(Platform.environment['EMOJI_FONT']!).readAsBytesSync();
    await (FontLoader(
      'Noto Color Emoji',
    )..addFont(Future.value(ByteData.view(bytes.buffer)))).load();
  });

  testWidgets('Record Snacklist strike', (tester) async {
    final path = Platform.environment['FRAMES']!;
    final frameKey = GlobalKey();
    final isShort = Platform.environment['SHORT'] == '1';
    tester.view
      ..devicePixelRatio = 1
      ..physicalSize = const Size(358, 288);
    addTearDown(tester.view.reset);
    final leaving = LeavingRows();
    addTearDown(leaving.dispose);
    final at = DateTime.utc(2026, 12);
    const category = Category(id: 'produce', name: 'Produce', sortOrder: 1);
    const store = Store(id: 'market', name: 'Farmers market', sortOrder: 1);
    final fixtures = [
      for (final (i, (name, qty)) in groceries.indexed)
        Item(
          id: 'g$i',
          name: name,
          quantity: qty,
          createdAt: at,
          updatedAt: at,
          status: ItemStatus.active,
          storeId: store.id,
          categoryId: category.id,
          sortKey: i.toDouble(),
        ),
    ];
    final rows = <Item>[];
    Future<void> mount(
      Brightness brightness,
      int mask, {
      bool reduce = false,
    }) async {
      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pump();
      rows
        ..clear()
        ..addAll([
          for (final (j, item) in fixtures.indexed)
            if (mask & (1 << j) != 0) item,
        ]);
      await tester.pumpWidget(
        MaterialApp(
          theme: appTheme(brightness),
          debugShowCheckedModeBanner: false,
          localizationsDelegates: appLocalizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          locale: const Locale('en'),
          home: MediaQuery(
            data: MediaQueryData(
              size: const Size(358, 288),
              disableAnimations: reduce,
            ),
            child: RepaintBoundary(
              key: frameKey,
              child: Scaffold(
                body: StatefulBuilder(
                  builder: (context, change) {
                    final block = CategoryBlock(category, [...rows]);
                    return Column(
                      children: [
                        if (rows.isNotEmpty) ...[
                          StoreDivider(
                            section: StoreSection(
                              store: store,
                              blocks: [block],
                            ),
                            folded: false,
                            leaving: leaving,
                            onToggle: () {},
                          ),
                          CategoryDivider(block: block, leaving: leaving),
                          for (final row in rows)
                            ItemRow(
                              key: ValueKey(row.id),
                              item: row,
                              category: category,
                              leaving: leaving,
                              fresh: false,
                              last: row == rows.last,
                              onVisible: (_) {},
                              onTickStart: (_) {},
                              onEdit: (_) {},
                              onDelete: (_) {},
                              onTick: (item) => change(() => rows.remove(item)),
                            ),
                        ],
                      ],
                    );
                  },
                ),
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
    }

    Future<void> save(String key) async {
      final node =
          frameKey.currentContext!.findRenderObject()! as RenderRepaintBoundary;
      final image = node.toImageSync(pixelRatio: 3);
      await tester.runAsync(() async {
        final data = await image.toByteData(format: ui.ImageByteFormat.png);
        File('$path/$key.png').writeAsBytesSync(data!.buffer.asUint8List());
        image.dispose();
      });
    }

    expect(HlDuration.short.inMilliseconds, 180);
    expect(rowLeaveDuration.inMilliseconds, 440);
    for (final brightness in [Brightness.light, Brightness.dark]) {
      final mode = brightness.name;
      Directory('$path/$mode').createSync(recursive: true);
      await mount(brightness, 15, reduce: true);
      await tester.tap(find.byKey(const ValueKey('g1')));
      await tester.pump();
      await save('$mode/reduced');
      await tester.pump(HlDuration.medium);
      await tester.pumpAndSettle();
      expect(rows.length, 3);
      for (final mask in [15, 13, 9, 8, 1, 2, 3, 4, 5, 6, 7, 10, 11, 12, 14]) {
        for (final index in [1, 2, 0, 3]) {
          if (mask & (1 << index) == 0) continue;
          if (isShort && (mask != 15 || index != 1)) continue;
          await mount(brightness, mask);
          final stem = '$mode/$mask-$index';
          final prior = rows.length;
          final target = find.byKey(ValueKey('g$index'));
          expect(
            tester.getRect(target).top,
            84 + 48 * rows.indexOf(fixtures[index]),
          );
          await save('$mode/$mask');
          await tester.tap(target);
          await tester.pump();
          var t = 0;
          for (var frame = 1; frame <= 27; frame++) {
            final next = (frame * 1000000 / 60).round();
            await tester.pump(Duration(microseconds: next - t));
            t = next;
            if (frame <= 10) {
              final line = tester
                  .widgetList<CustomPaint>(
                    find.descendant(
                      of: target,
                      matching: find.byType(CustomPaint),
                    ),
                  )
                  .map((p) => p.foregroundPainter)
                  .whereType<StrikePainter>()
                  .single;
              if (mask == 15 && index == 1 && brightness == Brightness.light) {
                print('frame $frame at $t us, line ${line.progress}');
              }
            }
            await save('$stem-$frame');
          }
          await tester.pumpAndSettle();
          expect(rows.length, prior - 1);
          await save('$mode/${mask ^ (1 << index)}');
          print('Recorded $stem');
        }
      }
    }
  }, timeout: const Timeout(Duration(minutes: 5)));
}
