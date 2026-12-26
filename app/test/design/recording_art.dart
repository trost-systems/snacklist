import 'dart:convert';
import 'dart:io';

import 'package:crypto/crypto.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/product_art.g.dart';
import 'package:family_groceries/list/add_sheet/market_suggestion.dart';
import 'package:family_groceries/list/list_view/item_row.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

// Film inventories also cover off-screen and spoken items, even if a
// sampled screen has no MarketProduct mounted yet.
final recordingIndex = ProductIndex.parse(
  File(productIndexFile).readAsStringSync(),
);

/// Warm the sheets in the shooting list before the first timed interaction.
/// Product changes in a future film should extend this list or pass extras.
Future<void> loadRecordingArt(
  BuildContext context, [
  List<String> extra = const [],
]) async {
  final sheets = <String>{};
  for (final name in ['Olive oil', ...extra]) {
    final id = recordingIndex.assetFor(name);
    if (recordingIndex.tiles[id] case (final sheet, _, _)) {
      sheets.add(sheet);
    } else {
      fail('Shooting list needs product art for “$name”');
    }
  }
  for (final file in sheets) {
    await precacheImage(AssetImage('assets/market/goods-$file.webp'), context);
  }
}

/// One missing drawing blocks the frame, even when the item uses a photo
/// or large text hides its image. A typed prefix is not a saved product.
Set<String> checkRecordingArt(
  String frame, {
  Map<String, String> withNotes = const {},
}) {
  final products = <String>{};
  String require(String name) {
    // Never infer that a second word after a comma is just a note.
    // The shot list can explicitly pair a detailed line with its title.
    final exact = withNotes[name] ?? name;
    final id = recordingIndex.assetFor(exact, allowDetails: false);
    if (id == null ||
        !recordingIndex.tiles.containsKey(id) ||
        (exact != name &&
            (!name.startsWith('$exact, ') ||
                recordingIndex.assetFor(name) != id))) {
      fail('$frame needs a dedicated illustration for “$name”');
    }
    products.add(id);
    return id;
  }

  for (final e in find.byType(ItemRow).evaluate()) {
    require((e.widget as ItemRow).item.name);
  }
  for (final e in find.byType(MarketSuggestion).evaluate()) {
    final option = e.widget as MarketSuggestion;
    if (!option.draft) {
      require(option.entry.name);
    }
  }
  for (final e in find.byType(MarketProduct).evaluate()) {
    final product = e.widget as MarketProduct;
    if (product.draft && recordingIndex.assetFor(product.name) == null) {
      continue;
    }
    final id = require(product.name);
    final (sheet, _, slot) = recordingIndex.tiles[id]!;
    final root = find.byElementPredicate((candidate) => candidate == e);
    final expected = find.descendant(
      of: root,
      matching: find.byWidgetPredicate(
        (widget) =>
            widget is Image &&
            widget.image is AssetImage &&
            (widget.image as AssetImage).assetName ==
                'assets/market/goods-$sheet.webp',
      ),
    );
    final crop = find.descendant(
      of: root,
      matching: find.byWidgetPredicate(
        (widget) =>
            widget is Positioned &&
            widget.left == -(slot % productColumns) * 32.0 &&
            widget.top == -(slot ~/ productColumns) * 32.0,
      ),
    );
    if (expected.evaluate().length != 1 || crop.evaluate().length != 1) {
      fail('$frame shows the wrong art for “${product.name}”. Expected $id.');
    }
    final image = find.descendant(
      of: expected,
      matching: find.byType(RawImage),
    );
    if (image.evaluate().length != 1 ||
        (image.evaluate().single.widget as RawImage).image == null) {
      fail(
        '$frame has no pixels for “${product.name}”. '
        'Preload its sheet in loadRecordingArt.',
      );
    }
  }
  return products;
}

final _sheets = <String, String>{};

String _sheetHash(String id) {
  final (sheet, _, _) = recordingIndex.tiles[id]!;
  return _sheets.putIfAbsent(sheet, () {
    final path = 'assets/market/goods-$sheet.webp';
    return sha256.convert(File(path).readAsBytesSync()).toString();
  });
}

/// Prove which art was checked for these exact pixels. This is a local
/// production note for test fixtures. It contains no entered text or names.
void recordProducts(File frame, Set<String> products) {
  final dir = Directory('${frame.parent.path}/.products')
    ..createSync(recursive: true);
  final name = frame.uri.pathSegments.last;
  File('${dir.path}/$name.json').writeAsStringSync(
    jsonEncode({
      'frame': sha256.convert(frame.readAsBytesSync()).toString(),
      'products': {for (final id in products) id: _sheetHash(id)},
    }),
  );
}
