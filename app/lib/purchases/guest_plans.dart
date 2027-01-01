part of 'premium_screen.dart';

/// Same store channel, cards, legal destinations and buy labels as More.
/// Only the Buy/Restore callbacks can reach the anonymous SDK path.
class const GuestPlans({required final VoidCallback onFree, super.key})
    extends StatefulWidget {
  @override
  State<GuestPlans> createState() => _GuestPlansState();
}

class _GuestPlansState() extends State<GuestPlans> {
  late Future<StorePrices> _prices = context.read<StorePriceReader>().read();
  var _picked = PremiumPlan.yearly;
  var _busy = false;
  Object? _result;

  Future<void> _purchase(GuestStore store) async {
    setState(() => _busy = true);
    try {
      _result = await store.buyAnonymous(
        _picked,
        () async =>
            mounted &&
            await confirmLifetimeWhileYearly(context, subscriber: true),
      );
    } on Object {
      _result = const StoreOffline();
    } finally {
      if (mounted) {
        setState(() => _busy = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final language = Localizations.localeOf(context).languageCode;
    final store = context.read<PurchaseCubit>().guestStore;
    if (_result is Bought || _result is Restored) {
      return Column(
        children: [
          Text(t.obActive, style: MarketType.section),
          Text(t.obNote),
          FilledButton(onPressed: widget.onFree, child: Text(t.firstBack)),
        ],
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 12,
      children: [
        Text(t.premiumTitle, style: MarketType.cover),
        Text(t.firstConnect),
        Text(t.premiumRequires),
        Text(t.obNote),
        FutureBuilder<StorePrices>(
          future: _prices,
          builder: (context, snapshot) {
            if (snapshot.connectionState != ConnectionState.done) {
              return const LinearProgressIndicator();
            }
            final prices = switch (snapshot.data) {
              PricesRead(:final prices) => prices,
              _ => const <PremiumPlan, StorePrice>{},
            };
            if (prices.isEmpty) {
              return Column(
                children: [
                  Text(t.premiumUnavailable),
                  TextButton(
                    onPressed: () => setState(
                      () => _prices = context.read<StorePriceReader>().read(),
                    ),
                    child: Text(t.retry),
                  ),
                ],
              );
            }
            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: 8,
              children: [
                for (final plan in PremiumPlan.values)
                  if (prices[plan] case final price?)
                    _PlanTile(
                      plan: plan,
                      price: price,
                      picked: _picked == plan,
                      onTap: _busy
                          ? null
                          : () => setState(() => _picked = plan),
                    ),
                if (store == null) Text(t.premiumUnavailable),
                if (prices[_picked] case StorePrice(:final formatted)) ...[
                  Text(switch (_picked) {
                    PremiumPlan.yearly => t.premiumRenewal,
                    PremiumPlan.monthly => t.premiumMonthlyRenewal(formatted),
                    PremiumPlan.lifetime => t.obOnce,
                  }),
                  _BuyButton(
                    plan: _picked,
                    price: formatted,
                    buying: _busy,
                    onPressed: _busy || _result is Pending || store == null
                        ? null
                        : () => unawaited(_purchase(store)),
                  ),
                  if (_picked.subscription)
                    TextButton(
                      onPressed: () => unawaited(
                        showSubscriptionDetails(
                          context,
                          formatted,
                          monthly: _picked == PremiumPlan.monthly,
                        ),
                      ),
                      child: Text(t.premiumDetails),
                    ),
                ],
              ],
            );
          },
        ),
        if (_result != null) Text(_message(t, _result)),
        OutlinedButton(
          onPressed: _busy ? null : widget.onFree,
          child: Text(t.premiumContinueFree),
        ),
        GuestRestore(
          disabled: _busy,
          onBusy: (busy) => setState(() => _busy = busy),
          onResult: (result) => setState(() => _result = result),
        ),
        Text(t.obLimits),
        Wrap(
          children: [
            _Link('guest-terms', t.premiumTermsLink, termsUrl(language)),
            if (appleEulaShown(web: kIsWeb, platform: defaultTargetPlatform))
              _Link('guest-eula', t.premiumAppleEulaLink, appleEulaUrl),
            _Link(
              'guest-privacy',
              t.premiumPrivacyLink,
              privacyPolicyUrl(language),
            ),
          ],
        ),
      ],
    );
  }
}

String _message(AppLocalizations t, Object? outcome) => switch (outcome) {
  Restored() || Bought() => t.obActive,
  Pending() => t.lifetimePending,
  NothingToRestore() => t.lifetimeNothingRestored,
  Canceled() => t.lifetimeCanceled,
  BelongsElsewhere() => t.lifetimeUsedElsewhere,
  StoreOffline() => t.lifetimeStoreOffline,
  StoreFailed(:final code) => t.lifetimeStoreFailed(code),
  _ => t.premiumUnavailable,
};

class const GuestRestore({
  final bool disabled = false,
  final ValueChanged<bool>? onBusy,
  final ValueChanged<RestoreOutcome>? onResult,
  super.key,
}) extends StatefulWidget {
  @override
  State<GuestRestore> createState() => _GuestRestoreState();
}

class _GuestRestoreState() extends State<GuestRestore> {
  var _busy = false;
  RestoreOutcome? _result;
  Future<void> _restore() async {
    final store = context.read<PurchaseCubit>().guestStore;
    widget.onBusy?.call(true);
    setState(() => _busy = true);
    try {
      _result = await store?.restoreAnonymous() ?? const StoreOffline();
    } on Object {
      _result = const StoreOffline();
    }
    if (mounted) {
      setState(() => _busy = false);
      widget.onBusy?.call(false);
      widget.onResult?.call(_result!);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    return Column(
      children: [
        TextButton(
          onPressed: widget.disabled || _busy
              ? null
              : () => unawaited(_restore()),
          child: Text(t.obRestore),
        ),
        if (_result != null && widget.onResult == null)
          Text(_message(t, _result)),
      ],
    );
  }
}
