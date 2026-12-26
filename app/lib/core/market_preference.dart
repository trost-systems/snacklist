import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/device_cache.dart';
import 'package:family_groceries/design/market.g.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

/// Lazily loaded on devices that can see the Market list. Choosing a colour
/// never mutates the shared list or changes anyone else's view of it.
class MarketPreference(final DeviceCache _cache) extends Cubit<MarketPalette> {
  this : super(MarketPalette.pickle) {
    _queue = _restore();
  }

  /// The list and the signed-in navigation share one opt-in boundary.
  /// Keep the preference lazy when the preview is off.
  static MarketPalette? previewOf(BuildContext context) =>
      context.select<Flags?, bool>(marketEnabled)
      ? context.watch<MarketPreference?>()?.state ?? MarketPalette.pickle
      : null;

  /// Capture the current appearance before pushing a route from a callback.
  /// A build method should use [previewOf] to follow later changes.
  static MarketPalette? readPreview(BuildContext context) =>
      marketEnabled(context.read<Flags?>())
      ? context.read<MarketPreference?>()?.state ?? MarketPalette.pickle
      : null;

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
