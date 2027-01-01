import 'dart:async';

import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/purchases/entitlements.dart';
import 'package:family_groceries/purchases/purchase_repository.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter/foundation.dart' show immutable;
import 'package:flutter/widgets.dart' show AppLifecycleListener;
import 'package:flutter_bloc/flutter_bloc.dart';

/// Where a purchase or restore stands.
sealed class const PurchaseFlow();

final class const FlowIdle() extends PurchaseFlow;

/// The store's sheet is open.
final class const FlowBuying() extends PurchaseFlow;

/// The store is looking for earlier purchases.
final class const FlowRestoring() extends PurchaseFlow;

/// Ask to Buy or a Play payment that completes later.
final class const FlowAwaitingApproval() extends PurchaseFlow;

/// Bought or restored: waiting for the unlock from Supabase, which arrives
/// once RevenueCat's webhook has recorded it.
final class const FlowUnlocking() extends PurchaseFlow;

/// The unlock takes longer than [unlockWait] (RevenueCat's webhook is late
/// or retrying). Buy stays off for the rest of this app run, until the
/// unlock arrives: the purchase is done and another one would be paid twice.
final class const FlowUnlockDelayed() extends PurchaseFlow;

final class const FlowCanceled() extends PurchaseFlow;

/// The store has no such product (yet, or not in this storefront).
final class const FlowNotAvailable() extends PurchaseFlow;

final class const FlowFailed(final FailureKind kind, final String code)
    extends PurchaseFlow;

/// The store purchase belongs to another account or an earlier household,
/// for good (H-56). [plan] is the plan whose Buy it was; null for a restore.
final class const FlowUsedElsewhere([final PremiumPlan? plan])
    extends PurchaseFlow;

/// A restore found no purchase.
final class const FlowNothingRestored() extends PurchaseFlow;

enum FailureKind() {
  /// The store or RevenueCat refused or failed.
  store,

  /// The store or RevenueCat could not be reached.
  offline,
}

@immutable
class const PurchaseState({
  /// Why this build sells nothing; null where Buy and Restore ask a store.
  final NoSale? noSale,
  final PurchaseFlow flow = const FlowIdle(),
  final Set<SubscriptionPeriod> cancellations = const {},
}) {
  /// A purchase or restore is under way: Buy does nothing. Awaiting approval
  /// is not: iOS never reports a declined Ask to Buy, so Buy asks again.
  bool get busy => switch (flow) {
    FlowBuying() ||
    FlowRestoring() ||
    FlowUnlocking() ||
    FlowUnlockDelayed() => true,
    _ => false,
  };
}

/// How long "unlocking" waits for Supabase's unlock after a purchase.
const unlockWait = Duration(seconds: 60);

/// Snacklist Premium's purchase and restore. It talks to
/// RevenueCat only when the user taps Buy or Restore ([buy], [restore]) for
/// a plan the server's rows allow ([Entitlements.canOffer]): building it, app
/// start and opening the Premium page reach not RevenueCat (Legal Review
/// H-67, K.9.9). The purchase is the signed-in user's: RevenueCat knows them
/// by their user id ([RevenueCatUserId]), and its webhook records them as
/// the buyer. The unlock it shows comes only from Supabase ([Entitlements]).
class PurchaseCubit(
  final PurchaseRepository _store,
  final Entitlements _entitlements,
  final SessionCubit _session, {
  final Analytics? analytics,
}) extends Cubit<PurchaseState> {
  this : super(PurchaseState(noSale: _store.withoutStore)) {
    _user = _userOf(_session.state);
    _observeServerRenewal();
    _sessions = _session.stream.listen(_onSession);
    _unlocks = _entitlements.stream.listen((_) => _onEntitlements());
  }

  GuestStore? get guestStore => switch (_store) {
    final GuestStore store when _user == null => store,
    _ => null,
  };

  late final StreamSubscription<Session> _sessions;
  late final StreamSubscription<EntitlementsState> _unlocks;
  RevenueCatUserId? _user;
  Timer? _unlockTimeout;
  RenewalWatch? _watch;
  SubscriptionPeriod? _serverCancellation;
  // The ledger exposes no update timestamp. Keep the first observation of
  // renewed billing so repeated ledger reads don't hide a later cancellation.
  DateTime? _renewalObservedAt;
  AppLifecycleListener? _lifecycle;

  void _watchRenewals(RevenueCatUserId user) {
    final store = _store;
    if (_watch != null || store is! RenewalSource) {
      return;
    }
    _watch = store.watchCancellations(user, (cancellations, requested) {
      final renewed = _renewalObservedAt;
      if (renewed != null && requested.isAfter(renewed)) {
        _renewalObservedAt = null;
        _serverCancellation = null;
      }
      emit(
        PurchaseState(
          noSale: state.noSale,
          flow: state.flow,
          cancellations: cancellations,
        ),
      );
    });
    _lifecycle = AppLifecycleListener(onResume: refreshRenewals);
  }

  void refreshRenewals() => unawaited(_watch?.refresh());

  void _stopWatching() {
    _lifecycle?.dispose();
    _lifecycle = null;
    _watch?.dispose();
    _watch = null;
    _renewalObservedAt = null;
    _serverCancellation = null;
  }

  SubscriptionPeriod? get _ownPeriod => switch (_entitlements.ownPremium) {
    ActivePremium(
      source: PremiumSource.yearly,
      :final monthly,
      expiresAt: final end?,
    ) =>
      (
        plan: monthly ? PremiumPlan.monthly : PremiumPlan.yearly,
        endSeconds: end.millisecondsSinceEpoch ~/ 1000,
      ),
    _ => null,
  };

  void _observeServerRenewal() {
    final period = _ownPeriod;
    if (period == null) {
      return;
    }
    if (_entitlements.ownPremium case ActivePremium(renews: false)) {
      _serverCancellation = period;
      _renewalObservedAt = null;
    } else if (period == _serverCancellation) {
      _renewalObservedAt ??= _entitlements.clock;
    }
  }

  /// Only the buyer's matching paid period can override a lagging renewal
  /// flag. Supabase still decides access, expiry and what can be bought.
  bool get subscriptionEnding {
    final period = _ownPeriod;
    return period != _serverCancellation &&
        state.cancellations.contains(period);
  }

  /// The plan bought or restored last: the unlock it waits for.
  PremiumPlan _plan = PremiumPlan.yearly;

  /// The plan of the Buy under way; null for a restore.
  PremiumPlan? _buying;

  /// This page visit reached the store with a purchase or a restore.
  /// Closing the paywall after that is not a dismissal. Cleared when the
  /// page opens idle, and when the account changes.
  var _reachedStore = false;

  /// Only a completed Buy and its matching personal entitlement count.
  /// Restores, family plans, promotional grants and a pending store sheet
  /// must not start post-purchase setup.
  bool get confirmedBuy =>
      _reachedStore &&
      state.flow is FlowIdle &&
      switch ((_buying, _entitlements.ownPremium)) {
        (
          PremiumPlan.yearly,
          ActivePremium(source: PremiumSource.yearly, monthly: false),
        ) ||
        (
          PremiumPlan.monthly,
          ActivePremium(source: PremiumSource.yearly, monthly: true),
        ) ||
        (
          PremiumPlan.lifetime,
          ActivePremium(source: PremiumSource.lifetime),
        ) => true,
        _ => false,
      };

  /// True while a purchase is under way, or after one that reached the
  /// store, so the paywall's close is not counted as a dismissal.
  bool get suppressesPaywallDismiss =>
      _reachedStore ||
      switch (state.flow) {
        FlowBuying() ||
        FlowRestoring() ||
        FlowAwaitingApproval() ||
        FlowUnlocking() ||
        FlowUnlockDelayed() => true,
        _ => false,
      };

  static RevenueCatUserId? _userOf(Session session) => switch (session) {
    InHousehold(:final userId) ||
    NeedsHousehold(:final userId) => RevenueCatUserId(userId),
    SessionLoading() || SignedOut() => null,
  };

  /// The user's own rows show what [_plan] unlocks: any premium for the
  /// subscription, Lifetime itself for Lifetime (bought next to a running
  /// yearly plan). A household's plan or grant is not the purchase arriving.
  bool get _arrived => switch (_entitlements.ownPremium) {
    ActivePremium(:final source) => _plan.subscription || source.lasting,
    _ => false,
  };

  /// A flow follows the user, not the household: their purchase unlocks in
  /// every household they are in (job 185), so switching households, or
  /// leaving the last one and starting another, keeps a pending unlock and
  /// with it Buy off, or they would pay twice. Another account (or none)
  /// starts afresh.
  void _onSession(Session session) {
    final user = _userOf(session);
    if (user == _user) {
      return;
    }
    _stopWatching();
    _user = user;
    _reachedStore = false;
    _unlockTimeout?.cancel();
    emit(PurchaseState(noSale: _store.withoutStore));
  }

  void _onEntitlements() {
    _observeServerRenewal();
    if ((state.flow is FlowUnlocking ||
            state.flow is FlowUnlockDelayed ||
            state.flow is FlowAwaitingApproval) &&
        _arrived) {
      if (state.flow is FlowAwaitingApproval && _plan.subscription) {
        if (_user case final user?) {
          _watchRenewals(user);
        }
      }
      _unlockTimeout?.cancel();
      _emit(flow: const FlowIdle());
    }
  }

  /// Buy [plan] for the signed-in user at the time of the tap, only while it
  /// may be offered in the household the session shows.
  Future<void> buy(PremiumPlan plan) async {
    final user = _user;
    if (state.busy ||
        state.noSale != null ||
        !_entitlements.canOffer(Entitlement.premium, plan) ||
        user == null) {
      return;
    }
    _plan = plan;
    _buying = plan;
    analytics?.track('purchase_started', {'product': plan.name});
    _emit(flow: const FlowBuying());
    final outcome = await _store.buy(user, plan);
    if (isClosed || user != _user) {
      // Another account: its page shows nothing of it.
      return;
    }
    switch (outcome) {
      case Bought():
        if (plan.subscription) {
          _watchRenewals(user);
        }
        _reachedStore = true;
        _unlocking();
      case Canceled():
        analytics?.track('purchase_failed', {'reason': 'cancelled'});
        _emit(flow: const FlowCanceled());
      case Pending():
        _emit(flow: const FlowAwaitingApproval());
      case ProductMissing():
        analytics?.track('purchase_failed', {'reason': 'error'});
        _emit(flow: const FlowNotAvailable());
      case StoreProblem():
        analytics?.track('purchase_failed', {'reason': 'error'});
        _failed(outcome);
    }
  }

  /// Restore, while any plan may be offered: it finds the signed-in user's
  /// own purchases of any plan, on any device.
  Future<void> restore() async {
    final user = _user;
    if (state.busy ||
        state.noSale != null ||
        !PremiumPlan.values.any(
          (plan) => _entitlements.canOffer(Entitlement.premium, plan),
        ) ||
        user == null) {
      return;
    }
    _plan = PremiumPlan.yearly;
    _buying = null;
    _emit(flow: const FlowRestoring());
    final outcome = await _store.restore(user);
    if (isClosed || user != _user) {
      return;
    }
    switch (outcome) {
      case Restored():
        _watchRenewals(user);
        _reachedStore = true;
        _unlocking();
      case NothingToRestore():
        _emit(flow: const FlowNothingRestored());
      case StoreProblem():
        _failed(outcome);
    }
  }

  /// The Premium page opens: a note on how the last try ended is old news.
  /// What is still under way stays.
  void pageOpened() {
    switch (state.flow) {
      case FlowCanceled() ||
          FlowNotAvailable() ||
          FlowFailed() ||
          FlowUsedElsewhere() ||
          FlowNothingRestored():
        _reachedStore = false;
        _emit(flow: const FlowIdle());
      case FlowIdle():
        _reachedStore = false;
      case FlowBuying() ||
          FlowRestoring() ||
          FlowAwaitingApproval() ||
          FlowUnlocking() ||
          FlowUnlockDelayed():
        break;
    }
  }

  void _failed(StoreProblem problem) => _emit(
    flow: switch (problem) {
      BelongsElsewhere() => FlowUsedElsewhere(_buying),
      StoreFailed(:final code) => FlowFailed(FailureKind.store, code),
      StoreOffline() => const FlowFailed(FailureKind.offline, 'offline'),
    },
  );

  void _unlocking() {
    if (_arrived) {
      _emit(flow: const FlowIdle());
      return;
    }
    _emit(flow: const FlowUnlocking());
    _unlockTimeout?.cancel();
    _unlockTimeout = Timer(unlockWait, () {
      if (state.flow is FlowUnlocking) {
        _emit(flow: const FlowUnlockDelayed());
      }
    });
  }

  void _emit({required PurchaseFlow flow}) {
    if (!isClosed) {
      emit(
        PurchaseState(
          noSale: state.noSale,
          flow: flow,
          cancellations: state.cancellations,
        ),
      );
    }
  }

  @override
  Future<void> close() async {
    _stopWatching();
    _unlockTimeout?.cancel();
    await _sessions.cancel();
    await _unlocks.cancel();
    await super.close();
  }
}
