import 'package:family_groceries/purchases/purchase_repository.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

/// RevenueCat's SDK as its platform channel sees it: the calls the app makes
/// and the answers of the native side. The SDK itself is not imported here
/// (rule purchases-flutter-only-in-revenuecat-repository).
class FakeRevenueCat() {
  final calls = <MethodCall>[];
  var appUserId = '';

  /// Per note of the account on the server (job 185), how many SDK calls
  /// came before it.
  final notes = <int>[];

  /// The server refuses the next note (offline, signed out).
  var noteFails = false;

  /// The repository's `noteCustomer`.
  Future<void> noteCustomer() async {
    notes.add(calls.length);
    if (noteFails) {
      noteFails = false;
      throw Exception('note_revenuecat_customer failed');
    }
  }

  /// Thrown by the next call to [failAt], as RevenueCat's error code.
  int? fail;
  var failAt = '';
  var transactionId = '2000000123';

  /// Per App User ID, the products it has now: active entitlements. A
  /// purchase adds to the user the SDK is configured or logged in with; no
  /// other user finds it ("Keep with original App User ID").
  final owned = <String, List<String>>{};

  /// Per App User ID, products bought once that are no longer active (a
  /// lapsed yearly plan): RevenueCat still lists them among all purchased
  /// products.
  final lapsed = <String, List<String>>{};

  List<String> get _owned => owned[appUserId] ?? const [];

  /// The products the store has in this storefront (a yearly-only one has
  /// no Lifetime), by the id the SDK reports: Play adds the base plan.
  var products = <String>{lifetimeProductId, yearlyProductId, monthlyProductId};

  var requestDate = '2026-10-31T12:00:00Z';
  var willRenew = true;
  DateTime? expiration;

  Future<void> notifyCustomerInfo() async {
    await TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .handlePlatformMessage(
          'purchases_flutter',
          const StandardMethodCodec().encodeMethodCall(
            MethodCall('Purchases-CustomerInfoUpdated', customerInfo),
          ),
          null,
        );
  }

  Map<String, Object?> get customerInfo => {
    'entitlements': {'all': _entitlements, 'active': _entitlements},
    'allPurchaseDates': <String, Object?>{},
    'activeSubscriptions': <Object?>[],
    'allPurchasedProductIdentifiers': [..._owned, ...?lapsed[appUserId]],
    'nonSubscriptionTransactions': <Object?>[],
    'firstSeen': '2026-10-31T12:00:00Z',
    'originalAppUserId': appUserId,
    'allExpirationDates': <String, Object?>{},
    'requestDate': requestDate,
  };

  Map<String, Object?> get _entitlements => {
    for (final (i, id) in _owned.indexed)
      'premium$i': {
        'identifier': 'premium',
        'isActive': true,
        'willRenew': willRenew,
        'expirationDate': expiration?.toUtc().toIso8601String(),
        'latestPurchaseDate': '2026-10-31T12:00:00Z',
        'originalPurchaseDate': '2026-10-31T12:00:00Z',
        'productIdentifier': id,
        'isSandbox': true,
      },
  };

  /// Each Play subscription carries its base plan and, when set, a free-trial
  /// offer that RevenueCat would pick as its default option.
  var trialOffer = false;
  var missingBase = false;

  Map<String, Object?> _option(String product, {required bool basePlan}) => {
    'id': product.split(':').last + (basePlan ? '' : ':trial'),
    'storeProductId': product,
    'productId': product.split(':').first,
    'pricingPhases': <Object?>[],
    'tags': <Object?>[],
    'isBasePlan': basePlan,
    'isPrepaid': false,
  };

  Future<Object?> handle(MethodCall call) async {
    calls.add(call);
    final args = call.arguments as Map<Object?, Object?>?;
    if (fail case final code? when call.method == failAt) {
      fail = null;
      throw PlatformException(code: '$code', message: 'RevenueCat error');
    }
    switch (call.method) {
      case 'setupPurchases':
        appUserId = args!['appUserId'] as String? ?? 'anonymous';
        return null;
      case 'isAnonymous':
        return appUserId == 'anonymous';
      case 'getAppUserID':
        return appUserId;
      case 'logIn':
        appUserId = args!['appUserID']! as String;
        return {'customerInfo': customerInfo, 'created': false};
      case 'getProductInfo':
        final wanted = (args!['productIdentifiers']! as List).cast<String>();
        return [
          for (final id in products)
            if (wanted.any((w) => id == w || id.startsWith('$w:')))
              {
                'identifier': id,
                'description': 'Snacklist Premium',
                'title': 'Snacklist Premium',
                'price': id == lifetimeProductId ? 29.99 : 9.99,
                'priceString': id == lifetimeProductId ? '29,99 €' : '9,99 €',
                'currencyCode': 'EUR',
                'productCategory': id == lifetimeProductId
                    ? 'NON_SUBSCRIPTION'
                    : 'SUBSCRIPTION',
                if (id.contains(':')) ...{
                  'defaultOption': trialOffer
                      ? _option(id, basePlan: false)
                      : _option(id, basePlan: true),
                  'subscriptionOptions': [
                    if (trialOffer) _option(id, basePlan: false),
                    if (!missingBase) _option(id, basePlan: true),
                  ],
                },
              },
        ];
      case 'purchaseProduct' || 'purchaseSubscriptionOption':
        final product = args!['productIdentifier']! as String;
        (owned[appUserId] ??= []).add(product);
        return {
          'customerInfo': customerInfo,
          'transaction': {
            'transactionIdentifier': transactionId,
            'productIdentifier': product,
            'purchaseDate': '2026-10-31T12:00:00Z',
          },
        };
      case 'invalidateCustomerInfoCache':
        return null;
      case 'getCustomerInfo':
      case 'restorePurchases':
        return customerInfo;
    }
    throw MissingPluginException(call.method);
  }

  List<String> get methods => [for (final c in calls) c.method];
}

/// Puts [native] on RevenueCat's platform channel for the test.
void mockRevenueCat(FakeRevenueCat native) {
  const channel = MethodChannel('purchases_flutter');
  final messenger =
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        ..setMockMethodCallHandler(channel, native.handle);
  addTearDown(() => messenger.setMockMethodCallHandler(channel, null));
}
