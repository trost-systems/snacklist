import 'dart:async';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/notices.dart';
import 'package:family_groceries/design/group_card.dart';
import 'package:family_groceries/design/hex_switch.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_selection.dart';
import 'package:family_groceries/design/section_label.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

/// The user's preference for learning the order from their ticks.
@immutable
class const TripDetection({required final bool on}) {
  /// Throws a [FormatException] for an answer of another shape.
  factory fromJson(Object? json) {
    if (json case {'on': final bool on}) {
      return TripDetection(on: on);
    }
    throw FormatException('my_trip_detection: unexpected answer', json);
  }
}

/// Trip detection's door to the backend. A failure throws.
abstract interface class TripDetectionRepository() {
  Future<TripDetection> fetch();

  /// `set_trip_detection`: off forgets the person's unfrozen detected trips.
  Future<void> setOn({required bool on});
}

class SupabaseTripDetection(final SupabaseClient _client)
    implements TripDetectionRepository {
  @override
  Future<TripDetection> fetch() async =>
      TripDetection.fromJson(await _client.rpc<Object?>('my_trip_detection'));

  @override
  Future<void> setOn({required bool on}) async {
    await _client.rpc<void>('set_trip_detection', params: {'p_on': on});
  }
}

/// What the person's trip detection is; null until the server answered.
class TripDetectionCubit(
  /// Looked up at the first call: with the flag off none is made.
  final TripDetectionRepository Function() _find, {

  /// The `learned-order` flag: off, nothing is read.
  required final bool Function() enabled,
}) extends Cubit<TripDetection?> {
  this : super(null);

  late final _repo = _find();

  /// Counts [setOn]s: a read that started before the last one answers
  /// from before it.
  var _switches = 0;

  /// Reads it again; a failure keeps what is known.
  Future<void> refresh() async {
    if (!enabled()) {
      return;
    }
    final switches = _switches;
    try {
      final detection = await _repo.fetch();
      if (!isClosed && switches == _switches) {
        emit(detection);
      }
    } on Object {
      return;
    }
  }

  /// The settings switch: shown at once, back as it was when the server
  /// did not take it. Whether it did.
  Future<bool> setOn({required bool on}) async {
    final before = state;
    if (before == null) {
      return false;
    }
    _switches++;
    emit(TripDetection(on: on));
    try {
      await _repo.setOn(on: on);
      return true;
    } on Object {
      if (!isClosed) {
        emit(before);
      }
      return false;
    }
  }
}

/// Einstellungen' section with the switch „Einkäufe aus meinen Häkchen
/// erkennen“ (job 352): with the `learned-order` flag, once the server told
/// whether it is on. Still unknown when it opens (the start's read failed),
/// it asks once more.
class const DetectTripsSettings({super.key}) extends StatefulWidget {
  @override
  State<DetectTripsSettings> createState() => _DetectTripsSettingsState();
}

class _DetectTripsSettingsState() extends State<DetectTripsSettings> {
  var _asked = false;

  Future<void> _set(TripDetectionCubit detection, {required bool on}) async {
    final notices = Notices.of(context);
    final failed = AppLocalizations.of(context).catalogSaveFailed;
    if (!await detection.setOn(on: on)) {
      notices.showSnackBar(SnackBar(content: Text(failed)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final t = SnacklistColors.of(Theme.of(context).brightness);
    final flag = context.select<Flags?, bool>(
      (flags) => flags?.isOn(learnedOrderFlag) ?? false,
    );
    final detection = context.watch<TripDetectionCubit?>();
    final on = detection?.state?.on;
    if (!flag || detection == null || on == null) {
      if (flag && detection != null && !_asked) {
        _asked = true;
        unawaited(detection.refresh());
      }
      return const SizedBox.shrink();
    }
    if (activeMarketColors(context) != null) {
      return MarketPreferenceToggle(
        controlKey: const ValueKey('settings-detect-trips'),
        section: l10n.settingsTrips,
        label: l10n.detectTrips,
        value: on,
        onChanged: (on) => unawaited(_set(detection, on: on)),
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        HlSectionLabel(
          l10n.settingsTrips,
          padding: const EdgeInsets.fromLTRB(20, HlSpace.s5, 20, 0),
        ),
        HlGroup(
          top: HlSpace.s2,
          children: [
            HexSwitchTile(
              key: const ValueKey('settings-detect-trips'),
              leading: HlRowHex(Icons.route_outlined, face: t.surfaceSunken),
              title: Text(l10n.detectTrips),
              value: on,
              onChanged: (on) => unawaited(_set(detection, on: on)),
            ),
          ],
        ),
      ],
    );
  }
}
