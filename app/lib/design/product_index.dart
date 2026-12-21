import 'dart:convert';

import 'package:family_groceries/design/product_art.g.dart';
import 'package:flutter/services.dart';

final _space = RegExp(productSeparator, unicode: true);
final _alternatives = RegExp(productAlternatives, unicode: true);
final _amount = RegExp(productQuantity, unicode: true);
final _sizeSuffix = RegExp(productPackSize, unicode: true);

/// Read the index on first use. CachingAssetBundle shares both the pending
/// request and the parsed result across rows. The ordinary list and app
/// startup never have to load or compile the bilingual dictionary.
final class ProductIndex._(
  final Map<String, String> names,
  final Map<String, (String, int, int)> tiles,
) {
  factory parse(String source) {
    final names = <String, String>{};
    final tiles = <String, (String, int, int)>{};
    for (final line in source.split('\n')) {
      if (line.isEmpty) {
        continue;
      }
      final fields = line.split('\t');
      if (fields.length < 5) {
        throw const FormatException('Incomplete drawing');
      }
      final id = fields.first;
      tiles[id] = (fields[1], int.parse(fields[2]), int.parse(fields[3]));
      for (var i = 4; i < fields.length; i++) {
        names[fields[i]] = id;
      }
    }
    if (names.length != productNameCount || tiles.length != productCount) {
      throw const FormatException('Incomplete product index');
    }
    return ProductIndex._(names, tiles);
  }

  static Future<ProductIndex> load(AssetBundle bundle) =>
      bundle.loadStructuredBinaryData(
        productIndexFile,
        (bytes) =>
            ProductIndex.parse(utf8.decode(Uint8List.sublistView(bytes))),
      );

  String? _productFor(String key) {
    final bare = key.replaceFirst(_amount, '');
    return names[key] ??
        names[bare] ??
        names[bare.replaceFirst(_sizeSuffix, '')];
  }

  /// Illustrations describe a product visually. Never use them for
  /// matching items, managing duplicates or choosing onboarding outcomes.
  /// Use an exact name for art handoffs and filming. For everyday list
  /// display we can also recognise a name followed by a comma and a note.
  String? assetFor(String name, {bool allowDetails = true}) {
    final key = name
        .trim()
        .toLowerCase()
        .replaceAll('a\u0308', 'ae')
        .replaceAll('o\u0308', 'oe')
        .replaceAll('u\u0308', 'ue')
        .replaceAll('ä', 'ae')
        .replaceAll('ö', 'oe')
        .replaceAll('ü', 'ue')
        .replaceAll('ß', 'ss')
        .replaceAll(_space, ' ');
    final exact = _productFor(key);
    if (exact != null || !allowDetails || !key.contains(', ')) {
      return exact;
    }
    // A detail after the name can be a note. Don't let one drawing
    // represent two known items, or split a comma in a decimal amount.
    final parts = key.split(', ');
    for (final note in parts.skip(1)) {
      if (_productFor(note) != null ||
          note.split(_alternatives).any((part) => _productFor(part) != null)) {
        return null;
      }
    }
    return _productFor(parts.first);
  }
}
