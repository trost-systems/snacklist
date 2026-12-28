import 'package:family_groceries/core/device_cache.dart';
import 'package:family_groceries/design/market.g.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

/// The palette is stored on the device. Choosing a colour
/// never mutates the shared list or changes anyone else's view of it.
class MarketPreference(final DeviceCache _cache) extends Cubit<MarketPalette> {
  this : super(MarketPalette.pickle) {
    _queue = _restore();
  }

  static MarketPalette of(BuildContext context) =>
      context.watch<MarketPreference?>()?.state ?? MarketPalette.pickle;

  /// Capture the current appearance before pushing a route from a callback.
  static MarketPalette read(BuildContext context) =>
      context.read<MarketPreference?>()?.state ?? MarketPalette.pickle;

  late Future<void> _queue;
  var _saved = MarketPalette.pickle;
  var _revision = 0;

  Future<void> _restore() async {
    final name = await _cache.listTheme();
    _saved = MarketPalette.values.firstWhere(
      (palette) => palette.name == name,
      orElse: () => MarketPalette.pickle,
    );
    if (!isClosed && _revision == 0 && state != _saved) {
      emit(_saved);
    }
  }

  /// Update immediately. Serialize writes so several quick choices persist
  /// in order. Only a failure of the latest choice can revert or show a notice.
  Future<bool> pick(MarketPalette palette) async {
    if (isClosed) {
      return true;
    }
    final revision = ++_revision;
    emit(palette);
    var ok = true;
    _queue = _queue.then((_) async {
      try {
        await _cache.saveListTheme(palette.name);
        _saved = palette;
      } on Object {
        if (!isClosed && revision == _revision) {
          emit(_saved);
          ok = false;
        }
      }
    });
    await _queue;
    return ok;
  }
}
