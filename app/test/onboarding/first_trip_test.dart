import 'dart:async';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/household/switcher_sheet.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/onboarding/first_trip.dart';
import 'package:family_groceries/onboarding/first_trip_view.dart';
import 'package:family_groceries/purchases/store_prices.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../design/recording_art.dart';
import '../list/list_preview.dart';
import '../more/more_harness.dart';
import 'first_preview.dart';
import 'trip_preview.dart';

void main() {
  setUpAll(loadListFonts);
  setUpAll(fakeSupabase);
  testWidgets('a saved item comes before an optional assistant example', (
    tester,
  ) async {
    final run = await pumpTrip(tester);
    final app = run.app;
    expect(app.onboarding.firstTrip?.listId, 'home');
    expect(app.onboarding.offerPaywall, isFalse);
    expect(run.prices.reads, 0);
    expect(run.repo.rows.values.single.name, 'Olive oil');
    await shoot('list');
    await tapFirst(tester, 'first-trip-try');
    await shoot('menu');
    await tapFirst(tester, 'first-meal-toast');
    await tapFirst(tester, 'first-home-eggs');
    await shoot('pantry');
    await tapFirst(tester, 'first-trip-next');
    expect(run.repo.rows, hasLength(1));
    expect(run.prices.reads, 0);
    await shoot('preview');
    await tapFirst(tester, 'first-trip-next');
    expect(run.repo.rows.values.map((r) => r.name), [
      'Olive oil',
      'Bread',
      'Tomatoes',
    ]);
    expect(run.seen.seen, isEmpty);
    expect(run.prices.reads, 0);
    await shoot('result');
    expect(find.text('Continue free').hitTestable(), findsOneWidget);
    await tapFirst(tester, 'first-trip-next');
    expect(run.prices.reads, 1);
    expect(find.byType(DinnerRecap), findsOneWidget);
    expect(run.seen.seen, {'peter'});
    await shoot('plans');
    expect(find.text('Subscribe yearly · 24,99 €'), findsOneWidget);
    expect(find.text('24,99 €'), findsOneWidget);
    expect(
      tester
          .getSemantics(firstKey('premium-buy-yearly'))
          .getSemanticsData()
          .label,
      'Subscribe yearly · 24,99 €',
    );
    expect(firstKey('onboarding-paywall-not-now'), findsNothing);
    expect(find.text('Continue free'), findsNothing);
    await tester.tap(find.byType(BackButton).hitTestable());
    await tester.pumpAndSettle();
    await shoot('kept');
    expect(run.repo.rows, hasLength(3));
    expect(run.store.calls, isEmpty);
    expect(app.onboarding.receipt, isNull);
    expect(firstKey('first-trip-try'), findsNothing);
  });
  test('every meal partitions home, list and proposed ingredients', () {
    var checked = 0;
    for (final meal in Dinner.values) {
      final all = meal.ingredients;
      var combinations = 1;
      for (final _ in all) {
        combinations *= 3;
      }
      for (var code = 0; code < combinations; code++) {
        final home = <Ingredient>{};
        final listed = <Ingredient>{};
        final expected = <Ingredient>[];
        var digits = code;
        for (final i in all) {
          switch (digits % 3) {
            case 0:
              expected.add(i);
            case 1:
              home.add(i);
            case 2:
              listed.add(i);
          }
          digits ~/= 3;
        }
        expect(meal.missing(listed, home), expected);
        expect(meal.listed(listed), listed);
        expect(meal.missing(listed, {...home, ...listed}), expected);
        checked++;
      }
    }
    expect(checked, 270);
    for (final locale in AppLocalizations.supportedLocales) {
      final t = lookupAppLocalizations(locale);
      for (final i in Ingredient.values) {
        final name = i.label(t);
        expect(Ingredient.match('  ${name.toUpperCase()} '), i);
        expect(recordingIndex.assetFor(name), i.name);
      }
    }
    expect(Ingredient.match('oat milk'), isNull);
    expect(Ingredient.match('tomato sauce'), isNull);
    expect(Ingredient.match('oil'), isNull);
    expect(Dinner.forList({Ingredient.milk}).first, Dinner.pancakes);
    expect(
      Dinner.forList({Ingredient.cheese, Ingredient.oil, Ingredient.basil})
          .first,
      Dinner.pizza,
    );
  });

  test('the complete preview and independent lists are required', () async {
    expect(firstTripEnabled(null), isFalse);
    for (final off in {marketFirstTripFlag}) {
      final flags = Flags(forced: {...tripFlags}..remove(off));
      expect(firstTripEnabled(flags), isFalse, reason: off);
      await flags.close();
    }
  });

  testWidgets('a real starter survives sign-in and the free exit', (
    tester,
  ) async {
    final run = await pumpTrip(tester, fromStart: true);
    for (final k in [
      'start-go',
      'first-add-Olive oil',
      'onboarding-private-list',
    ]) {
      await tapFirst(tester, k);
    }
    final id = run.app.onboarding.state!.items.single.id;
    run.app.session.emit(const NeedsHousehold('peter'));
    await tester.pumpAndSettle();
    expect(run.repo.rows.keys.single, id);
    expect(run.app.onboarding.firstTrip?.itemIds.single, id);
    await tapFirst(tester, 'first-trip-list');
    expect(firstKey('first-trip-try'), findsNothing);
    expect(run.prices.reads, 0);
    expect(run.app.onboarding.offerPaywall, isFalse);
    expect(run.repo.rows.keys.single, id);
  });

  testWidgets('nothing left to buy is a complete free outcome', (tester) async {
    final run = await pumpTrip(tester, items: ['2x Olivenöl', 'Tomate']);
    await tapFirst(tester, 'first-trip-try');
    expect(
      tester.getTopLeft(firstKey('first-meal-pasta')).dy,
      lessThan(tester.getTopLeft(firstKey('first-meal-toast')).dy),
    );
    await tapFirst(tester, 'first-meal-pasta');
    expect(firstKey('first-home-oil'), findsNothing);
    expect(firstKey('first-home-tomatoes'), findsNothing);
    await tapFirst(tester, 'first-home-pasta');
    await tapFirst(tester, 'first-home-salt');
    expect(find.text('You’re all set. Nothing to add.'), findsOneWidget);
    await shoot('covered');
    await tapFirst(tester, 'first-trip-next');
    expect(run.repo.rows, hasLength(2));
    expect(run.repo.rows['draft-0']?.quantity, isNotNull);
    expect(run.seen.seen, isEmpty);
    expect(run.prices.reads, 0);
    expect(firstKey('first-trip-try'), findsNothing);
  });

  testWidgets(
    'system back preserves the pantry and declining leaves the list alone',
    (tester) async {
      final run = await pumpTrip(tester, reduceMotion: true);
      await tapFirst(tester, 'first-trip-try');
      await tapFirst(tester, 'first-meal-pasta');
      await tapFirst(tester, 'first-home-salt');
      await tapFirst(tester, 'first-trip-next');
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(find.text('Preview 2 items'), findsOneWidget);
      await tapFirst(tester, 'first-trip-next');
      await tapFirst(tester, 'first-trip-back');
      expect(run.repo.rows.keys, ['draft-0']);
      expect(run.seen.seen, isEmpty);
      expect(run.app.premium.calls, isEmpty);
    },
  );

  testWidgets('a second tap on Preview cannot accept the proposal', (
    tester,
  ) async {
    final run = await pumpTrip(tester);
    await tapFirst(tester, 'first-trip-try');
    await tapFirst(tester, 'first-meal-toast');
    final button = tester.getCenter(firstKey('first-trip-next'));
    await tester.tapAt(button);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 45));
    await tester.tapAt(button);
    await tester.pumpAndSettle();
    expect(find.byType(DinnerPreview), findsOneWidget);
    expect(run.repo.rows.keys, ['draft-0']);
    expect(run.app.premium.calls, isEmpty);
  });

  testWidgets('another device changes the proposal and forces a new review', (
    tester,
  ) async {
    final run = await pumpTrip(tester);
    await tapFirst(tester, 'first-trip-try');
    await tapFirst(tester, 'first-meal-pasta');
    await tapFirst(tester, 'first-home-salt');
    await tapFirst(tester, 'first-trip-next');
    expect(
      find.text(
        'Tomato pasta tonight. We have salt. Add what’s missing to Snacklist.',
      ),
      findsOneWidget,
    );
    final tomatoes = run.repo.remoteAdd('Tomaten', quantity: '3');
    run.repo.emitItem!(tomatoes);
    await tester.pumpAndSettle();
    expect(
      find.text('Your list changed. Check the ingredients again.'),
      findsOneWidget,
    );
    await tapFirst(tester, 'first-trip-next');
    expect(find.byType(CheckKitchen), findsOneWidget);
    expect(find.text('Preview 1 item'), findsOneWidget);
    expect(run.repo.rows, hasLength(2));
    await tapFirst(tester, 'first-trip-next');
    await tapFirst(tester, 'first-trip-next');
    expect(run.repo.rows[tomatoes.id]?.quantity, '3');
    expect(run.repo.rows.values.map((r) => r.name), [
      'Olive oil',
      'Tomaten',
      'Spaghetti',
    ]);
    await tapFirst(tester, 'first-trip-back');
    expect(run.prices.reads, 0);
  });

  for (final failure in ['switch', 'logout', 'second member', 'rollout']) {
    testWidgets('close without writing on $failure', (tester) async {
      final flags = Flags()
        ..replace({for (final flag in tripFlags) flag: true});
      final run = await pumpTrip(tester, switches: flags);
      await tapFirst(tester, 'first-trip-try');
      await tapFirst(tester, 'first-meal-toast');
      await tapFirst(tester, 'first-trip-next');
      final session = run.app.session;
      final same = failure == 'second member';
      final other = Household(
        id: same ? 'home' : 'elsewhere',
        name: 'Another',
        listId: same ? 'home' : 'elsewhere',
        role: HouseholdRole.owner,
        memberCount: same ? 2 : 1,
      );
      switch (failure) {
        case 'rollout':
          flags.replace({});
        case 'logout':
          session.emit(const SignedOut());
        default:
          session.emit(InHousehold('peter', other, [other]));
      }
      await tester.pumpAndSettle();
      expect(find.byType(DinnerPreview), findsNothing);
      expect(run.repo.rows.keys, ['draft-0']);
      expect(run.seen.seen, isEmpty);
      expect(run.prices.reads, 0);
    });
  }

  for (final path in ['speaker', 'phone', 'unknown']) {
    testWidgets('$path points to instructions without starting a recording', (
      tester,
    ) async {
      final run = await pumpTrip(
        tester,
        items: [if (path == 'unknown') 'PRIVATE_NAME_123' else 'Toothpaste'],
      );
      await tapFirst(tester, 'first-trip-try');
      expect(find.byType(VoiceExample), findsOneWidget);
      // The private name must remain on the shopper's underlying list only.
      expect(
        find.descendant(
          of: find.byType(VoiceExample),
          matching: find.textContaining('PRIVATE_NAME_123'),
        ),
        findsNothing,
      );
      expect(
        find.textContaining('PRIVATE_NAME_123').hitTestable(),
        findsNothing,
      );
      expect(
        find.textContaining(path == 'unknown' ? 'add milk' : 'add toothpaste'),
        findsOneWidget,
      );
      await shoot('voice-$path');
      if (path == 'phone') {
        await tapFirst(tester, 'first-trip-phone');
        expect(find.textContaining('“Toothpaste”'), findsOneWidget);
        await shoot('phone');
      }
      await tapFirst(tester, 'first-trip-next');
      expect(
        run.app.router.state.uri.path,
        path == 'phone' ? '/en/guides/siri-shortcut' : '/en/guides/alexa',
      );
      expect(run.repo.rows, hasLength(1));
      expect(run.prices.reads, 0);
      expect(run.app.onboarding.offerPaywall, isFalse);
    });
  }

  testWidgets('invite goes directly to sharing this list', (tester) async {
    final run = await pumpTrip(tester);
    await tapFirst(tester, 'first-trip-invite');
    expect(find.byType(SwitcherSheet), findsOneWidget);
    expect(
      tester.widget<SwitcherSheet>(find.byType(SwitcherSheet)).initial,
      isA<InvitePage>().having((p) => p.householdId, 'destination', 'home'),
    );
    expect(run.prices.reads, 0);
    await shoot('invite');
  });
  testWidgets(
    'saved list waits for the sharing switch before mentioning invites',
    (tester) async {
      final flags = Flags(forced: tripFlags);
      await flags.refreshSharing(() async => null);
      await pumpTrip(tester, switches: flags, hasStore: false);
      for (final key in [
        'first-trip-try',
        'first-meal-toast',
        'first-trip-next',
        'first-trip-next',
      ]) {
        await tapFirst(tester, key);
      }
      final t = AppLocalizations.of(tester.element(find.byType(DinnerResult)));
      expect(find.text(t.firstKept), findsOneWidget);
      expect(find.text(t.firstKeptInfo), findsNothing);
      expect(find.text(t.firstKeptSharing), findsNothing);
      flags.sharingSwitch(false);
      await tester.pumpAndSettle();
      expect(find.text(t.firstKeptInfo), findsOneWidget);
      flags.sharingSwitch(true);
      await tester.pumpAndSettle();
      expect(find.text(t.firstKeptSharing), findsOneWidget);
    },
  );

  for (final condition in [
    'no store',
    'seen',
    'owns Premium',
    'prices unavailable',
    'closed',
    'unreadable',
    'closed later',
  ]) {
    testWidgets('a free result respects $condition', (tester) async {
      final run = await pumpTrip(
        tester,
        hasStore: condition != 'no store',
        sawOffer: condition == 'seen',
        premium: condition == 'owns Premium',
        prices: condition == 'prices unavailable'
            ? const PricesUnavailable()
            : fakeStorePrices,
      );
      if (condition == 'closed') {
        run.app.premium.offer = false;
      } else if (condition == 'unreadable') {
        run.app.premium.offerFails = true;
      }
      for (final key in [
        'first-trip-try',
        'first-meal-toast',
        'first-trip-next',
        'first-trip-next',
      ]) {
        await tapFirst(tester, key);
      }
      expect(find.byType(DinnerResult), findsOneWidget);
      expect(run.repo.rows, hasLength(4));
      expect(run.prices.reads, 0);
      if (condition == 'closed later') {
        run.app.premium.offer = false;
      }
      if (condition == 'prices unavailable' || condition == 'closed later') {
        await tapFirst(tester, 'first-trip-next');
      } else {
        expect(firstKey('first-trip-next'), findsNothing);
        await tapFirst(tester, 'first-trip-back');
      }
      expect(run.app.onboarding.offerPaywall, isFalse);
      expect(run.seen.seen, condition == 'seen' ? {'peter'} : isEmpty);
      expect(run.store.calls, isEmpty);
      expect(run.prices.reads, condition == 'prices unavailable' ? 1 : 0);
      expect(firstKey('first-trip-try'), findsNothing);
      expect(find.byType(DinnerRecap), findsNothing);
    });
  }

  for (final refuse in [true, false]) {
    testWidgets('only confirmed rows qualify, refuse $refuse', (tester) async {
      final run = await pumpTrip(tester);
      for (final key in [
        'first-trip-try',
        'first-meal-toast',
        'first-trip-next',
      ]) {
        await tapFirst(tester, key);
      }
      final gate = Completer<void>();
      run.repo
        ..gate = gate
        ..reject = refuse;
      await tester.tap(firstKey('first-trip-next'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 350));
      expect(find.text('Saved on this device.'), findsOneWidget);
      expect(firstKey('first-trip-next'), findsNothing);
      expect(firstKey('first-trip-back').hitTestable(), findsOneWidget);
      expect(run.list.state.pending, hasLength(3));
      expect(run.app.premium.calls, isEmpty);
      gate.complete();
      await tester.pumpAndSettle();
      expect(run.list.state.pending, isEmpty);
      expect(
        find.text('Your list changed. Check what’s still missing.'),
        refuse ? findsOneWidget : findsNothing,
      );
      expect(
        find.text('See Premium plans'),
        refuse ? findsNothing : findsOneWidget,
      );
      expect(run.prices.reads, 0);
      await tapFirst(tester, 'first-trip-back');
      expect(run.repo.rows, hasLength(refuse ? 3 : 4));
    });
  }

  for (final option in ['off', 'legacy', 'empty']) {
    testWidgets('ordinary setup stays separate, $option', (tester) async {
      final run = await pumpTrip(
        tester,
        disabled: option == 'off',
        private: option != 'legacy',
        items: option == 'empty' ? [] : ['Olive oil'],
      );
      expect(run.app.onboarding.firstTrip, isNull);
      expect(run.app.onboarding.offerPaywall, option != 'empty');
      expect(firstKey('first-trip-try'), findsNothing);
      expect(find.byType(DinnerRecap), findsNothing);
    });
  }

  for (final size in [
    const Size(320, 568),
    const Size(667, 345),
    const Size(358, 780),
  ]) {
    testWidgets('German, dark, kitchen to plans at $size', (tester) async {
      final big = size.width == 358;
      final run = await pumpTrip(
        tester,
        items: ['Milch'],
        size: size,
        top: size.width == 358 ? 47 : 20,
        bottom: 0,
        brightness: Brightness.dark,
        palette: MarketPalette.berry,
        scale: big ? 2 : 1,
        locale: const Locale('de'),
      );
      final prefix = 'de-${size.width.toInt()}';
      await shoot('$prefix-list');
      for (final key in [
        'first-trip-try',
        'first-meal-pancakes',
        'first-home-banana',
      ]) {
        await tapFirst(tester, key);
      }
      await shoot('$prefix-kitchen');
      await tapFirst(tester, 'first-trip-next');
      await shoot('$prefix-preview');
      await tapFirst(tester, 'first-trip-next');
      await shoot('$prefix-result');
      expect(run.repo.rows.values.map((r) => r.name), [
        'Milch',
        'Eier',
        'Mehl',
      ]);
      await tapFirst(tester, 'first-trip-next');
      await shoot('$prefix-plans');
      final scroll = find
          .descendant(
            of: firstKey('lifetime-screen'),
            matching: find.byType(Scrollable),
          )
          .first;
      await tester.scrollUntilVisible(
        firstKey('premium-card-lifetime'),
        100,
        scrollable: scroll,
      );
      await tester.pumpAndSettle();
      await tapFirst(tester, 'premium-card-lifetime');
      await tester.scrollUntilVisible(
        firstKey('premium-buy-lifetime'),
        100,
        scrollable: scroll,
      );
      await tester.pumpAndSettle();
      final buy = firstKey('premium-buy-lifetime');
      expect(
        find.descendant(
          of: buy,
          matching: find.text('Lifetime kaufen · 149,99 €'),
        ),
        findsOneWidget,
      );
      expect(
        tester.getSemantics(buy).getSemanticsData().label,
        'Lifetime kaufen · 149,99 €',
      );
      expect(firstKey('onboarding-paywall-not-now'), findsNothing);
      expect(find.byType(BackButton).hitTestable(), findsOneWidget);
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(run.app.onboarding.offerPaywall, isFalse);
      expect(run.repo.rows, hasLength(3));
      expect(run.store.calls, isEmpty);
    });
  }
}
