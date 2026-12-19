import 'dart:async';

import 'package:family_groceries/core/localizations.dart';
import 'package:family_groceries/core/network.dart';
import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/more/app_update.dart';
import 'package:family_groceries/more/store_updates.dart';
import 'package:family_groceries/shell/update_gate.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../../test_driver/update_gate_probe.dart' show recoveryPolicy;

const _versions = [
  {'version': '1.0.4', 'build': 1701, 'date': '2026-12-17'},
  {'version': '1.0.5', 'build': 1800, 'date': '2027-01-01'},
  {'version': '1.0.6', 'build': 1900, 'date': '2027-03-31'},
];
const _policy = {'schema': 1, 'paused': false, 'versions': _versions};
const _required = (update: StoreVersion('1.0.6'), mandatory: true);

class _Network(final Stream<Network> events) implements NetworkWatch {
  @override
  Stream<Network> watch() => events;
}

Widget _gate(StoreUpdates updates, {NetworkWatch? network, Key? childKey}) =>
    MaterialApp(
      theme: appTheme(Brightness.light),
      locale: const Locale('en'),
      localizationsDelegates: appLocalizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: UpdateGate(
        updates: updates,
        network: network,
        child: SizedBox(key: childKey),
      ),
    );

void main() {
  test('90 full days from a replacement, ignoring the age of the install', () {
    final end = DateTime.utc(2027, 4, 2);
    StoreOffer? at(DateTime time, int installed) =>
        storeOffer(installed: installed, served: time, policy: _policy);
    final recent = at(end.subtract(const Duration(seconds: 1)), 1701);
    expect(recent?.mandatory, isFalse);
    expect(recent?.update.version, '1.0.6');
    expect(at(end, 1701)?.mandatory, isTrue);
    expect(at(end, 1800)?.mandatory, isFalse);
    expect(at(end, 1900), isNull);
    expect(at(end, 1901), isNull);
  });

  test('pause, unrecognized or invalid evidence never force an update', () {
    for (final data in [
      <String, Object?>{},
      {..._policy, 'paused': true},
      {..._policy, 'schema': 2},
      {..._policy, 'versions': _versions.reversed.toList()},
      {
        ..._policy,
        'versions': [..._versions, 'malformed'],
      },
      {
        ..._policy,
        'versions': [
          {'version': '1.2.3', 'build': 1910, 'date': '2027-02-31'},
        ],
      },
    ]) {
      expect(
        storeOffer(installed: 1701, served: DateTime.utc(2028), policy: data),
        isNull,
      );
    }
    expect(
      storeOffer(installed: 1701, served: DateTime.utc(2026), policy: _policy),
      isNull,
    );
  });

  test('a failed check or unsynced edits keep lists available', () async {
    var pending = true;
    var reachable = true;
    final service = StoreUpdates(
      hasPending: () async => pending,
      read: (_) async => reachable ? _required : throw StateError('offline'),
    );
    expect(await service.refresh(), isFalse);
    expect(await service.available(), _required.update);
    pending = false;
    expect(await service.refresh(), isTrue);
    reachable = false;
    expect(await service.refresh(), isFalse);
    expect(await service.available(), isNull);
  });

  testWidgets('a permission dialog cannot consume the native probe retry', (
    tester,
  ) async {
    final triggers = <StoreUpdateTrigger>[];
    final probe = recoveryPolicy();
    final policy = StoreUpdates(
      read: (trigger) {
        triggers.add(trigger);
        return probe(trigger);
      },
      hasPending: () async => false,
    );
    await tester.pumpWidget(_gate(policy));
    await tester.pumpAndSettle();
    expect(find.text('Update Snacklist'), findsOneWidget);
    tester.binding
      ..handleAppLifecycleStateChanged(AppLifecycleState.inactive)
      ..handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await tester.pumpAndSettle();
    expect(find.text('Try again'), findsOneWidget);
    expect(triggers, [
      StoreUpdateTrigger.automatic,
      StoreUpdateTrigger.automatic,
    ]);
    await tester.tap(find.text('Try again'));
    await tester.pumpAndSettle();
    expect(triggers.last, StoreUpdateTrigger.retry);
    expect(find.text('Update Snacklist'), findsNothing);
    expect(await policy.refresh(), isFalse);
  });

  testWidgets(
    'a delayed reply cannot lock an offline shopper, retries preserve the list',
    (tester) async {
      tester.view.physicalSize = const Size(358, 610);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      final stream = StreamController<Network>();
      addTearDown(stream.close);
      var launches = 0;
      final request = Completer<StoreOffer?>();
      var paused = false;
      final policy = StoreUpdates(
        read: (_) async => paused ? null : await request.future,
        hasPending: () async => false,
        open: () async {
          launches++;
          return false;
        },
      );
      final key = GlobalKey();
      await tester.pumpWidget(
        _gate(policy, network: _Network(stream.stream), childKey: key),
      );
      final original = key.currentContext;
      stream.add(Network.down);
      request.complete(_required);
      await tester.pumpAndSettle();
      expect(find.byKey(key), findsOneWidget);
      stream.add(Network.up);
      await tester.pumpAndSettle();
      expect(find.byKey(key), findsNothing);
      expect(find.text('Update Snacklist'), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey('update-store')));
      await tester.pumpAndSettle();
      expect(launches, 1);
      expect(find.byType(OutlinedButton), findsOneWidget);
      await tester.ensureVisible(find.text('Try again'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Try again'));
      await tester.pumpAndSettle();
      expect(find.text('Update Snacklist'), findsOneWidget);
      expect(find.byKey(key), findsNothing);
      paused = true;
      await tester.tap(find.text('Try again'));
      await tester.pumpAndSettle();
      expect(find.byKey(key), findsOneWidget);
      expect(key.currentContext, same(original));
      expect(tester.takeException(), isNull);
    },
  );
}
