import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

/// The app is a path dependency here. Resolve its original art through
/// Flutter's package namespace so the catalogue needs no second copy.
class MarketAppArt() extends CachingAssetBundle {
  @override
  Future<ByteData> load(String key) => rootBundle.load(
    key.startsWith('assets/market/') && key != 'assets/market/moru-sample.webp'
        ? 'packages/family_groceries/$key'
        : key,
  );
}

final _marketArt = MarketAppArt();

Widget withMarketArt(BuildContext context, Widget? child) => DefaultAssetBundle(
  bundle: _marketArt,
  child: child ?? const SizedBox.shrink(),
);
