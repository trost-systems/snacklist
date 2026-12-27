// Job 401 (Peter HP2): the users' builds carry exactly the flags whose
// rollout is full in releases/flags.json. With those, the app shows no
// Verlauf, no prices, no totals and no trip mode.
import 'dart:convert';
import 'dart:io';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/language.dart';
import 'package:family_groceries/design/look.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:visibility_detector/visibility_detector.dart';

import '../design/shell_harness.dart' show shellItem;
import '../list/fake_repository.dart';
import '../list/item_targets.dart';
import '../more/more_harness.dart';

const _offForUsers = {
  'grocery-log',
  'prices-and-trip-total',
  'trip-mode',
  'total-priced-only',
};

/// The keys `releases/flags.json` rolls out in full: what users' builds get.
Set<String> _usersFlags() {
  final json = jsonDecode(
    File('../releases/flags.json').readAsStringSync(),
  ) as Map<String, Object?>;
  final flags = json['flags']! as Map<String, Object?>;
  return {
    for (final MapEntry(:key, :value) in flags.entries)
      if ((value! as Map<String, Object?>)['rollout'] == 'full') key,
  };
}

void _groceries(FakeRepository repo) {
  for (final item in [
    shellItem('1', 'Zahnpasta', 'dm', 'other'),
    shellItem('2', 'Bananen', 'lidl', 'produce', quantity: '6×'),
    shellItem('3', 'Vollmilch', 'lidl', 'chilled'),
    shellItem('4', 'Butter', 'lidl', 'chilled'),
  ]) {
    repo.rows[item.id] = item;
  }
}

Finder _key(String k) => find.byKey(ValueKey(k));

Finder _keyPrefix(String prefix) => find.byWidgetPredicate(
  (w) => switch (w.key) {
    ValueKey<String>(:final value) => value.startsWith(prefix),
    _ => false,
  },
);

/// What the app shows of Verlauf, prices, totals and trip mode with [flags]
/// in [lang], each piece seen or not.
Future<Map<String, bool>> _seen(
  WidgetTester tester,
  String lang,
  Set<String> flags,
) async {
  final app = await pumpMore(
    tester,
    location: listPath,
    app: true,
    language: AppLanguage.byCode(lang),
    flags: flags,
    seed: _groceries,
  );
  bool shown(Finder finder) => finder.evaluate().isNotEmpty;
  final seen = <String, bool>{
    'Verlauf tab': shown(_key('tab-history')),
    'price chip': shown(_keyPrefix('price-chip-')),
    'summary block': shown(_key('summary-block')),
    'total bar': shown(_key('total-bar')),
    'total amount': shown(_key('total-amount')),
    'store subtotal': shown(_keyPrefix('subtotal-')),
  };

  for (final path in [historyPath, '/trip/old', '/history/trip/old']) {
    app.router.go(path);
    await tester.pumpAndSettle();
    expect(app.router.state.uri.path, listPath, reason: path);
  }
  app.router.go(morePath);
  await tester.pumpAndSettle();
  seen['start shopping'] = shown(_key('more-start-trip'));
  app.router.go(listPath);
  await tester.pumpAndSettle();

  await tester.tap(checkboxForItem('Bananen'));
  await tester.pump(const Duration(milliseconds: 500));
  await tester.pumpAndSettle();
  seen['trip question'] = shown(_key('trip-ask-yes'));
  seen['trip strip'] = shown(_key('trip-strip'));
  return seen;
}

void main() {
  final users = _usersFlags();

  setUpAll(fakeSupabase);
  setUp(() {
    VisibilityDetectorController.instance.updateInterval = Duration.zero;
    appLook = users.contains(redesignRd1Flag) ? Look.soft : Look.hex;
  });
  tearDown(() => appLook = Look.hex);

  test("users' builds leave grocery-log, prices, trip mode and TE1 off", () {
    expect(users.intersection(_offForUsers), isEmpty);
    expect(users, contains(listDeclutterFlag));
  });

  for (final lang in ['de', 'en']) {
    testWidgets("$lang: users' flags show no Verlauf, prices, totals or "
        'trip mode', (tester) async {
      final seen = await _seen(tester, lang, users);
      expect(seen, {for (final piece in seen.keys) piece: false});
    });

    testWidgets(
      '$lang: cached flags cannot restore retired shopping features',
      (tester) async {
        final seen = await _seen(tester, lang, {...users, ..._offForUsers});
        expect(seen, {for (final piece in seen.keys) piece: false});
      },
    );
  }
}
