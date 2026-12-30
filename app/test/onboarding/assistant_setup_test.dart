import 'package:family_groceries/core/environment.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/purchases/purchase_repository.dart';
import 'package:family_groceries/settings/assistant_setup.dart';
import 'package:family_groceries/settings/chatgpt_listing.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/link.dart';

import '../list/list_preview.dart';
import '../more/more_harness.dart';
import '../purchases/fakes.dart';
import 'first_preview.dart';
import 'trip_preview.dart';

Future<TripPreview> _plans(
  WidgetTester tester,
  FakeEntitlementsSource source, {
  bool german = false,
  bool lifetime = false,
  Size size = const Size(358, 780),
  double scale = 1,
  MarketPalette palette = MarketPalette.pickle,
  Brightness brightness = Brightness.light,
}) async {
  final run = await pumpTrip(
    tester,
    items: [if (german) 'Olivenöl' else 'Olive oil'],
    entitlementSource: source,
    locale: Locale(german ? 'de' : 'en'),
    size: size,
    top: size.height < 740 ? 20 : 47,
    bottom: size.height < 740 ? 0 : 34,
    scale: scale,
    palette: palette,
    brightness: brightness,
    reduceMotion: german,
  );
  for (final key in [
    'first-trip-try',
    'first-meal-toast',
    'first-home-eggs',
    'first-trip-next',
    'first-trip-next',
    'first-trip-next',
  ]) {
    await tapFirst(tester, key);
  }
  if (lifetime) {
    await _expose(tester, 'premium-card-lifetime');
    await tapFirst(tester, 'premium-card-lifetime');
  }
  expect(run.store.calls, isEmpty);
  expect(find.byType(AssistantSetupPage), findsNothing);
  return run;
}

Future<void> _expose(WidgetTester tester, String key) async {
  await tester.scrollUntilVisible(
    firstKey(key),
    90,
    scrollable: find
        .descendant(
          of: firstKey('lifetime-screen'),
          matching: find.byType(Scrollable),
        )
        .first,
  );
  await tester.pumpAndSettle();
}

void _confirm(FakeEntitlementsSource source, {bool lifetime = false}) {
  if (lifetime) {
    source.unlockedNow = true;
  } else {
    source.userRows['peter'] = [yearlyRow(from: DateTime.now())];
  }
  source.change();
}

void main() {
  setUpAll(loadListFonts);
  setUpAll(fakeSupabase);
  testWidgets('confirmed monthly purchase opens the same optional setup', (
    tester,
  ) async {
    final source = FakeEntitlementsSource();
    final run = await _plans(tester, source);
    await _expose(tester, 'premium-card-monthly');
    await tapFirst(tester, 'premium-card-monthly');
    await _expose(tester, 'premium-buy-monthly');
    await tester.tap(firstKey('premium-buy-monthly'));
    await tester.pump();
    expect(run.store.calls, ['buy peter monthly']);
    expect(find.byType(AssistantSetupPage), findsNothing);
    source
      ..userRows['peter'] = [monthlyRow(from: DateTime.now())]
      ..change();
    await tester.pumpAndSettle();
    expect(find.byType(AssistantSetupPage), findsOneWidget);
  });

  for (final (name, size, palette, brightness, german, scale) in [
    (
      'pickle',
      const Size(358, 780),
      MarketPalette.pickle,
      Brightness.light,
      false,
      1.0,
    ),
    (
      'berry',
      const Size(358, 780),
      MarketPalette.berry,
      Brightness.dark,
      true,
      1.0,
    ),
    (
      'lemon-en',
      const Size(320, 568),
      MarketPalette.lemon,
      Brightness.light,
      false,
      1.0,
    ),
    (
      'tomato-en',
      const Size(358, 780),
      MarketPalette.tomato,
      Brightness.dark,
      false,
      1.6,
    ),
    (
      'lemon',
      const Size(320, 568),
      MarketPalette.lemon,
      Brightness.light,
      true,
      1.0,
    ),
    (
      'tomato',
      const Size(358, 780),
      MarketPalette.tomato,
      Brightness.dark,
      true,
      1.6,
    ),
  ]) {
    testWidgets('confirmed first purchase leads to optional setup, $name', (
      tester,
    ) async {
      final source = FakeEntitlementsSource();
      final run = await _plans(
        tester,
        source,
        size: size,
        palette: palette,
        brightness: brightness,
        lifetime: german,
        german: german,
        scale: scale,
      );
      final plan = german ? 'lifetime' : 'yearly';
      await _expose(tester, 'premium-buy-$plan');
      await tester.tap(firstKey('premium-buy-$plan'));
      await tester.pump();
      expect(run.store.calls, ['buy peter $plan']);
      expect(find.byType(AssistantSetupPage), findsNothing);
      _confirm(source, lifetime: german);
      await tester.pumpAndSettle();
      expect(find.byType(AssistantSetupPage), findsOneWidget);
      expect(find.byType(Link), findsOneWidget);
      expect(
        tester.widget<Link>(find.byType(Link)).uri.toString(),
        chatgptListingUrl,
      );
      expect(run.repo.rows, hasLength(3));
      await shoot('setup-$name');
      if (scale > 1) {
        expect(firstKey('assistant-open').hitTestable(), findsOneWidget);
        expect(firstKey('assistant-other').hitTestable(), findsOneWidget);
      }
      await tester.tap(firstKey('assistant-other'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 50));
      expect(firstKey('assistant-open'), findsNothing);
      expect(firstKey('assistant-copy'), findsOneWidget);
      await tester.pumpAndSettle();
      expect(find.text(Environment.mcpUrl).hitTestable(), findsOneWidget);
      expect(find.byType(Link), findsNothing);
      await shoot('manual-$name');
      expect(firstKey('assistant-copy').hitTestable(), findsOneWidget);
      if (scale > 1) {
        await tester.ensureVisible(firstKey('assistant-copy'));
        await tester.pumpAndSettle();
        expect(firstKey('assistant-copy').hitTestable(), findsOneWidget);
      }
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(firstKey('assistant-open'), findsOneWidget);
      await tester.tap(find.byType(BackButton).hitTestable());
      await tester.pumpAndSettle();
      expect(run.app.onboarding.offerPaywall, isFalse);
      expect(run.app.onboarding.receipt, isNull);
      expect(run.repo.rows, hasLength(3));
      expect(run.store.calls, ['buy peter $plan']);
      expect(find.byType(AssistantSetupPage), findsNothing);
    });
  }

  for (final complete in [true, false]) {
    testWidgets(
      'the personal row alone cannot decide a pending Buy, bought $complete',
      (tester) async {
        final source = FakeEntitlementsSource();
        final run = await _plans(tester, source);
        run.store.hold = true;
        await _expose(tester, 'premium-buy-yearly');
        await tester.tap(firstKey('premium-buy-yearly'));
        await tester.pump();
        _confirm(source);
        await tester.pump();
        await tester.pump();
        expect(find.byType(AssistantSetupPage), findsNothing);
        expect(run.app.onboarding.offerPaywall, isTrue);
        run.store.held.single.complete(
          complete ? const Bought() : const Canceled(),
        );
        await tester.pumpAndSettle();
        expect(
          find.byType(AssistantSetupPage),
          complete ? findsOneWidget : findsNothing,
        );
        expect(run.app.onboarding.offerPaywall, complete);
      },
    );
  }

  for (final path in [
    'restore',
    'pending',
    'promo',
    'late',
    'cancel',
    'other',
  ]) {
    testWidgets('keep shopping after $path, no unsolicited setup', (
      tester,
    ) async {
      final source = FakeEntitlementsSource();
      final run = await _plans(tester, source);
      if (path == 'restore') {
        run.store.restored = const Restored();
      }
      if (path == 'cancel') {
        run.store.bought = const Canceled();
      }
      if (path == 'pending') {
        run.store.bought = const Pending();
      }
      final key = path == 'restore' ? 'lifetime-restore' : 'premium-buy-yearly';
      if (path != 'other') {
        await _expose(tester, key);
        await tester.tap(firstKey(key));
        await tester.pump();
      }
      if (path == 'late') {
        await tester.binding.handlePopRoute();
        await tester.pumpAndSettle();
        expect(run.app.onboarding.offerPaywall, isFalse);
      }
      if (path == 'promo') {
        source.userRows['peter'] = [promotionalRow()];
        source.change();
      } else {
        _confirm(source);
      }
      await tester.pumpAndSettle();
      expect(find.byType(AssistantSetupPage), findsNothing);
      expect(run.app.onboarding.offerPaywall, isFalse);
      expect(run.repo.rows, hasLength(3));
    });
  }

  testWidgets('copying shares only the public address', (tester) async {
    final source = FakeEntitlementsSource();
    await _plans(tester, source);
    await _expose(tester, 'premium-buy-yearly');
    await tester.tap(firstKey('premium-buy-yearly'));
    await tester.pump();
    _confirm(source);
    await tester.pumpAndSettle();
    await tapFirst(tester, 'assistant-other');
    final writes = <Object?>[];
    final messenger = tester.binding.defaultBinaryMessenger
      ..setMockMethodCallHandler(SystemChannels.platform, (call) async {
        if (call.method == 'Clipboard.setData') {
          writes.add(call.arguments);
        }
        return null;
      });
    addTearDown(
      () => messenger.setMockMethodCallHandler(SystemChannels.platform, null),
    );
    await tapFirst(tester, 'assistant-copy');
    expect(writes, [
      {'text': Environment.mcpUrl},
    ]);
    expect(find.text('Copied'), findsOneWidget);
    await tester.tap(find.text('Back to my list'));
    await tester.pumpAndSettle();
    expect(find.byType(AssistantSetupPage), findsNothing);
  });
}
