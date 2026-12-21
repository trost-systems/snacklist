import 'package:family_groceries/design/product_art.g.dart';
import 'package:family_groceries/design/product_index.dart';
import 'package:material_ui/material_ui.dart';

export 'package:family_groceries/design/product_index.dart';

/// Paint just the selected 32-point tile. The ImageCache shares each
/// decoded sheet across rows. The name beside it carries the semantics.
class const MarketProduct(
  final String name, {
  final bool draft = false,
  super.key,
}) extends StatelessWidget {
  static const _size = 32.0;

  @override
  Widget build(BuildContext context) => SizedBox.square(
    dimension: _size,
    child: FutureBuilder<ProductIndex>(
      future: ProductIndex.load(DefaultAssetBundle.of(context)),
      builder: (context, result) {
        final index = result.data;
        if (index == null && !result.hasError && !draft) {
          return const SizedBox.shrink();
        }
        final id = index?.assetFor(name);
        if (index?.tiles[id] case (final sheet, final rows, final slot)) {
          final left = (slot % productColumns) * _size;
          final top = (slot ~/ productColumns) * _size;
          return Stack(
            children: [
              Positioned(
                left: -left,
                top: -top,
                width: productColumns * _size,
                height: rows * _size,
                child: Image.asset(
                  'assets/market/goods-$sheet.webp',
                  excludeFromSemantics: true,
                  errorBuilder: (_, _, _) => Stack(
                    children: [
                      Positioned(
                        left: left,
                        top: top,
                        child: const SizedBox.square(
                          dimension: _size,
                          child: Icon(Icons.shopping_bag_outlined),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          );
        }
        // A partial search like “toot” is an edit in progress.
        if (draft) {
          return const Icon(Icons.edit_outlined, size: 23);
        }
        return Image.asset(
          'assets/market/bag.png',
          excludeFromSemantics: true,
          errorBuilder: (_, _, _) => const Icon(Icons.shopping_bag_outlined),
        );
      },
    ),
  );
}
