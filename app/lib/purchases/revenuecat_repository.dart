import 'package:family_groceries/purchases/purchase_repository.dart';
import 'package:flutter/foundation.dart'
    show TargetPlatform, defaultTargetPlatform;
import 'package:flutter/services.dart' show PlatformException;
import 'package:purchases_flutter/purchases_flutter.dart';

/// The App Store and Play Store through RevenueCat (`purchases_flutter`),
/// the only file that may use it (ast-grep rule
/// `purchases-flutter-only-in-revenuecat-repository`). Signed-in customers use
/// their Snacklist id (job 185). OB-W guests omit the id and skip the
/// account RPC. Nothing here runs before the user taps
/// Buy or Restore (Legal Review H-67): not at app start, not when the Premium
/// page opens. A signed-in tap first stores, through [_noteCustomer], that this
/// account's id goes to RevenueCat, so deleting the account deletes its
/// customer there and no other account's id is ever sent. Then it configures
/// the SDK with the user's id, or switches to it with `logIn` when another
/// account signed in on this device since.
/// Switching households changes nothing here. It never learns an e-mail, a
/// name or a device identifier (Legal Review K.9.9 C3, rule
/// `no-revenuecat-customer-data`).
class RevenueCatRepository(
  final String _apiKey,
  final Future<void> Function() _noteCustomer,
) implements RenewalSource, GuestStore {
  /// The one configure call; two taps at once share it.
  Future<void>? _configuring;

  @override
  NoSale? get withoutStore => null;

  /// Whether the server noted the account; without it RevenueCat must not
  /// get its id.
  Future<bool> _noted() async {
    try {
      await _noteCustomer();
      return true;
    } on Exception {
      return false;
    }
  }

  Future<bool> _as(RevenueCatUserId? user) async {
    final first = _configuring == null;
    final configuring = _configuring ??= Purchases.configure(
      PurchasesConfiguration(_apiKey)
        ..appUserID = user?.value
        // Legal: live privacy policy — RevenueCat gets no device identifiers.
        // manualOnly skips the iOS X-Apple-Device-Identifier (IDFV) header;
        // StoreKit 2 buy/restore do not need it (only StoreKit 1 receipts from
        // an Xcode StoreKit Configuration file do; we use StoreKit 2, iOS 17+).
        ..deviceIdentifierCollectionMode =
            DeviceIdentifierCollectionMode.manualOnly
        ..shouldShowInAppMessagesAutomatically = false,
    );
    try {
      await configuring;
    } on Object {
      _configuring = null;
      rethrow;
    }
    // A cached identified customer must never receive a guest purchase.
    if (user == null) {
      return await Purchases.isAnonymous;
    }
    if (!first && await Purchases.appUserID != user.value) {
      await Purchases.logIn(user.value);
    }
    return true;
  }

  /// Loads [plan]'s product by its id, not from the offering: what the page
  /// offers is decided before the tap (store prices, Supabase), and a
  /// storefront without Lifetime simply returns nothing for it.
  @override
  Future<BuyOutcome> buyAnonymous(
    PremiumPlan plan,
    Future<bool> Function() confirm,
  ) => _buy(null, plan, confirm);

  @override
  Future<BuyOutcome> buy(RevenueCatUserId user, PremiumPlan plan) =>
      _buy(user, plan);

  Future<BuyOutcome> _buy(
    RevenueCatUserId? user,
    PremiumPlan plan, [
    Future<bool> Function()? confirm,
  ]) async {
    if (user != null && !await _noted()) {
      return const StoreOffline();
    }
    final StoreProduct? product;
    try {
      if (!await _as(user)) {
        return const StoreOffline();
      }
      if (confirm != null &&
          plan == PremiumPlan.lifetime &&
          (await Purchases.getCustomerInfo()).activeSubscriptions.isNotEmpty &&
          !await confirm()) {
        return const Canceled();
      }
      final found = await Purchases.getProducts(
        [plan.productId],
        productCategory: switch (plan) {
          PremiumPlan.yearly ||
          PremiumPlan.monthly => ProductCategory.subscription,
          PremiumPlan.lifetime => ProductCategory.nonSubscription,
        },
      );
      product = found.where((p) => plan.owns(p.identifier)).firstOrNull;
    } on PlatformException catch (e) {
      return switch (_codeOf(e)) {
        PurchasesErrorCode.networkError ||
        PurchasesErrorCode.offlineConnectionError ||
        PurchasesErrorCode.storeProblemError ||
        PurchasesErrorCode.purchaseNotAllowedError ||
        PurchasesErrorCode.apiEndpointBlocked => const StoreOffline(),
        _ => const ProductMissing(),
      };
    }
    if (product == null) {
      return const ProductMissing();
    }
    try {
      final params = _paramsFor(plan, product);
      if (params == null) {
        return const ProductMissing();
      }
      final result = await Purchases.purchase(params);
      if (user == null &&
          !result.customerInfo.entitlements.active.values.any(
            (e) => plan.owns(e.productIdentifier),
          )) {
        return const Pending();
      }
      return const Bought();
    } on PlatformException catch (e) {
      return switch (_codeOf(e)) {
        PurchasesErrorCode.purchaseCancelledError => const Canceled(),
        PurchasesErrorCode.paymentPendingError => const Pending(),
        final code => _failure(code),
      };
    }
  }

  @override
  Future<RestoreOutcome> restoreAnonymous() => _restore(null);

  @override
  Future<RestoreOutcome> restore(RevenueCatUserId user) => _restore(user);

  Future<RestoreOutcome> _restore(RevenueCatUserId? user) async {
    if (user != null && !await _noted()) {
      return const StoreOffline();
    }
    try {
      if (!await _as(user)) {
        return const StoreOffline();
      }
      final info = await Purchases.restorePurchases();
      // Only what is active now: allPurchasedProductIdentifiers also lists
      // lapsed subscriptions, and their unlock would never come. By product,
      // as the server reads it, not by entitlement id; a promotional grant
      // is active too, and the server shows it as well.
      return info.entitlements.active.values.any(
            (e) => PremiumPlan.values.any(
              (plan) => plan.owns(e.productIdentifier),
            ),
          )
          ? const Restored()
          : const NothingToRestore();
    } on PlatformException catch (e) {
      return _failure(_codeOf(e));
    }
  }

  @override
  RenewalWatch watchCancellations(
    RevenueCatUserId user,
    void Function(Set<SubscriptionPeriod>, DateTime requested) changed,
  ) {
    var disposed = false;
    DateTime? latest;
    void receive(CustomerInfo info) {
      // The SDK replays its last update on registration. Never apply another
      // account's snapshot or an older fetch that finished after an update.
      final requested = DateTime.parse(info.requestDate);
      if (disposed ||
          info.originalAppUserId != user.value ||
          (latest != null && requested.isBefore(latest!))) {
        return;
      }
      latest = requested;
      changed({
        for (final item in info.entitlements.active.values)
          if (!item.willRenew)
            if (DateTime.tryParse(item.expirationDate ?? '') case final end?)
              for (final plan in PremiumPlan.values)
                if (plan.subscription && plan.owns(item.productIdentifier))
                  (plan: plan, endSeconds: end.millisecondsSinceEpoch ~/ 1000),
      }, requested);
    }

    Purchases.addCustomerInfoUpdateListener(receive);
    return (
      refresh: () async {
        try {
          await Purchases.invalidateCustomerInfoCache();
          if (!disposed) {
            receive(await Purchases.getCustomerInfo());
          }
        } on PlatformException {
          // Offline: keep the current status until the next update.
        }
      },
      dispose: () {
        disposed = true;
        Purchases.removeCustomerInfoUpdateListener(receive);
      },
    );
  }

  /// Play's base plan, never RevenueCat's default option: that picks a free
  /// trial or intro offer once Play has one, while the page shows the base
  /// plan's price. iOS products have no options.
  static PurchaseParams? _paramsFor(PremiumPlan plan, StoreProduct product) {
    if (!plan.subscription || defaultTargetPlatform != TargetPlatform.android) {
      return PurchaseParams.storeProduct(product);
    }
    // A missing base plan must never fall back to a discounted default.
    final option = product.subscriptionOptions
        ?.where((o) => o.isBasePlan && o.id == plan.playBasePlanId)
        .firstOrNull;
    return option == null ? null : PurchaseParams.subscriptionOption(option);
  }

  static PurchasesErrorCode _codeOf(PlatformException e) =>
      num.tryParse(e.code) == null
      ? PurchasesErrorCode.unknownError
      : PurchasesErrorHelper.getErrorCode(e);

  /// "Keep with original App User ID" (an Ops setting) makes RevenueCat
  /// refuse a store purchase that another account (or, from before job 185,
  /// a household) has.
  static StoreProblem _failure(PurchasesErrorCode code) => switch (code) {
    PurchasesErrorCode.receiptAlreadyInUseError ||
    PurchasesErrorCode.receiptInUseByOtherSubscriberError =>
      const BelongsElsewhere(),
    PurchasesErrorCode.networkError ||
    PurchasesErrorCode.offlineConnectionError => const StoreOffline(),
    _ => StoreFailed(code.name),
  };
}
