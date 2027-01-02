import 'dart:async';

import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/guides.dart';
import 'package:family_groceries/core/legal_links.dart';
import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/purchases/entitlements.dart';
import 'package:family_groceries/purchases/onboarding_paywall.dart';
import 'package:family_groceries/purchases/premium_demo.dart';
import 'package:family_groceries/purchases/premium_dialogs.dart';
import 'package:family_groceries/purchases/premium_page_cubit.dart';
import 'package:family_groceries/purchases/premium_server.dart';
import 'package:family_groceries/purchases/purchase_cubit.dart';
import 'package:family_groceries/purchases/purchase_repository.dart';
import 'package:family_groceries/purchases/refund_help.dart';
import 'package:family_groceries/purchases/store_prices.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// The account's Premium offer and status in More and at the end of
/// onboarding. Opening it reads the server switch
/// and the store's prices (StoreKit or Play Billing, A2-5); only Buy and
/// Restore start RevenueCat (Legal Review H-67).
class const PremiumScreen({
  super.key,

  /// Where it was opened from, for paywall_viewed.
  final PaywallEntry entry = PaywallEntry.more,

  /// The guided start's offer: whether this account already saw it.
  final Future<bool> Function()? alreadySeen,

  /// Called once, when that offer is actually on screen.
  final Future<void> Function()? onShown,

  /// Leaving the offer, the system back, or a skip. Null except for
  /// [PaywallEntry.onboarding] on its own route.
  final VoidCallback? onLeave,

  /// The route already provides a way back to the list above the offer.
  final bool hasOnboardingBackButton = false,

  /// An optional result the shopper just created in their guided start.
  /// Only replaces the generic demo once the offer is eligible.
  final Widget? onboardingExample,

  /// An optional next step only for a purchase made from this offer.
  final VoidCallback? onOnboardingPurchase,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) {
      final purchases = context.read<PurchaseCubit>()..pageOpened();
      return PremiumPageCubit(
        context.read<PremiumServer>(),
        context.read<StorePriceReader>(),
        context.read<Entitlements>(),
        sells: purchases.state.noSale == null,
        analytics: context.read<Analytics?>(),
        purchases: purchases,
        entry: entry,
        deferView: entry == PaywallEntry.onboarding && onLeave != null,
      );
    },
    child: entry == PaywallEntry.onboarding && onLeave != null
        ? _OnboardingOffer(
            alreadySeen: alreadySeen ?? (() async => false),
            onShown: onShown ?? (() async {}),
            onLeave: onLeave!,
            example: onboardingExample,
            onPurchased: onOnboardingPurchase,
            hasBackButton: hasOnboardingBackButton,
          )
        : const _PremiumView(),
  );
}

class const _PremiumView({
  final bool onboarding = false,
  final Widget? example,
  final VoidCallback? onBuy,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final language = Localizations.localeOf(context).languageCode;
    final entitlements = context.watch<Entitlements>();
    final premium = entitlements.premium;
    bool offers(PremiumPlan plan) =>
        entitlements.canOffer(Entitlement.premium, plan);
    final household = context.select<SessionCubit, Household?>(
      (s) => switch (s.state) {
        InHousehold(:final household) => household,
        _ => null,
      },
    );
    final page = context.watch<PremiumPageCubit>().state;
    final mine = page.mine;
    final cubit = context.read<PurchaseCubit>();
    final state = context.watch<PurchaseCubit>().state;
    final noSale = state.noSale;
    final sells = noSale == null;
    final prices = switch (page.offer) {
      OfferPrices(:final prices) => prices,
      _ => const <PremiumPlan, StorePrice>{},
    };
    // A plan is offered only with its store price, the server switch on and
    // the household known not to have it (A2-5, H-84).
    final cards = [
      if (sells && household != null)
        for (final plan in PremiumPlan.values)
          if (offers(plan) && prices[plan] != null) plan,
    ];
    final launched = page.launch == OfferSwitch.on;
    final selling = launched && sells;
    // The store took money: a purchase row, or one on its way here or bound
    // to another household.
    final paid =
        entitlements.purchased ||
        switch (state.flow) {
          FlowUnlocking() || FlowUnlockDelayed() || FlowUsedElsewhere() => true,
          _ => false,
        };
    final subscriptionRuns =
        premium is ActivePremium && premium.source == PremiumSource.yearly ||
        entitlements.yearlyBilled;
    final manage = !kIsWeb && subscriptionRuns;
    Future<void> managePlan() async {
      await openManageSubscriptions(context);
      // Apple's in-app sheet can close without a resume event.
      if (context.mounted) {
        cubit.refreshRenewals();
        await entitlements.refresh();
      }
    }

    void buy(PremiumPlan plan) => unawaited(() async {
      if (plan == PremiumPlan.lifetime &&
          entitlements.yearlyBilled &&
          !await confirmLifetimeWhileYearly(
            context,
            subscriber: mine?.subscriber ?? false,
          )) {
        return;
      }
      onBuy?.call();
      await cubit.buy(plan);
    }());
    return Align(
      alignment: Alignment.topCenter,
      heightFactor: onboarding ? 1 : null,
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 640),
        child: ListView(
          key: const ValueKey('lifetime-screen'),
          // On tall phones keep the free exit near the offer. On short
          // screens only this list scrolls, never the exit below it.
          shrinkWrap: onboarding,
          // Clear of the floating tab pill.
          padding: EdgeInsets.only(
            top: 8,
            bottom: onboarding ? 0 : 8 + MediaQuery.paddingOf(context).bottom,
          ),
          children: [
            // Each block is its own semantics node: one line for a screen
            // reader (and the web's DOM) instead of the page run together.

            _Hero(selling: selling, demo: cards.isNotEmpty, example: example),
            if (entitlements.premiumStatus case ActivePremium(
              :final source,
              :final expiresAt,
              :final renews,
              :final monthly,
              :final free,
            ))
              _Unlocked(free: free, switch (source) {
                PremiumSource.yearly
                    when monthly && renews && !cubit.subscriptionEnding =>
                  l10n.premiumMonthlyStatusRenews(expiresAt!.toLocal()),
                PremiumSource.yearly when monthly =>
                  l10n.premiumMonthlyStatusEnds(expiresAt!.toLocal()),
                PremiumSource.yearly when renews && !cubit.subscriptionEnding =>
                  l10n.premiumStatusRenews(expiresAt!.toLocal()),
                PremiumSource.yearly => l10n.premiumStatusEnds(
                  expiresAt!.toLocal(),
                ),
                PremiumSource.lifetime => l10n.premiumStatusLifetime,
                // A free unlock (Legal Review final texts, 2026-11-03): the
                // grant says whose it is, not the switch (N-70).
                PremiumSource.promotional => switch (free) {
                  FreeUnlock.tester => l10n.premiumStatusFree,
                  FreeUnlock.betaLifetime => l10n.premiumStatusBetaLifetime,
                  FreeUnlock.beta || null => l10n.premiumStatusBeta,
                },
              }),
            // A household's unlock is not the user's Premium (Terms §6).
            if (premium is ActivePremium &&
                entitlements.ownPremium is NoPremium)
              _Note(
                'premium-household-only',
                Icons.info_outline,
                l10n.premiumListOnly,
              ),
            if (mine case MyYearlyPlan(billingIssue: true, :final until?))
              _Note(
                'premium-billing-issue',
                Icons.credit_card_off_outlined,
                l10n.premiumBillingIssue(until.toLocal()),
                error: true,
              ),
            if (premium case ActivePremium(source: PremiumSource.lifetime)
                when entitlements.yearlyBilled)
              Semantics(
                container: true,
                child: ListTile(
                  key: const ValueKey('premium-lifetime-while-yearly'),
                  leading: const Icon(Icons.info_outline),
                  title: LinkedText(
                    mine?.subscriber ?? false
                        ? l10n.premiumLifetimeWhileYearlySubscriber
                        : l10n.premiumLifetimeWhileYearly,
                    key: const ValueKey('premium-lifetime-while-yearly-manage'),
                    onTap: () => unawaited(managePlan()),
                  ),
                ),
              ),
            if (entitlements.twoYearlyPlans)
              _Note(
                'premium-two-yearly',
                Icons.info_outline,
                l10n.premiumTwoYearly,
              ),
            if (manage)
              FocusRingTile(
                key: const ValueKey('premium-manage'),
                child: ListTile(
                  leading: const Icon(Icons.manage_accounts_outlined),
                  title: Text(l10n.premiumManage),
                  trailing: const Icon(Icons.open_in_new),
                  onTap: () => unawaited(managePlan()),
                ),
              ),
            if (kIsWeb && subscriptionRuns) _ManageOnWeb(language: language),
            if (entitlements.boughtLifetimeTwice)
              _Note(
                'lifetime-bought-twice',
                Icons.info_outline,
                l10n.lifetimeBoughtTwice,
              ),
            ?_flow(context, state.flow),
            if (premium == null && sells)
              _Note('lifetime-checking', Icons.sync, l10n.premiumChecking),
            // Where to buy, only once sales started (Legal Review final
            // texts: nothing about buying on the web before).
            if (noSale is PurchasesUnsupported && page.launch == OfferSwitch.on)
              _Note('lifetime-web', Icons.phone_iphone, l10n.premiumWeb),
            if (sells &&
                household != null &&
                PremiumPlan.values.any(offers) &&
                cards.isEmpty)
              ?switch (page.offer) {
                OfferLoading() || OfferClosed() => null,
                OfferUnavailable() || OfferPrices() => _Note(
                  'premium-unavailable',
                  Icons.cloud_off,
                  l10n.premiumUnavailable,
                ),
              },
            if (household != null && cards.isNotEmpty)
              _Plans(cards: cards, prices: prices, onBuy: buy),
            // Only to someone who paid, once sales start, or bought twice:
            // before, it would suggest a purchase (Legal Review N-69); to a
            // promotional grant alone, a refund of nothing paid (N-346).
            if (launched && paid || entitlements.boughtLifetimeTwice)
              Padding(
                padding: const EdgeInsets.fromLTRB(8, 16, 16, 0),
                child: RefundHelpLink(
                  key: const ValueKey('lifetime-refund-help'),
                  label: l10n.lifetimeRefundLink,
                ),
              ),
          ],
        ),
      ),
    );
  }

  static Widget? _flow(BuildContext context, PurchaseFlow flow) {
    final l10n = AppLocalizations.of(context);
    return switch (flow) {
      FlowIdle() || FlowBuying() || FlowRestoring() => null,
      FlowAwaitingApproval() => Semantics(
        container: true,
        child: ListTile(
          key: const ValueKey('lifetime-pending'),
          leading: const Icon(Icons.hourglass_top),
          title: Text(l10n.lifetimePending),
          subtitle: Text(l10n.lifetimePendingBody),
        ),
      ),
      FlowUnlocking() => Semantics(
        container: true,
        child: ListTile(
          key: const ValueKey('lifetime-unlocking'),
          leading: const _Spinner(),
          title: Text(l10n.lifetimeUnlocking),
        ),
      ),
      FlowUnlockDelayed() => _Note(
        'lifetime-unlock-delayed',
        Icons.schedule,
        l10n.lifetimeUnlockDelayed,
      ),
      FlowCanceled() => _Note(
        'lifetime-canceled',
        Icons.close,
        l10n.lifetimeCanceled,
      ),
      FlowNotAvailable() => _Note(
        'lifetime-unavailable',
        Icons.schedule,
        l10n.premiumUnavailable,
      ),
      FlowUsedElsewhere(:final plan) => Semantics(
        container: true,
        child: ListTile(
          key: const ValueKey('lifetime-used-elsewhere'),
          leading: const Icon(Icons.home_outlined),
          title: Text(l10n.lifetimeUsedElsewhere),
          subtitle: plan?.subscription ?? false
              ? Text(l10n.premiumUsedElsewhereYearly)
              : null,
        ),
      ),
      FlowNothingRestored() => _Note(
        'lifetime-nothing-restored',
        Icons.search_off,
        l10n.lifetimeNothingRestored,
      ),
      FlowFailed(kind: FailureKind.offline) => _Note(
        'lifetime-offline',
        Icons.cloud_off,
        l10n.lifetimeStoreOffline,
      ),
      FlowFailed(:final kind, :final code) => _Note(
        'lifetime-error',
        Icons.error_outline,
        switch (kind) {
          FailureKind.store => l10n.lifetimeStoreFailed(code),
          FailureKind.offline => l10n.lifetimeStoreOffline,
        },
        error: true,
      ),
    };
  }
}

/// The household has Premium: [status] says which, on a honey sticker
/// under the hero.
class const _Unlocked(
  final String status, {

  /// A free unlock: what it costs and how it ends, and where the privacy
  /// policy explains it.
  required final FreeUnlock? free,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);

    return Padding(
      padding: const EdgeInsets.fromLTRB(
        HlSpace.s4,
        HlSpace.s3,
        HlSpace.s4,
        HlSpace.s2,
      ),
      child: Semantics(
        container: true,
        child: _StatusSurface(
          key: const ValueKey('lifetime-unlocked'),
          child: Padding(
            padding: const EdgeInsets.all(HlSpace.s4),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const MarketMark(icon: Icons.check),
                const SizedBox(width: HlSpace.s3),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // Own nodes: next to the link, text merged into the
                      // card would only be its label, not text, on the web.
                      Semantics(
                        container: true,
                        child: Text(
                          status,
                          style: theme.textTheme.titleMedium?.copyWith(
                            color: marketColors(context).onSelection,
                          ),
                        ),
                      ),
                      if (free != null) ...[
                        const SizedBox(height: HlSpace.s1),
                        Semantics(
                          container: true,
                          child: Text(
                            free == FreeUnlock.betaLifetime
                                ? l10n.premiumBetaLifetimeBody
                                : l10n.premiumBetaBody,
                            key: ValueKey(
                              free == FreeUnlock.betaLifetime
                                  ? 'premium-beta-lifetime-body'
                                  : 'premium-beta-body',
                            ),
                            style: theme.textTheme.bodyMedium?.copyWith(
                              color: marketColors(context).onSelection,
                            ),
                          ),
                        ),
                        LegalLink(
                          key: const ValueKey('premium-beta-privacy'),
                          url: privacyPolicyUrl(
                            Localizations.localeOf(context).languageCode,
                          ).replace(fragment: 'premium-beta'),
                          builder: (context, open) => TextButton(
                            style: withFocusRing(
                              TextButton.styleFrom(
                                foregroundColor: marketColors(context)
                                    .onSelection,
                                padding: EdgeInsets.zero,
                                textStyle: theme.textTheme.bodyMedium?.copyWith(
                                  fontWeight: FontWeight.w600,
                                  decoration: TextDecoration.underline,
                                ),
                              ),
                              marketColors(context).focus,
                            ),
                            onPressed: open,
                            child: Text(l10n.premiumBetaPrivacyLink),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// One line of state with its icon.
class const _StatusSurface({required final Widget child, super.key})
    extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final market = marketColors(context);

    return DecoratedBox(
      decoration: BoxDecoration(
        color: market.selection,
        borderRadius: marketCorners(MarketTokens.round, MarketTokens.tight),
      ),
      child: child,
    );
  }
}

class const _Note(
  final String id,
  final IconData icon,
  final String text, {
  final bool error = false,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final market = marketColors(context);

    return Padding(
      padding: const EdgeInsets.symmetric(
        horizontal: HlSpace.s4,
        vertical: HlSpace.s2,
      ),
      child: Semantics(
        container: true,
        child: Row(
          key: ValueKey(id),
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, color: error ? market.error : market.detail),
            const SizedBox(width: HlSpace.s3),
            Expanded(
              child: Text(
                text,
                style: MarketType.body.copyWith(
                  color: error ? market.error : market.text,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class const _Spinner() extends StatelessWidget {
  @override
  Widget build(BuildContext context) => const SizedBox.square(
    dimension: 18,
    child: CircularProgressIndicator(strokeWidth: 2),
  );
}

TextStyle _display(BuildContext context, double size, {Color? color}) =>
    TextStyle(
      fontFamily: HlFont.display,
      fontSize: size,
      fontWeight: FontWeight.w800,
      height: 1.1,
      letterSpacing: -0.02 * size,
      color: color ?? marketColors(context).text,
    );

class const _Hero({
  required final bool selling,
  required final bool demo,
  required final Widget? example,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final api = context.select<Flags?, bool>(
      (flags) => flags?.isOn(publicApiFlag) ?? false,
    );
    final compact = demo || MediaQuery.sizeOf(context).height < 760;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: HlSpace.s4),
      child: Column(
        children: [
          if (demo) ...[
            example ?? (const MarketPremiumDemo()),
            const SizedBox(height: 8),
          ],
          if (selling)
            Semantics(
              header: true,
              container: true,
              child: ConstrainedBox(
                // Keep "shopping cart" together on a typical phone.
                constraints: BoxConstraints(maxWidth: compact ? 270 : 310),
                child: HlWordWrapText(
                  l10n.premiumHeroTitle,
                  key: const ValueKey('premium-hero-title'),
                  textAlign: TextAlign.center,
                  style: _display(context, compact ? 23 : 27),
                ),
              ),
            )
          else
            // The account line needs its own text node on the web.
            Semantics(
              container: true,
              child: Text(
                (context.watch<Flags?>()?.sharingRequiresPremium ?? false)
                    ? l10n.premiumSharingAccount
                    : l10n.premiumHeroBody,
                key: const ValueKey('premium-hero-body'),
                textAlign: TextAlign.center,
              ),
            ),
          const SizedBox(height: 6),
          Text(
            l10n.premiumBenefitAi,
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: compact ? 14 : 15, height: 1.32),
          ),
          Wrap(
            alignment: WrapAlignment.center,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Text(
                l10n.premiumRequires,
                style: Theme.of(context).textTheme.bodySmall
                    ?.copyWith(fontSize: 12),
                textAlign: TextAlign.center,
              ),
              TextButton(
                key: const ValueKey('premium-help'),
                style: _smallLink(context),
                onPressed: () => unawaited(showPremiumHelp(context, api: api)),
                child: Text(l10n.premiumLearn),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

ButtonStyle _smallLink(BuildContext context) => TextButton.styleFrom(
  minimumSize: const Size(44, 44),
  padding: const EdgeInsets.symmetric(horizontal: 3),
  textStyle: Theme.of(context).textTheme.bodySmall
      ?.copyWith(fontSize: 12, fontWeight: FontWeight.w600),
);

/// Keep prices, purchase, renewal and restore together. The plan tile
/// and the accessible purchase label use the store's formatted amount.
class const _Plans({
  /// The plans on offer, each with a price in [prices]; never empty.
  required final List<PremiumPlan> cards,
  required final Map<PremiumPlan, StorePrice> prices,
  required final void Function(PremiumPlan plan) onBuy,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final language = Localizations.localeOf(context).languageCode;
    final cubit = context.read<PurchaseCubit>();
    final state = context.watch<PurchaseCubit>().state;
    final page = context.read<PremiumPageCubit>();
    final flags = context.watch<Flags?>();
    final wanted = context.select<PremiumPageCubit, PremiumPlan>(
      (c) => c.state.picked,
    );
    // If Yearly is unavailable, Monthly still requires an explicit tap.
    // A subscriber with only the Lifetime upgrade keeps its single action.
    final picked = cards.contains(wanted)
        ? wanted
        : cards.where((plan) => plan != PremiumPlan.monthly).firstOrNull;
    Widget tile(PremiumPlan plan) => _PlanTile(
      plan: plan,
      price: prices[plan]!,
      picked: plan == picked,
      onTap: state.busy ? null : () => page.pick(plan),
    );
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: HlSpace.s4),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (final plan in cards) ...[
            if (plan != cards.first) const SizedBox(height: 8),
            tile(plan),
          ],
          // Say whose account the purchase unlocks before either Buy action
          // (N-350). The connection dialog is optional.
          const SizedBox(height: 8),
          Text(
            (flags?.sharingPending ?? false)
                ? l10n.premiumHeroBody
                : (flags?.sharingRequiresPremium ?? false)
                ? l10n.premiumSharingAccount
                : l10n.premiumAccount,
            key: const ValueKey('premium-account'),
            textAlign: TextAlign.center,
            style: theme.textTheme.bodySmall,
          ),
          const SizedBox(height: 8),
          if (picked != null) ...[
            Text(
              switch (picked) {
                PremiumPlan.yearly => l10n.premiumRenewal,
                PremiumPlan.monthly => l10n.premiumMonthlyRenewal(
                  prices[picked]!.formatted,
                ),
                PremiumPlan.lifetime => l10n.premiumLifetimeValue,
              },
              key: ValueKey('premium-terms-${picked.name}'),
              style: theme.textTheme.bodySmall,
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 8),
            _BuyButton(
              plan: picked,
              price: prices[picked]!.formatted,
              buying: state.flow is FlowBuying,
              onPressed: state.busy ? null : () => onBuy(picked),
            ),
          ],
          Wrap(
            alignment: WrapAlignment.spaceEvenly,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              if (picked != null && picked.subscription)
                TextButton(
                  key: const ValueKey('premium-details'),
                  style: _smallLink(context),
                  onPressed: () => unawaited(
                    showSubscriptionDetails(
                      context,
                      prices[picked]!.formatted,
                      monthly: picked == PremiumPlan.monthly,
                    ),
                  ),
                  child: Text(l10n.premiumDetails),
                ),
              TextButton(
                key: const ValueKey('lifetime-restore'),
                style: _smallLink(context),
                onPressed: state.busy ? null : () => unawaited(cubit.restore()),
                child: state.flow is FlowRestoring
                    ? const _Spinner()
                    : HlWordWrapText(
                        l10n.premiumShortRestore,
                        textAlign: TextAlign.center,
                        semanticsLabel: l10n.lifetimeRestore,
                      ),
              ),
              // Keep the legal links together when the footer wraps.
              Wrap(
                alignment: WrapAlignment.center,
                spacing: HlSpace.s2,
                children: [
                  _Link(
                    'premium-terms',
                    l10n.premiumShortTerms,
                    termsUrl(language),
                    fullLabel: l10n.premiumTermsLink,
                  ),
                  if (appleEulaShown(
                    web: kIsWeb,
                    platform: defaultTargetPlatform,
                  ))
                    _Link(
                      'premium-apple-eula',
                      l10n.premiumShortEula,
                      appleEulaUrl,
                      fullLabel: l10n.premiumAppleEulaLink,
                    ),
                  _Link(
                    'premium-privacy',
                    l10n.premiumShortPrivacy,
                    privacyPolicyUrl(language),
                    fullLabel: l10n.premiumPrivacyLink,
                  ),
                ],
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// One plan with the store's price, exactly as the store formats it;
/// "inkl. MwSt." only for a price in euros (K.13.P.3). Honey while picked.
class const _PlanTile({
  required final PremiumPlan plan,
  required final StorePrice price,
  required final bool picked,

  /// Null while a purchase or restore runs.
  required final VoidCallback? onTap,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);

    final market = marketColors(context);
    final ink = picked ? market.onSelection : market.text;
    final period = switch (plan) {
      PremiumPlan.yearly => l10n.premiumPerYear,
      PremiumPlan.monthly => l10n.premiumPerMonth,
      PremiumPlan.lifetime => l10n.premiumOneTime,
    };
    final title = switch (plan) {
      PremiumPlan.yearly => l10n.premiumYearlyTitle,
      PremiumPlan.monthly => l10n.premiumMonthlyTitle,
      PremiumPlan.lifetime => l10n.premiumLifetimeTitle,
    };
    final small = theme.textTheme.bodySmall?.copyWith(color: ink);
    final content = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Wrap(
          alignment: WrapAlignment.spaceBetween,
          crossAxisAlignment: WrapCrossAlignment.center,
          spacing: 8,
          children: [
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: theme.textTheme.titleSmall?.copyWith(color: ink),
                ),
                Text(
                  price.euro ? l10n.premiumWithVat(period) : period,
                  key: ValueKey('premium-period-${plan.name}'),
                  style: small,
                ),
              ],
            ),
            Text(
              price.formatted,
              key: ValueKey('premium-price-${plan.name}'),
              style: _display(
                context,
                plan == PremiumPlan.yearly ? 24 : 21,
                color: ink,
              ),
            ),
          ],
        ),
        if (plan == PremiumPlan.yearly)
          if (price.monthlyEquivalent case final cost?)
            Padding(
              padding: const EdgeInsets.only(top: HlSpace.s1),
              child: Align(
                alignment: AlignmentDirectional.centerStart,
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 260),
                  child: Text(
                    l10n.premiumYearlyMonthlyCost(cost),
                    style: small,
                  ),
                ),
              ),
            ),
      ],
    );
    const pad = EdgeInsets.symmetric(horizontal: 12, vertical: 8);
    return MergeSemantics(
      key: ValueKey('premium-card-${plan.name}'),
      child: Semantics(
        button: true,
        selected: picked,
        enabled: onTap != null,
        inMutuallyExclusiveGroup: true,
        child: TextButton(
          style: marketControl(market, selected: picked).copyWith(
            alignment: AlignmentDirectional.topStart,
            padding: const WidgetStatePropertyAll(pad),
          ),
          onPressed: onTap,
          child: Row(
            children: [
              Icon(
                picked ? Icons.check_circle : Icons.radio_button_unchecked,
                size: 18,
                color: ink,
              ),
              const SizedBox(width: 10),
              Expanded(child: content),
            ],
          ),
        ),
      ),
    );
  }
}

/// Buy for the picked plan; RevenueCat starts only on this tap (H-67).
class const _BuyButton({
  required final PremiumPlan plan,
  required final String price,
  required final bool buying,
  required final VoidCallback? onPressed,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final action = switch (plan) {
      PremiumPlan.yearly => l10n.premiumBuyYearly(price),
      PremiumPlan.monthly => l10n.premiumBuyMonthly(price),
      PremiumPlan.lifetime => l10n.premiumBuyLifetime(price),
    };
    final key = ValueKey('premium-buy-${plan.name}');
    final market = marketColors(context);

    return MarketButton(
      key: key,
      colors: market,
      label: action,
      busyLabel: buying ? action : null,
      onPressed: onPressed,
    );
  }
}

class const _Link(
  final String id,
  final String label,
  final Uri url, {
  final String? fullLabel,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) => LegalLink(
    key: ValueKey(id),
    url: url,
    builder: (context, open) => TextButton(
      style: fullLabel == null ? null : _smallLink(context),
      onPressed: open,
      child: Text(label, semanticsLabel: fullLabel),
    ),
  );
}

/// The web sells nothing and can't open a store's sheet: the two pages
/// where subscriptions are managed.
class const _ManageOnWeb({required final String language})
    extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return Padding(
      key: const ValueKey('premium-manage-web'),
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(l10n.premiumManageWeb),
          Wrap(
            children: [
              _Link(
                'premium-manage-apple',
                l10n.premiumManageApple,
                appleSubscriptionsUrl,
              ),
              _Link(
                'premium-manage-google',
                l10n.premiumManageGoogle,
                googleSubscriptionsUrl,
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// The guided start's offer: the Premium page only once it can be bought,
/// with the free exit outside the scroll from the first frame.
class const _OnboardingOffer({
  required final Widget? example,
  required final VoidCallback? onPurchased,
  required final bool hasBackButton,
  required final Future<bool> Function() alreadySeen,
  required final Future<void> Function() onShown,
  required final VoidCallback onLeave,
}) extends StatefulWidget {
  @override
  State<_OnboardingOffer> createState() => _OnboardingOfferState();
}

class _OnboardingOfferState() extends State<_OnboardingOffer> {
  var _seenReady = false;
  var _seen = false;
  var _marked = false;
  var _buyHere = false;
  var _left = false;

  @override
  void initState() {
    super.initState();
    unawaited(_readSeen());
  }

  Future<void> _readSeen() async {
    final seen = await widget.alreadySeen();
    if (!mounted) {
      return;
    }
    setState(() {
      _seen = seen;
      _seenReady = true;
    });
  }

  void _follow(OnboardingPaywallChoice choice) {
    if (_left) {
      return;
    }
    if (choice == OnboardingPaywallChoice.skip) {
      // Realtime can deliver the personal row before the store sheet
      // returns. Wait for its result while this offer is still open.
      if (_buyHere &&
          widget.onPurchased != null &&
          context.read<PurchaseCubit>().state.flow is FlowBuying) {
        return;
      }
      _left = true;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) {
          return;
        }
        final purchased = widget.onPurchased;
        if (_buyHere &&
            purchased != null &&
            context.read<PurchaseCubit>().confirmedBuy) {
          purchased();
        } else {
          widget.onLeave();
        }
      });
      return;
    }
    if (choice == OnboardingPaywallChoice.show && !_marked) {
      _marked = true;
      context.read<PremiumPageCubit>().reveal();
      unawaited(widget.onShown());
    }
  }

  @override
  Widget build(BuildContext context) {
    final entitlements = context.watch<Entitlements>();
    final offer = context.watch<PremiumPageCubit>().state.offer;
    final noSale = context.watch<PurchaseCubit>().state.noSale;
    final choice = onboardingPaywallChoice(
      purchasesPossible: !kIsWeb && noSale == null,
      seenReady: _seenReady,
      seen: _seen,
      ownPremium: entitlements.ownPremium,
      offer: offer,
    );
    _follow(choice);
    final l10n = AppLocalizations.of(context);
    return SafeArea(
      top: false,
      child: Column(
        children: [
          if (choice == OnboardingPaywallChoice.show)
            Flexible(
              child: _PremiumView(
                onboarding: true,
                example: widget.example,
                onBuy: () => _buyHere = true,
              ),
            )
          else
            const Spacer(),
          if (!widget.hasBackButton)
            Center(
              child: TextButton(
                key: const ValueKey('onboarding-paywall-not-now'),
                onPressed: widget.onLeave,
                child: HlWordWrapText(
                  choice == OnboardingPaywallChoice.show
                      ? l10n.premiumContinueFree
                      : l10n.yourNameNotNow,
                  textAlign: TextAlign.center,
                ),
              ),
            ),
        ],
      ),
    );
  }
}
