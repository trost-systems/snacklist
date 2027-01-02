import 'dart:async';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/household/invite_share.dart';
import 'package:family_groceries/household/invite_sheet.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/more/more_screen.dart';
import 'package:family_groceries/purchases/entitlements.dart';
import 'package:family_groceries/purchases/purchase_cubit.dart';
import 'package:family_groceries/purchases/purchase_repository.dart';
import 'package:family_groceries/purchases/revenuecat_repository.dart';
import 'package:family_groceries/purchases/store_prices.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../household/harness.dart' show FakeInvites;
import '../more/more_harness.dart';
import 'fake_revenuecat.dart';
import 'fakes.dart';

/// Legal Review H-67: RevenueCat's SDK (configure, logIn, products, customer
/// info) starts only on a tap on Buy or Restore. The real repository over
/// the SDK's mocked platform channel, which records every call.
void main() {
  setUpAll(fakeSupabase);

  Finder key(String k) => find.byKey(ValueKey(k));

  late FakeRevenueCat native;
  setUp(() => native = FakeRevenueCat());

  Future<More> start(WidgetTester tester, {String location = morePath}) {
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
    addTearDown(() => debugDefaultTargetPlatformOverride = null);
    mockRevenueCat(native);
    return pumpMore(
      tester,
      location: location,
      size: const Size(390, 2600),
      prices: FakeStorePrices(fakeStorePrices, manages: true),
      sdk: RevenueCatRepository('appl_public', native.noteCustomer),
    );
  }

  testWidgets('app start and the More tab make no SDK call', (tester) async {
    final more = await start(tester);
    await tester.pumpAndSettle();
    expect(key('more-screen'), findsOneWidget);
    expect(
      more.purchases.entitlements.canOffer(
        Entitlement.premium,
        PremiumPlan.lifetime,
      ),
      isTrue,
    );
    expect(native.calls, isEmpty);
    expect(native.notes, isEmpty);
  });

  testWidgets('opening, rebuilding, leaving and coming back to the Lifetime '
      'page make no SDK call', (tester) async {
    final more = await start(tester, location: premiumPath);
    await tester.pumpAndSettle();
    expect(key('premium-buy-yearly'), findsOneWidget);
    expect(key('premium-card-lifetime'), findsOneWidget);
    expect(more.purchases.storePrices.reads, 1, reason: 'one store query');
    more.purchases.rows.change();
    await tester.pumpAndSettle();
    expect(more.purchases.storePrices.reads, 1, reason: 'not per rebuild');
    more.router.go(morePath);
    await tester.pumpAndSettle();
    more.router.go(premiumPath);
    await tester.pumpAndSettle();
    expect(key('premium-buy-yearly'), findsOneWidget);
    expect(native.calls, isEmpty);
    expect(native.notes, isEmpty, reason: 'nor a note of the account');
    expect(more.purchases.storePrices.reads, 2, reason: 'once per opening');
  });

  testWidgets('Buy yearly: the same order, the subscription by its id', (
    tester,
  ) async {
    await start(tester, location: premiumPath);
    await tester.pumpAndSettle();
    expect(native.calls, isEmpty);
    await tester.tap(key('premium-buy-yearly'));
    await tester.pumpAndSettle();
    expect(native.notes, [0], reason: 'the account is noted first');
    expect(native.methods, [
      'setupPurchases',
      'getProductInfo',
      'purchaseProduct',
    ]);
    expect(
      native.calls[1].arguments,
      containsPair('productIdentifiers', [yearlyProductId]),
    );
    await tester.pump(unlockWait);
  });

  testWidgets('Buy configures with the user, then loads the product, '
      'then opens the purchase', (tester) async {
    await start(tester, location: premiumPath);
    await tester.pumpAndSettle();
    await tester.tap(key('premium-card-lifetime'));
    await tester.pump();
    expect(native.calls, isEmpty, reason: 'picking a plan buys nothing');
    await tester.tap(key('premium-buy-lifetime'));
    await tester.pumpAndSettle();
    expect(native.methods, [
      'setupPurchases',
      'getProductInfo',
      'purchaseProduct',
    ]);
    expect(native.calls.first.arguments, containsPair('appUserId', 'peter'));
    // "Unlocking" waits for an unlock that never comes here.
    await tester.pump(unlockWait);
  });

  testWidgets('Restore configures with the user, then restores', (
    tester,
  ) async {
    await start(tester, location: premiumPath);
    await tester.pumpAndSettle();
    await tester.ensureVisible(key('lifetime-restore'));
    await tester.tap(key('lifetime-restore'));
    await tester.pumpAndSettle();
    expect(native.notes, [0], reason: 'the account is noted first');
    expect(native.methods, ['setupPurchases', 'restorePurchases']);
    expect(native.calls.first.arguments, containsPair('appUserId', 'peter'));
  });

  for (final web in [false, true]) {
    for (final source in PremiumSource.values) {
      testWidgets(
        'SP5 cold start ${web ? "web" : "mobile"} ${source.name} invites',
        (tester) async {
          mockRevenueCat(native);
          const home = Household(
            id: 'home',
            listId: 'weekly',
            name: 'Camping',
            role: HouseholdRole.owner,
          );
          final invites = FakeInvites();
          final rows = FakeEntitlementsSource()
            ..userRows['peter'] = [
              switch (source) {
                PremiumSource.yearly => yearlyRow(from: DateTime.now()),
                PremiumSource.promotional => promotionalRow(),
                PremiumSource.lifetime => {
                  'kind': 'premium',
                  'premium_source': 'lifetime',
                  'source': 'purchase',
                },
              },
            ];
          await pumpMore(
            tester,
            initial: const InHousehold('peter', home, [home]),
            flags: const {paidLiveSharingFlag},
            invites: invites,
            entitlements: rows,
            sdk: web
                ? const NoStoreRepository(PurchasesUnsupported())
                : RevenueCatRepository('appl_public', native.noteCustomer),
          );
          await tester.pumpAndSettle();
          rows.holdReads = true;
          final context = tester.element(find.byType(MoreScreen));
          unawaited(
            showInviteSheet(context, home, from: InviteContext.settings),
          );
          await tester.pumpAndSettle();
          expect(key('invite-new'), findsNothing);
          rows.holdReads = false;
          rows.heldReads.single.complete(await rows.unlocks('home', 'peter'));
          await tester.pumpAndSettle();
          await tester.ensureVisible(key('invite-new'));
          await tester.tap(key('invite-new'));
          await tester.pumpAndSettle();
          expect(invites.created, hasLength(1));
          expect(native.calls, isEmpty);
          expect(native.notes, isEmpty);
        },
      );
    }
  }

  late FakeEntitlementsSource subscribedRows;
  Future<AppLocalizations> subscribed(
    WidgetTester tester, {
    bool monthly = false,
  }) async {
    final more = await start(tester, location: premiumPath);
    await tester.pumpAndSettle();
    if (monthly) {
      await tester.tap(key('premium-card-monthly'));
      await tester.pump();
    }
    await tester.tap(
      key(monthly ? 'premium-buy-monthly' : 'premium-buy-yearly'),
    );
    await tester.pumpAndSettle();
    final now = DateTime.now();
    native.expiration = now.add(Duration(days: monthly ? 30 : 200));
    subscribedRows = more.purchases.rows
      ..userRows['peter'] = [
        if (monthly) monthlyRow(from: now) else yearlyRow(from: now),
      ]
      ..change();
    await tester.pumpAndSettle();
    return AppLocalizations.of(tester.element(key('lifetime-screen')));
  }

  void resume(WidgetTester tester) {
    tester.binding
      ..handleAppLifecycleStateChanged(AppLifecycleState.inactive)
      ..handleAppLifecycleStateChanged(AppLifecycleState.resumed);
  }

  testWidgets('before a store tap the sheet rereads only the ledger', (
    tester,
  ) async {
    final more = await start(tester, location: premiumPath);
    final rows = more.purchases.rows;
    final now = DateTime.now();
    rows
      ..userRows['peter'] = [yearlyRow(from: now)]
      ..change();
    await tester.pumpAndSettle();
    resume(tester);
    rows.userRows['peter'] = [yearlyRow(from: now, renews: false)];
    await tester.tap(key('premium-manage'));
    await tester.pumpAndSettle();
    final l10n = AppLocalizations.of(tester.element(key('lifetime-screen')));
    expect(
      find.text(l10n.premiumStatusEnds(now.add(const Duration(days: 200)))),
      findsOneWidget,
    );
    expect(native.calls, isEmpty);
  });

  testWidgets('resume fetches fresh CustomerInfo before the webhook arrives', (
    tester,
  ) async {
    final l10n = await subscribed(tester);
    final end = native.expiration!;
    expect(find.text(l10n.premiumStatusRenews(end)), findsOneWidget);
    native.willRenew = false;
    resume(tester);
    await tester.pumpAndSettle();
    expect(native.methods.sublist(native.methods.length - 2), [
      'invalidateCustomerInfoCache',
      'getCustomerInfo',
    ]);
    expect(find.text(l10n.premiumStatusEnds(end)), findsOneWidget);
    expect(key('premium-manage'), findsOneWidget);
  });

  testWidgets('server renewal wins while CustomerInfo still says cancelled', (
    tester,
  ) async {
    final l10n = await subscribed(tester);
    final end = native.expiration!;
    final rows = subscribedRows;
    final row = rows.userRows['peter']!.single;
    native.willRenew = false;
    await native.notifyCustomerInfo();
    await tester.pumpAndSettle();
    expect(find.text(l10n.premiumStatusEnds(end)), findsOneWidget);

    row['auto_renew'] = false;
    rows.change();
    await tester.pumpAndSettle();
    expect(find.text(l10n.premiumStatusEnds(end)), findsOneWidget);

    row['auto_renew'] = true;
    rows.change();
    await tester.pumpAndSettle();
    expect(find.text(l10n.premiumStatusRenews(end)), findsOneWidget);
    resume(tester);
    await tester.pumpAndSettle();
    expect(find.text(l10n.premiumStatusRenews(end)), findsOneWidget);

    native
      ..requestDate = DateTime.now()
          .toUtc()
          .add(const Duration(minutes: 1))
          .toIso8601String()
      ..willRenew = true;
    await native.notifyCustomerInfo();
    await tester.pumpAndSettle();
    native.willRenew = false;
    await native.notifyCustomerInfo();
    await tester.pumpAndSettle();
    expect(find.text(l10n.premiumStatusEnds(end)), findsOneWidget);
  });

  testWidgets('server renewal precedes the first delayed SDK cancellation', (
    tester,
  ) async {
    final l10n = await subscribed(tester);
    final end = native.expiration!;
    final row = subscribedRows.userRows['peter']!.single;
    row['auto_renew'] = false;
    subscribedRows.change();
    await tester.pumpAndSettle();
    expect(find.text(l10n.premiumStatusEnds(end)), findsOneWidget);
    row['auto_renew'] = true;
    subscribedRows.change();
    await tester.pumpAndSettle();

    native.willRenew = false;
    await native.notifyCustomerInfo();
    await tester.pumpAndSettle();
    expect(find.text(l10n.premiumStatusRenews(end)), findsOneWidget);
  });

  testWidgets('an approved pending subscription watches cancellations', (
    tester,
  ) async {
    native
      ..fail = 20
      ..failAt = 'purchaseProduct';
    final l10n = await subscribed(tester);
    native.owned['peter'] = [yearlyProductId];
    native.willRenew = false;
    await native.notifyCustomerInfo();
    await tester.pumpAndSettle();
    expect(
      find.text(l10n.premiumStatusEnds(native.expiration!)),
      findsOneWidget,
    );
  });

  testWidgets('a fresh cancellation wins even if the SDK missed renewal', (
    tester,
  ) async {
    final l10n = await subscribed(tester);
    final end = native.expiration!;
    final row = subscribedRows.userRows['peter']!.single;
    native.willRenew = false;
    resume(tester);
    await tester.pumpAndSettle();
    expect(find.text(l10n.premiumStatusEnds(end)), findsOneWidget);

    row['auto_renew'] = false;
    subscribedRows.change();
    await tester.pumpAndSettle();
    row['auto_renew'] = true;
    subscribedRows.change();
    await tester.pumpAndSettle();
    expect(find.text(l10n.premiumStatusRenews(end)), findsOneWidget);

    // A later fetch from before renewal is still stale.
    native.requestDate = DateTime.now()
        .toUtc()
        .subtract(const Duration(minutes: 1))
        .toIso8601String();
    resume(tester);
    await tester.pumpAndSettle();
    expect(find.text(l10n.premiumStatusRenews(end)), findsOneWidget);

    native.requestDate = DateTime.now()
        .toUtc()
        .add(const Duration(minutes: 1))
        .toIso8601String();
    resume(tester);
    await tester.pumpAndSettle();
    expect(find.text(l10n.premiumStatusEnds(end)), findsOneWidget);
  });

  testWidgets('CustomerInfo listener updates the active monthly plan', (
    tester,
  ) async {
    final l10n = await subscribed(tester, monthly: true);
    final end = native.expiration!;
    expect(find.text(l10n.premiumMonthlyStatusRenews(end)), findsOneWidget);
    native.willRenew = false;
    await native.notifyCustomerInfo();
    await tester.pumpAndSettle();
    expect(find.text(l10n.premiumMonthlyStatusEnds(end)), findsOneWidget);
  });

  testWidgets('a renewing plan still renews after resume', (tester) async {
    final l10n = await subscribed(tester);
    resume(tester);
    await tester.pumpAndSettle();
    expect(
      find.text(l10n.premiumStatusRenews(native.expiration!)),
      findsOneWidget,
    );
  });

  testWidgets('the Apple sheet can close without a lifecycle change', (
    tester,
  ) async {
    final l10n = await subscribed(tester);
    native.willRenew = false;
    await tester.tap(key('premium-manage'));
    await tester.pumpAndSettle();
    expect(
      find.text(l10n.premiumStatusEnds(native.expiration!)),
      findsOneWidget,
    );
  });

  testWidgets('an unlocked household never reaches the SDK', (tester) async {
    mockRevenueCat(native);
    await pumpMore(
      tester,
      location: premiumPath,
      sdk: RevenueCatRepository('appl_public', native.noteCustomer),
      entitlements: FakeEntitlementsSource(unlockedNow: true),
    );
    await tester.pumpAndSettle();
    expect(key('premium-buy-lifetime'), findsNothing);
    expect(key('premium-buy-yearly'), findsNothing);
    expect(native.calls, isEmpty);
  });
}
