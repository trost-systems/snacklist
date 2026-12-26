import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/product_art.g.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'recording_art.dart';

void main() {
  test('Every product has a unique, addressable illustration', () {
    final used = <(String, int)>{};
    expect(
      recordingIndex.names.values.toSet(),
      recordingIndex.tiles.keys.toSet(),
    );
    for (final (sheet, rows, position) in recordingIndex.tiles.values) {
      expect(used.add((sheet, position)), isTrue);
      expect(position, inInclusiveRange(0, productColumns * rows - 1));
    }
    for (final name in recordingIndex.names.keys) {
      expect(
        recordingIndex.assetFor(name),
        recordingIndex.names[name],
        reason: name,
      );
    }
    expect(recordingIndex.tiles.containsKey('bag'), isFalse);
  });

  testWidgets(
    'A typed prefix can be filmed. A missing product stops the take',
    (tester) async {
      const field = MarketProduct('toot', draft: true);
      await tester.pumpWidget(const MaterialApp(home: field));
      expect(find.byIcon(Icons.edit_outlined), findsOneWidget);
      checkRecordingArt('in progress');
      await tester.pumpWidget(const MaterialApp(home: MarketProduct('toot')));
      expect(
        () => checkRecordingArt('take 7'),
        throwsA(
          isA<TestFailure>().having(
            (e) => e.message,
            'message',
            contains('take 7 needs a dedicated illustration'),
          ),
        ),
      );
    },
  );

  testWidgets('A detailed shoot needs a matching title and current pixels', (
    tester,
  ) async {
    const detailed = 'Olive oil, small bottle';
    await tester.pumpWidget(
      const MaterialApp(home: Center(child: MarketProduct(detailed))),
    );
    final widget = find.byType(MarketProduct);
    final context = tester.element(widget);
    await tester.runAsync(() => loadRecordingArt(context));
    await tester.pumpAndSettle();
    expect(() => checkRecordingArt('unplanned'), throwsA(isA<TestFailure>()));
    expect(
      () =>
          checkRecordingArt('wrong title', withNotes: const {detailed: 'Milk'}),
      throwsA(isA<TestFailure>()),
    );
    expect(
      checkRecordingArt('detail', withNotes: const {detailed: 'Olive oil'}),
      {'oil'},
    );
    const pair = 'Olive oil, 3 apples';
    await tester.pumpWidget(
      const MaterialApp(home: Center(child: MarketProduct(pair))),
    );
    expect(
      () =>
          checkRecordingArt('two items', withNotes: const {pair: 'Olive oil'}),
      throwsA(isA<TestFailure>()),
    );
  });

  testWidgets('The visible cells load at row size across multiple sheets', (
    tester,
  ) async {
    const names = ['Toothbrush', 'Garlic', 'Lemons', 'Brokkoli', 'Minze'];
    await tester.pumpWidget(
      MaterialApp(
        home: Center(
          child: Row(children: [for (final name in names) MarketProduct(name)]),
        ),
      ),
    );
    final products = find.byType(MarketProduct);
    final context = tester.element(products.first);
    await tester.runAsync(() => loadRecordingArt(context, names));
    await tester.pumpAndSettle();
    checkRecordingArt('film');
    for (var i = 0; i < names.length; i++) {
      expect(tester.getSize(products.at(i)), const Size.square(32));
      final findTile = find.descendant(
        of: products.at(i),
        matching: find.byType(Image),
      );
      final image = tester.widget<Image>(findTile);
      expect(image.excludeFromSemantics, isTrue);
      final id = recordingIndex.assetFor(names[i]);
      final (sheet, _, slot) = recordingIndex.tiles[id]!;
      expect(
        (image.image as AssetImage).assetName,
        'assets/market/goods-$sheet.webp',
      );
      final origin =
          tester.getTopLeft(products.at(i)) - tester.getTopLeft(findTile);
      expect(
        origin,
        Offset((slot % productColumns) * 32.0, (slot ~/ productColumns) * 32.0),
      );
    }
  });
}
