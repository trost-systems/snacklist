import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/product_art.g.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'recording_art.dart';

class _Bundle() extends CachingAssetBundle {
  final index = Completer<ByteData>();
  var reads = 0;
  var missingSheet = false;

  @override
  Future<ByteData> load(String key) {
    if (key == productIndexFile) {
      reads++;
      return index.future;
    }
    if (missingSheet && key.contains('goods-')) {
      return Future.error(StateError('Missing $key'));
    }
    return rootBundle.load(key);
  }
}

ByteData _data(String source) => ByteData.sublistView(utf8.encode(source));

Widget _rows(_Bundle bundle, List<String> names) => MaterialApp(
  home: DefaultAssetBundle(
    bundle: bundle,
    child: Row(children: [for (final name in names) MarketProduct(name)]),
  ),
);

void main() {
  test('Video names keep the store, cut and packaging distinctions', () {
    for (final (label, drawing) in const [
      ('Schlosserhammer', 'engineer-hammer'),
      ('Garden fork', 'garden-fork'),
      ('Dog chew', 'dog-chew'),
      ('2 × Hass avocados', 'avocado'),
      ('Organic baby spinach', 'baby-spinach'),
      ('Chicken thigh', 'chicken-thighs'),
      ('Chicken drumsticks', 'drumsticks'),
      ('Schweinerippchen', 'ribs'),
      ('Beef rib cuts', 'beef-ribs'),
      ('Lachs', 'salmon'),
      ('Canned salmon', 'canned-salmon'),
      ('Dosensuppe', 'canned-soup'),
      ('Suppe', 'soup'),
      ('Käse am Stück', 'block-cheese'),
      ('TK-Erdbeeren', 'frozen-strawberries'),
      ('Erdbeeren', 'strawberry'),
      ('3x Dosenbirnen', 'canned-pears'),
    ]) {
      expect(
        recordingIndex.assetFor(label, allowDetails: false),
        drawing,
        reason: label,
      );
    }
    for (final label in [
      'Zahnpflege für Hunde',
      'Pet dental care',
      'Frozen corn or peas',
    ]) {
      expect(recordingIndex.assetFor(label), isNull, reason: label);
    }
  });

  testWidgets('Only illustrated rows load the index and they share one read', (
    tester,
  ) async {
    final bundle = _Bundle();
    await tester.pumpWidget(_rows(bundle, []));
    expect(bundle.reads, 0);
    await tester.pumpWidget(_rows(bundle, ['Salt', 'Milk']));
    expect(bundle.reads, 1);
    final first = find.byType(MarketProduct).first;
    expect(tester.getSize(first), const Size.square(32));
    expect(find.byType(Image), findsNothing);
    // A rename during loading must never display the first product.
    await tester.pumpWidget(_rows(bundle, ['Olive oil']));
    bundle.index.complete(_data(File(productIndexFile).readAsStringSync()));
    await tester.pumpAndSettle();
    expect(tester.getSize(first), const Size.square(32));
    final (sheet, _, _) = recordingIndex.tiles['oil']!;
    final image = tester.widget<Image>(find.byType(Image));
    expect(
      (image.image as AssetImage).assetName,
      'assets/market/goods-$sheet.webp',
    );
    await tester.pumpWidget(_rows(bundle, ['Salt', 'Eggs', 'Bread']));
    expect(find.byType(Image), findsNWidgets(3));
    expect(bundle.reads, 1);
  });

  testWidgets(
    'An incomplete index preserves space and fails the filming check',
    (tester) async {
      final bundle = _Bundle();
      await tester.pumpWidget(_rows(bundle, ['Bananas']));
      bundle.index.complete(_data('partial download'));
      await tester.pumpAndSettle();
      expect(tester.getSize(find.byType(MarketProduct)), const Size.square(32));
      final image = tester.widget<Image>(find.byType(Image));
      expect((image.image as AssetImage).assetName, 'assets/market/bag.png');
      expect(() => checkRecordingArt('fallback'), throwsA(isA<TestFailure>()));
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets('Missing images leave a visible bag at the correct offset', (
    tester,
  ) async {
    final bundle = _Bundle()..missingSheet = true;
    await tester.pumpWidget(_rows(bundle, ['Olive oil']));
    bundle.index.complete(_data(File(productIndexFile).readAsStringSync()));
    await tester.pumpAndSettle();
    expect(
      tester.getCenter(find.byIcon(Icons.shopping_bag_outlined)),
      tester.getCenter(find.byType(MarketProduct)),
    );
    expect(() => checkRecordingArt('missing'), throwsA(isA<TestFailure>()));
    expect(tester.takeException(), isNull);
  });
}
