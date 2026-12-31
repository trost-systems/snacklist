import 'package:family_groceries/core/environment.dart';
import 'package:family_groceries/core/language.dart';
import 'package:family_groceries/core/legal_links.dart';
import 'package:family_groceries/design/inline_link.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/purchases/entitlements.dart';
import 'package:family_groceries/purchases/onboarding_paywall.dart';
import 'package:family_groceries/purchases/premium_page_cubit.dart';
import 'package:family_groceries/purchases/premium_server.dart';
import 'package:family_groceries/purchases/purchase_cubit.dart';
import 'package:family_groceries/purchases/purchase_repository.dart';
import 'package:family_groceries/purchases/store_prices.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../core/fake_launcher.dart';
import '../more/more_harness.dart';
import 'fakes.dart';

void main() {
  setUpAll(fakeSupabase);

  Finder key(String k) => find.byKey(ValueKey(k));

  /// Every state key the page can show; each test names the ones it expects.
  const stateKeys = {
    'lifetime-unlocked',
    'lifetime-pending',
    'lifetime-unlocking',
    'lifetime-unavailable',
    'lifetime-offline',
    'lifetime-error',
    'lifetime-canceled',
    'lifetime-used-elsewhere',
    'lifetime-nothing-restored',
    'lifetime-web',
    'lifetime-checking',
    'lifetime-bought-twice',
    'premium-unavailable',
    'premium-billing-issue',
    'premium-lifetime-while-yearly',
    'premium-two-yearly',
  };

  void shows(Set<String> expected) {
    for (final k in stateKeys) {
      expect(
        key(k),
        expected.contains(k) ? findsOneWidget : findsNothing,
        reason: k,
      );
    }
  }

  bool enabled(WidgetTester tester, String k) => tester
      .widget<TextButton>(
        find.descendant(
          of: key(k),
          matching: find.byType(TextButton),
          matchRoot: true,
        ),
      )
      .enabled;

  /// Picks the Lifetime tile; Buy then buys Lifetime.
  Future<void> pickLifetime(WidgetTester tester) async {
    await tester.tap(key('premium-card-lifetime'));
    await tester.pump();
  }

  Future<More> openLifetime(
    WidgetTester tester, {
    FakePurchaseRepository? store,
    FakeEntitlementsSource? entitlements,
    AppLanguage? language,
    FakePremiumServer? premium,
    FakeStorePrices? prices,
    Set<String> flags = const {},
  }) => pumpMore(
    tester,
    location: premiumPath,
    // Tall enough that the page's lazy list builds every block.
    size: const Size(390, 2600),
    premium: premium,
    prices: prices,
    store: store,
    entitlements: entitlements,
    language: language,
    flags: flags,
  );

  // The keyboard-focusable inline link is a WidgetSpan. Read its label
  // in place of the object replacement character in the rendered sentence.
  String warningText(WidgetTester tester) {
    final warning = key('premium-lifetime-warning-manage');
    final body = tester.widget<Text>(
      find.descendant(of: warning, matching: find.byType(Text)).first,
    );
    final link = tester.widget<InlineLink>(
      find.descendant(of: warning, matching: find.byType(InlineLink)),
    );
    return body.textSpan!.toPlainText().replaceFirst('\uFFFC', link.text);
  }

  testWidgets('offers three plans with the store prices, asking RevenueCat '
      'nothing (H-67)', (tester) async {
    final more = await openLifetime(tester);
    expect(key('lifetime-screen'), findsOneWidget);
    expect(
      find.bySemanticsLabel('Vom KI-Chat bis zum Einkaufswagen'),
      findsOneWidget,
    );
    expect(
      find.textContaining('Verbinde deinen KI-Assistenten'),
      findsOneWidget,
    );
    expect(find.text('KI-Assistent nicht enthalten.'), findsOneWidget);
    expect(find.textContaining(RegExp('Anfragen|MCP|API')), findsNothing);
    expect(
      find.textContaining(RegExp('ChatGPT|Claude|Gemini|Copilot')),
      findsNothing,
      reason: 'no assistant brand on the paywall (Legal Review N-67)',
    );
    expect(
      find.descendant(
        of: key('lifetime-screen'),
        matching: find.textContaining('Alexa', findRichText: true),
      ),
      findsNothing,
      reason: 'Alexa stays free (Legal Review N-27)',
    );
    expect(find.textContaining('Google Assistant'), findsNothing);
    expect(enabled(tester, 'premium-buy-yearly'), isTrue);
    expect(key('premium-buy-lifetime'), findsNothing, reason: 'one Buy');
    expect(more.purchases.repository.calls, isEmpty);
    expect(more.purchases.storePrices.reads, 1, reason: 'one store query');
    shows({});
  });

  testWidgets('three stacked plans, yearly picked; picking Lifetime '
      'switches Buy and the terms', (tester) async {
    final semantics = tester.ensureSemantics();
    final more = await openLifetime(tester);
    final yearly = tester.getRect(key('premium-card-yearly'));
    final lifetime = tester.getRect(key('premium-card-lifetime'));
    final monthly = tester.getRect(key('premium-card-monthly'));
    expect(yearly.bottom, lessThan(monthly.top));
    expect(monthly.bottom, lessThan(lifetime.top));
    expect(
      tester.getSemantics(key('premium-card-monthly')),
      isSemantics(isButton: true, isSelected: false),
    );
    expect(find.text('Jährlich abschließen · 24,99 €'), findsOneWidget);
    expect(
      tester.getBottomLeft(key('premium-terms-yearly')).dy,
      lessThan(tester.getTopLeft(key('premium-buy-yearly')).dy),
    );
    expect(
      tester.getSemantics(key('premium-card-yearly')),
      isSemantics(
        isButton: true,
        isSelected: true,
        isInMutuallyExclusiveGroup: true,
      ),
    );
    expect(
      tester.getSemantics(key('premium-card-lifetime')),
      isSemantics(isButton: true, isSelected: false),
    );
    expect(key('premium-terms-yearly'), findsOneWidget);
    expect(key('premium-terms-lifetime'), findsNothing);
    await pickLifetime(tester);
    expect(key('premium-buy-yearly'), findsNothing);
    expect(enabled(tester, 'premium-buy-lifetime'), isTrue);
    expect(find.bySemanticsLabel('Lifetime kaufen · 149,99 €'), findsOneWidget);
    expect(find.text('Einmal zahlen, kein Abo.'), findsOneWidget);
    expect(key('premium-terms-yearly'), findsNothing);
    expect(
      tester.getSemantics(key('premium-card-lifetime')),
      isSemantics(isSelected: true),
    );
    expect(
      tester.getSemantics(key('premium-card-yearly')),
      isSemantics(isSelected: false),
    );
    expect(more.purchases.repository.calls, isEmpty, reason: 'only picked');
    expect(key('lifetime-restore'), findsOneWidget);
    expect(key('premium-terms'), findsOneWidget);
    expect(key('premium-privacy'), findsOneWidget);
    semantics.dispose();
  });

  for (final on in [false, true]) {
    testWidgets('the API is secondary in the help dialog, public-api $on', (
      tester,
    ) async {
      await openLifetime(tester, flags: {if (on) 'public-api'});
      expect(key('premium-api'), findsNothing);
      await tester.tap(key('premium-help'));
      await tester.pumpAndSettle();
      expect(key('premium-household'), findsOneWidget);
      expect(
        find.textContaining('Premium gilt für dein Konto'),
        findsOneWidget,
      );
      expect(key('premium-api'), on ? findsOneWidget : findsNothing);
      final example = find.textContaining('Mit der Snacklist API');
      expect(example, findsNothing);
      if (on) {
        await tester.tap(key('premium-api'));
        await tester.pumpAndSettle();
        expect(example, findsOneWidget);
      }
    });
  }

  testWidgets(
    'English explains whose assistant it is and copies the connection question',
    (tester) async {
      final more = await openLifetime(tester, language: AppLanguage.en);
      expect(find.text('From AI chat to shopping cart'), findsOneWidget);
      expect(
        find.textContaining('Connect your own AI assistant'),
        findsOneWidget,
      );
      expect(find.text('AI assistant not included.'), findsOneWidget);
      expect(find.textContaining(RegExp('requests|MCP|API')), findsNothing);
      await tester.tap(key('premium-help'));
      await tester.pumpAndSettle();
      expect(
        find.textContaining('To see if your AI assistant can connect'),
        findsOneWidget,
      );
      expect(
        find.textContaining('Premium applies to your account'),
        findsOneWidget,
      );
      final prompt = tester
          .widget<SelectableText>(find.byType(SelectableText))
          .data!;
      expect(prompt, contains(Environment.mcpUrl));
      expect(prompt, contains('directory'));
      expect(prompt, isNot(contains(RegExp('ChatGPT|Claude|peter'))));
      String? copied;
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform,
        (call) async {
          if (call.method == 'Clipboard.setData') {
            copied =
                (call.arguments as Map<Object?, Object?>)['text'] as String?;
          }
          return null;
        },
      );
      await tester.tap(key('premium-copy'));
      await tester.pumpAndSettle();
      expect(copied, prompt);
      expect(more.purchases.repository.calls, isEmpty);
    },
  );

  testWidgets('buy, unlocking, unlocked for the household', (tester) async {
    final store = FakePurchaseRepository()..hold = true;
    final more = await openLifetime(tester, store: store);
    await pickLifetime(tester);
    await tester.tap(key('premium-buy-lifetime'));
    await tester.pump();
    expect(store.buys, ['peter']);
    expect(enabled(tester, 'premium-buy-lifetime'), isFalse);
    await tester.tap(key('premium-buy-lifetime'), warnIfMissed: false);
    expect(store.buys, hasLength(1), reason: 'no second purchase');

    store.held.single.complete(const Bought());
    await tester.pump();
    shows({'lifetime-unlocking'});
    expect(find.text('Wird freigeschaltet …'), findsOneWidget);
    expect(enabled(tester, 'premium-buy-lifetime'), isFalse);

    more.purchases.unlock();
    await tester.pumpAndSettle();
    shows({'lifetime-unlocked'});
    expect(find.text('Snacklist Premium Lifetime'), findsOneWidget);
    expect(key('premium-buy-lifetime'), findsNothing);
    expect(key('lifetime-restore'), findsNothing);
  });

  testWidgets('Ask to Buy: waiting for approval', (tester) async {
    final more = await openLifetime(
      tester,
      store: FakePurchaseRepository(bought: const Pending()),
    );
    await pickLifetime(tester);
    await tester.tap(key('premium-buy-lifetime'));
    await tester.pump();
    shows({'lifetime-pending'});
    expect(find.text('Wartet auf Bestätigung'), findsOneWidget);
    // iOS never reports a declined request: Buy asks again.
    expect(enabled(tester, 'premium-buy-lifetime'), isTrue);
    expect(enabled(tester, 'lifetime-restore'), isTrue);
    await tester.tap(key('premium-buy-lifetime'));
    expect(more.purchases.repository.buys, hasLength(2));
  });

  testWidgets('canceled quietly, buy again', (tester) async {
    await openLifetime(
      tester,
      store: FakePurchaseRepository(bought: const Canceled()),
    );
    await pickLifetime(tester);
    await tester.tap(key('premium-buy-lifetime'));
    await tester.pump();
    shows({'lifetime-canceled'});
    expect(enabled(tester, 'premium-buy-lifetime'), isTrue);
  });

  testWidgets('the store refuses: error with its code, Buy tries again', (
    tester,
  ) async {
    final more = await openLifetime(
      tester,
      store: FakePurchaseRepository(bought: const StoreFailed('E42')),
    );
    await pickLifetime(tester);
    await tester.tap(key('premium-buy-lifetime'));
    await tester.pump();
    shows({'lifetime-error'});
    expect(find.text('Der Kauf hat nicht geklappt (E42).'), findsOneWidget);
    expect(enabled(tester, 'premium-buy-lifetime'), isTrue);
    await tester.tap(key('premium-buy-lifetime'));
    await tester.pump();
    expect(more.purchases.repository.buys, hasLength(2));
  });

  testWidgets('the store is offline: says so after the tap', (tester) async {
    await openLifetime(
      tester,
      store: FakePurchaseRepository(bought: const StoreOffline()),
    );
    shows({});
    await pickLifetime(tester);
    await tester.tap(key('premium-buy-lifetime'));
    await tester.pump();
    shows({'lifetime-offline'});
    expect(
      find.text('Der Store ist gerade nicht erreichbar. Prüfe die Verbindung.'),
      findsOneWidget,
    );
    expect(enabled(tester, 'premium-buy-lifetime'), isTrue);
  });

  testWidgets('not in the store yet: coming soon after the tap', (
    tester,
  ) async {
    final store = FakePurchaseRepository(bought: const ProductMissing());
    await openLifetime(tester, store: store);
    shows({});
    await pickLifetime(tester);
    await tester.tap(key('premium-buy-lifetime'));
    await tester.pump();
    shows({'lifetime-unavailable'});
    expect(
      find.text('Snacklist Premium ist gerade nicht verfügbar.'),
      findsOneWidget,
    );
    expect(key('lifetime-restore'), findsOneWidget);
    store.bought = const Canceled();
    await tester.tap(key('premium-buy-lifetime'));
    await tester.pump();
    shows({'lifetime-canceled'});
  });

  /// N-53: while nothing is sold, the page names no price and offers no
  /// purchase of any kind.
  /// Legal Review's final texts (2026-11-03): before sales start the page
  /// says nothing about buying, coming soon or thanks.
  void expectHiddenBeforeSales() {
    for (final hidden in [
      'bald verfügbar',
      'kaufst du in der iPhone- oder Android-App',
      'Danke!',
      'coming soon',
      'You can buy Snacklist Premium',
      'Thank you!',
    ]) {
      expect(find.textContaining(hidden), findsNothing, reason: hidden);
    }
  }

  /// Legal Review N-68: while nothing can be bought, the hero keeps its body
  /// but not the buying slogan.
  void expectBetaHero() {
    expect(key('premium-hero-body'), findsOneWidget);
    expect(key('premium-hero-title'), findsNothing);
    expect(
      find.bySemanticsLabel('Vom KI-Chat bis zum Einkaufswagen'),
      findsNothing,
    );
  }

  void expectNothingForSale() {
    for (final plan in PremiumPlan.values) {
      expect(key('premium-price-${plan.name}'), findsNothing);
      expect(key('premium-buy-${plan.name}'), findsNothing);
      expect(key('premium-card-${plan.name}'), findsNothing);
    }
    for (final price in ['€', '24,99', '149,99']) {
      expect(
        find.textContaining(price, findRichText: true),
        findsNothing,
        reason: price,
      );
    }
    expect(find.byType(FilledButton), findsNothing);
    expect(key('lifetime-restore'), findsNothing);
    expect(key('premium-household'), findsNothing);
    expect(key('premium-account'), findsNothing);
    expectHiddenBeforeSales();
  }

  testWidgets('N-53: the purchase define off shows the hero, no price, no '
      'Buy, no Restore', (tester) async {
    final store = FakePurchaseRepository(withoutStore: const PurchasesNotYet());
    final more = await openLifetime(tester, store: store);
    shows({});
    expectBetaHero();
    expectNothingForSale();
    expect(store.calls, isEmpty, reason: 'no store is asked');
    expect(more.purchases.storePrices.reads, 0);
  });

  testWidgets('N-53: premium_offer off shows the hero, no price, no Buy, no '
      'Restore', (tester) async {
    final more = await openLifetime(
      tester,
      premium: FakePremiumServer(offer: false),
    );
    shows({});
    expectBetaHero();
    expectNothingForSale();
    expect(more.purchases.storePrices.reads, 0);
    expect(more.purchases.repository.calls, isEmpty);
  });

  testWidgets('the web before sales start: the hero only, not where to buy', (
    tester,
  ) async {
    await openLifetime(
      tester,
      store: FakePurchaseRepository(withoutStore: const PurchasesUnsupported()),
      premium: FakePremiumServer(offer: false),
    );
    shows({});
    expectBetaHero();
    expectNothingForSale();
  });

  for (final (what, store) in [
    ('bought', FakePurchaseRepository(bought: const BelongsElsewhere())),
    ('restored', FakePurchaseRepository(restored: const BelongsElsewhere())),
  ]) {
    testWidgets('$what in another household: says so, refund help', (
      tester,
    ) async {
      await openLifetime(tester, store: store);
      await pickLifetime(tester);
      await tester.tap(
        key(what == 'bought' ? 'premium-buy-lifetime' : 'lifetime-restore'),
      );
      await tester.pumpAndSettle();
      shows({'lifetime-used-elsewhere'});
      expect(
        find.text(
          'Dieser Kauf gehört zu einem anderen Konto oder zu einem früheren '
          'Haushalt und bleibt dort. Hier schaltet er nichts frei.',
        ),
        findsOneWidget,
      );
      expect(
        find.textContaining('Abo über ein anderes Konto'),
        findsNothing,
        reason: 'the yearly-plan subtitle is for a yearly Buy only',
      );
      expect(key('lifetime-refund-help'), findsOneWidget);
    });
  }

  testWidgets('a yearly Buy used elsewhere keeps the yearly-plan subtitle', (
    tester,
  ) async {
    await openLifetime(
      tester,
      store: FakePurchaseRepository(bought: const BelongsElsewhere()),
    );
    await tester.tap(key('premium-buy-yearly'));
    await tester.pumpAndSettle();
    shows({'lifetime-used-elsewhere'});
    expect(find.textContaining('Abo über ein anderes Konto'), findsOneWidget);
  });

  testWidgets("the store says the purchase is elsewhere's", (tester) async {
    await openLifetime(
      tester,
      store: FakePurchaseRepository(bought: const BelongsElsewhere()),
    );
    await pickLifetime(tester);
    await tester.tap(key('premium-buy-lifetime'));
    await tester.pumpAndSettle();
    shows({'lifetime-used-elsewhere'});
  });

  testWidgets('while the unlock is unknown there is no Buy and no Restore', (
    tester,
  ) async {
    final rows = FakeEntitlementsSource(unlockedNow: true)..offline = true;
    final more = await openLifetime(tester, entitlements: rows);
    shows({'lifetime-checking'});
    expect(key('premium-buy-lifetime'), findsNothing);
    expect(key('lifetime-restore'), findsNothing);
    rows
      ..offline = false
      ..change();
    await tester.pumpAndSettle();
    shows({'lifetime-unlocked'});
    expect(
      key('premium-buy-lifetime'),
      findsNothing,
      reason: 'the partner bought',
    );
    expect(more.purchases.repository.calls, isEmpty);
  });

  testWidgets('a member who did not buy never sees Buy once unlocked', (
    tester,
  ) async {
    final more = await openLifetime(tester);
    expect(key('premium-buy-yearly'), findsOneWidget);
    // The partner's purchase arrives over Realtime.
    more.purchases.unlock();
    await tester.pumpAndSettle();
    shows({'lifetime-unlocked'});
    expect(find.byType(FilledButton), findsNothing);
    expect(key('lifetime-restore'), findsNothing);
  });

  testWidgets('an unlocked household never asks the store', (tester) async {
    final more = await openLifetime(
      tester,
      entitlements: FakeEntitlementsSource(unlockedNow: true),
    );
    shows({'lifetime-unlocked'});
    expect(more.purchases.repository.calls, isEmpty);
  });

  testWidgets('bought twice: a note, and the refund help', (tester) async {
    await openLifetime(
      tester,
      entitlements: FakeEntitlementsSource()
        ..userRows['peter'] = [
          {'kind': 'lifetime', 'source': 'purchase'},
          {'kind': 'lifetime', 'source': 'purchase'},
        ],
    );
    shows({'lifetime-unlocked', 'lifetime-bought-twice'});
    expect(
      find.text(
        'Snacklist Lifetime wurde mehr als einmal gekauft. Einen der Käufe '
        'kannst du dir erstatten lassen.',
      ),
      findsOneWidget,
    );
    await tester.tap(key('lifetime-refund-help'));
    await tester.pumpAndSettle();
    expect(key('refund-help'), findsOneWidget);
    expect(
      find.byWidgetPredicate(
        (w) => w is MarketMenuSheet && w.title == 'Kauf zurückfordern',
      ),
      findsOneWidget,
    );
    expect(
      find.text(
        'Snacklist Premium gehört zu deinem Konto. Käufe im App Store '
        'erstattet nur Apple. Bei Google Play '
        'beantragst du die Erstattung in den ersten 48 Stunden bei Google; '
        'danach schreib uns an support@snacklist.app, wir prüfen jede Anfrage '
        'einzeln. Deine gesetzlichen Rechte bleiben unberührt.',
      ),
      findsOneWidget,
    );
    expect(find.textContaining('Erstatten können wir'), findsNothing);
    expect(find.textContaining('reportaproblem.apple.com'), findsOneWidget);
    expect(
      find.text(
        'Android, in den ersten 48 Stunden: Öffne Google Play, tippe auf dein '
        'Profilbild, dann „Zahlungen und Abos“, „Budget und '
        'Bestellverlauf“, wähle Snacklist Premium und „Problem melden“. '
        'Danach schreib uns mit der Bestellnummer (beginnt mit „GPA.“) oder '
        'der E-Mail-Adresse deines Google-Kontos.',
      ),
      findsOneWidget,
    );
    expect(
      find.textContaining('Ich habe für Snacklist Premium doppelt bezahlt'),
      findsOneWidget,
    );
    expect(key('refund-apple'), findsOneWidget);
    expect(key('refund-google'), findsOneWidget);
    expect(find.text('Mehr in den häufigen Fragen'), findsOneWidget);
    expect(
      tester.widget<LegalLink>(key('refund-faq')).url,
      Uri.parse('https://snacklist.app/support'),
    );
  });

  testWidgets('a promotional grant and a purchase are not bought twice', (
    tester,
  ) async {
    await openLifetime(
      tester,
      entitlements: FakeEntitlementsSource()
        ..rowsNow = [
          {'kind': 'lifetime', 'source': 'purchase'},
          promotionalRow(),
        ],
    );
    shows({'lifetime-unlocked'});
  });

  testWidgets('bought twice in English', (tester) async {
    await openLifetime(
      tester,
      language: AppLanguage.en,
      entitlements: FakeEntitlementsSource()
        ..userRows['peter'] = [
          {'kind': 'lifetime', 'source': 'purchase'},
          {'kind': 'lifetime', 'source': 'purchase'},
        ],
    );
    expect(
      find.text(
        'Snacklist Lifetime was bought more than once. One of the purchases '
        'can be refunded.',
      ),
      findsOneWidget,
    );
  });

  testWidgets('the refund help in English', (tester) async {
    await openLifetime(
      tester,
      language: AppLanguage.en,
      entitlements: FakeEntitlementsSource(unlockedNow: true),
    );
    await tester.tap(key('lifetime-refund-help'));
    await tester.pumpAndSettle();
    expect(find.text('Request a refund'), findsOneWidget);
    expect(
      find.text(
        'Snacklist Premium belongs to your account. '
        'Only Apple refunds App Store purchases. For Google Play, ask Google '
        'within 48 hours of buying; after that, email us at '
        "support@snacklist.app and we'll look at your request. Your statutory "
        'rights are not affected.',
      ),
      findsOneWidget,
    );
    expect(
      find.text(
        'Android, within 48 hours: open Google Play, tap your profile picture, '
        'then “Payments & subscriptions”, “Budget & order history”, choose '
        'Snacklist Premium and “Report a problem”. After that, email us with '
        "the order number (it starts with “GPA.”) or your Google account's "
        'email address.',
      ),
      findsOneWidget,
    );
    expect(find.textContaining("We can't refund"), findsNothing);
    expect(find.text('Ask Apple'), findsOneWidget);
    expect(find.text('Ask Google'), findsOneWidget);
    expect(find.text('More in the FAQ'), findsOneWidget);
    expect(
      tester.widget<LegalLink>(key('refund-faq')).url,
      Uri.parse('https://snacklist.app/en/support'),
    );
  });

  testWidgets('restore finds nothing', (tester) async {
    await openLifetime(tester);
    await tester.tap(key('lifetime-restore'));
    await tester.pump();
    shows({'lifetime-nothing-restored'});
    expect(find.text('Kein früherer Kauf gefunden.'), findsOneWidget);
  });

  testWidgets('restore unlocks an earlier purchase', (tester) async {
    final more = await openLifetime(
      tester,
      store: FakePurchaseRepository(restored: const Restored()),
    );
    await tester.tap(key('lifetime-restore'));
    await tester.pump();
    shows({'lifetime-unlocking'});
    expect(more.purchases.repository.restores, ['peter']);
    more.purchases.unlock();
    await tester.pumpAndSettle();
    shows({'lifetime-unlocked'});
  });

  testWidgets('the web app sells nothing, says where to buy', (tester) async {
    final store = FakePurchaseRepository(
      withoutStore: const PurchasesUnsupported(),
    );
    await openLifetime(tester, store: store);
    shows({'lifetime-web'});
    expect(
      find.text(
        'Snacklist Premium kaufst du in der iPhone- oder Android-App. Danach '
        'ist es auch hier für dein Konto freigeschaltet.',
      ),
      findsOneWidget,
    );
    expect(key('premium-buy-lifetime'), findsNothing);
    expect(key('lifetime-restore'), findsNothing);
    expect(store.calls, isEmpty);
  });

  testWidgets('the web app in English says where to buy', (tester) async {
    await openLifetime(
      tester,
      store: FakePurchaseRepository(withoutStore: const PurchasesUnsupported()),
      language: AppLanguage.en,
    );
    expect(
      find.text(
        'You can buy Snacklist Premium in the iPhone or Android app. It is '
        'then unlocked here too, for your account.',
      ),
      findsOneWidget,
    );
  });

  testWidgets('the web app shows the unlock the household has', (tester) async {
    await openLifetime(
      tester,
      store: FakePurchaseRepository(withoutStore: const PurchasesUnsupported()),
      entitlements: FakeEntitlementsSource(unlockedNow: true),
    );
    shows({'lifetime-web', 'lifetime-unlocked'});
  });

  testWidgets('English', (tester) async {
    final store = FakePurchaseRepository()..hold = true;
    await openLifetime(tester, language: AppLanguage.en, store: store);
    expect(find.bySemanticsLabel('Subscribe yearly · 24,99 €'), findsOneWidget);
    expect(find.bySemanticsLabel('Buy Lifetime · 149,99 €'), findsNothing);
    expect(find.text('Restore'), findsOneWidget);
    await pickLifetime(tester);
    expect(find.bySemanticsLabel('Buy Lifetime · 149,99 €'), findsOneWidget);
    await tester.tap(key('premium-buy-lifetime'));
    store.held.single.complete(const Bought());
    await tester.pump();
    expect(find.text('Unlocking…'), findsOneWidget);
    await tester.pump(unlockWait);
    expect(find.textContaining('takes longer than usual'), findsOneWidget);
    expect(
      tester.widget<MarketButton>(key('premium-buy-lifetime')).onPressed,
      isNull,
      reason: 'a late unlock never invites a second purchase',
    );
  });

  testWidgets('leave and come back: the last note is gone, Buy is there', (
    tester,
  ) async {
    final more = await openLifetime(
      tester,
      store: FakePurchaseRepository(bought: const Canceled()),
    );
    await pickLifetime(tester);
    await tester.tap(key('premium-buy-lifetime'));
    await tester.pump();
    shows({'lifetime-canceled'});
    more.router.go(morePath);
    await tester.pumpAndSettle();
    more.router.go(premiumPath);
    await tester.pumpAndSettle();
    shows({});
    expect(
      enabled(tester, 'premium-buy-yearly'),
      isTrue,
      reason: 'a new visit starts on yearly',
    );
    await tester.tap(key('lifetime-restore'));
    await tester.pump();
    shows({'lifetime-nothing-restored'});
    more.router.go(morePath);
    await tester.pumpAndSettle();
    more.router.go(premiumPath);
    await tester.pumpAndSettle();
    shows({});
  });

  testWidgets('opening, rebuilding, leaving and coming back ask no store', (
    tester,
  ) async {
    final more = await openLifetime(tester);
    more.purchases.rows.change();
    await tester.pumpAndSettle();
    more.router.go(morePath);
    await tester.pumpAndSettle();
    more.router.go(premiumPath);
    await tester.pumpAndSettle();
    expect(more.purchases.repository.calls, isEmpty);
    expect(key('premium-card-lifetime'), findsOneWidget);
    await tester.tap(key('lifetime-restore'));
    await tester.pump();
    await pickLifetime(tester);
    await tester.tap(key('premium-buy-lifetime'));
    await tester.pump();
    expect(more.purchases.repository.calls, [
      'restore peter',
      'buy peter lifetime',
    ]);
    // "Unlocking" waits for an unlock that never comes here.
    await tester.pump(unlockWait);
  });

  group('More', () {
    Future<void> showRow(WidgetTester tester) async {
      await tester.scrollUntilVisible(
        key('more-lifetime'),
        200,
        scrollable: find.descendant(
          of: key('more-screen'),
          matching: find.byType(Scrollable),
        ),
      );
    }

    testWidgets('a row opens the page', (tester) async {
      final more = await pumpMore(tester);
      await showRow(tester);
      await tester.tap(key('more-lifetime'));
      await tester.pumpAndSettle();
      expect(key('lifetime-screen'), findsOneWidget);
      expect(
        more.router.routerDelegate.currentConfiguration.uri.path,
        premiumPath,
      );
    });

    for (final unlocked in [false, true]) {
      testWidgets('the row is its title alone (M-P2), unlocked: $unlocked', (
        tester,
      ) async {
        await pumpMore(
          tester,
          entitlements: FakeEntitlementsSource(unlockedNow: unlocked),
        );
        await showRow(tester);
        expect(
          find.descendant(
            of: key('more-lifetime'),
            matching: find.byType(Text),
          ),
          findsOneWidget,
        );
        expect(
          find.descendant(
            of: key('more-lifetime'),
            matching: find.text('Snacklist Premium'),
          ),
          findsOneWidget,
        );
      });
    }

    testWidgets('the row asks for nothing while the unlock is unknown', (
      tester,
    ) async {
      await pumpMore(
        tester,
        entitlements: FakeEntitlementsSource()..offline = true,
      );
      await showRow(tester);
      expect(find.text('Siri und KI-Assistenten'), findsNothing);
      expect(find.text('Freigeschaltet'), findsNothing);
    });

    testWidgets('wide: the page beside the list, its row selected', (
      tester,
    ) async {
      await pumpMore(
        tester,
        location: premiumPath,
        size: const Size(1200, 900),
      );
      expect(key('more-screen'), findsOneWidget);
      expect(key('lifetime-screen'), findsOneWidget);
      expect(
        tester
            .widget<MarketMenuRow>(
              find.descendant(
                of: key('more-lifetime'),
                matching: find.byType(MarketMenuRow),
                matchRoot: true,
              ),
            )
            .selected,
        isTrue,
      );
    });
  });

  group('Snacklist Premium: prices, disclosures, the offer (job 49)', () {
    /// The tile's price and the line under it, as shown.
    String priceOf(WidgetTester tester, PremiumPlan plan) => [
      for (final part in ['price', 'period'])
        tester.widget<Text>(key('premium-$part-${plan.name}')).data!,
    ].join(' ');

    testWidgets('euro prices exactly as the store sends them, with VAT', (
      tester,
    ) async {
      await openLifetime(tester);
      expect(
        priceOf(tester, PremiumPlan.yearly),
        '24,99 € pro Jahr, inkl. MwSt.',
      );
      expect(
        priceOf(tester, PremiumPlan.monthly),
        '3,99 € pro Monat, inkl. MwSt.',
      );
      expect(
        priceOf(tester, PremiumPlan.lifetime),
        '149,99 € einmalig, inkl. MwSt.',
      );

      expect(
        find.textContaining(
          'Verlängert sich jedes Jahr automatisch, bis du kündigst.',
        ),
        findsOneWidget,
      );
      await tester.tap(key('premium-details'));
      await tester.pumpAndSettle();
      expect(
        find.textContaining('Snacklist Premium jährlich, zuerst für 1 Jahr.'),
        findsOneWidget,
      );
      expect(
        find.textContaining(
          'bei der Bestätigung des Kaufs und bei jeder '
          'Verlängerung',
        ),
        findsOneWidget,
      );
      expect(find.text('Abo'), findsOneWidget);
      await tester.tap(find.text('Fertig'));
      await tester.pumpAndSettle();
      expect(find.textContaining('kann abweichen'), findsNothing);
      await pickLifetime(tester);
      expect(find.text('Einmal zahlen, kein Abo.'), findsOneWidget);
      expect(
        tester.widget<LegalLink>(key('premium-privacy')).url,
        Uri.parse('https://snacklist.app/datenschutz'),
      );
      expect(
        tester.widget<Text>(find.text('AGB')).semanticsLabel,
        'Nutzungsbedingungen',
      );
    });

    for (final (currency, yearly, lifetime) in [
      ('USD', r'$9.99', r'$29.99'),
      ('GBP', '£8.99', '£24.99'),
      ('CHF', 'CHF 10.00', 'CHF 30.00'),
    ]) {
      testWidgets('$currency: as returned, no VAT line (EN)', (tester) async {
        await openLifetime(
          tester,
          language: AppLanguage.en,
          prices: FakeStorePrices(
            PricesRead({
              PremiumPlan.yearly: StorePrice(yearly, currency),
              PremiumPlan.lifetime: StorePrice(lifetime, currency),
            }),
          ),
        );
        expect(priceOf(tester, PremiumPlan.yearly), '$yearly per year');
        expect(priceOf(tester, PremiumPlan.lifetime), '$lifetime one-time');
        expect(find.textContaining('VAT'), findsNothing);
        expect(
          find.textContaining(
            'Renews automatically every year until you cancel.',
          ),
          findsOneWidget,
        );
        await tester.tap(key('premium-details'));
        await tester.pumpAndSettle();
        expect(
          find.textContaining('Snacklist Premium yearly, first for 1 year.'),
          findsOneWidget,
        );
      });
    }

    for (final (language, buy, renewal, details, equivalent) in [
      (
        AppLanguage.de,
        'Monatlich abonnieren · 3,99 €',
        '3,99 € pro Monat. Verlängert sich jeden Monat automatisch, '
            'bis du kündigst.',
        'Snacklist Premium monatlich, zuerst für 1 Monat.',
        'Rechnerisch rund 2,08\u00a0€ pro Monat, abgerechnet jährlich.',
      ),
      (
        AppLanguage.en,
        'Subscribe monthly · 3,99 €',
        '3,99 € per month. Renews automatically every month until you cancel.',
        'Snacklist Premium monthly, first for 1 month.',
        'Equivalent to about 2,08\u00a0€ per month, billed yearly.',
      ),
    ]) {
      testWidgets(
        '$language monthly shows its own terms, details and priced action',
        (tester) async {
          final more = await openLifetime(
            tester,
            language: language,
            store: FakePurchaseRepository(bought: const Canceled()),
          );
          expect(find.text(equivalent), findsOneWidget);
          expect(
            tester.getTopLeft(find.text(equivalent)).dy,
            greaterThan(tester.getBottomLeft(key('premium-price-yearly')).dy),
          );
          await tester.tap(key('premium-card-monthly'));
          await tester.pumpAndSettle();
          expect(more.purchases.repository.calls, isEmpty);
          expect(key('premium-terms-lifetime'), findsNothing);
          expect(key('premium-terms-yearly'), findsNothing);
          expect(find.textContaining(renewal), findsOneWidget);
          expect(find.text(buy), findsOneWidget);
          final terms = tester.getRect(key('premium-terms-monthly'));
          expect(
            terms.top,
            greaterThan(tester.getBottomLeft(key('premium-account')).dy),
          );
          expect(
            tester.getTopLeft(key('premium-buy-monthly')).dy - terms.bottom,
            closeTo(8, 0.1),
          );
          await tester.tap(key('premium-details'));
          await tester.pumpAndSettle();
          expect(find.textContaining(details), findsOneWidget);
          expect(
            find.textContaining(RegExp('24 Stunden|24 hours')),
            findsNothing,
          );
          Navigator.of(tester.element(find.byType(AlertDialog))).pop();
          await tester.pumpAndSettle();
          await tester.tap(key('premium-buy-monthly'));
          await tester.pumpAndSettle();
          expect(more.purchases.repository.calls, ['buy peter monthly']);
        },
      );
    }

    testWidgets('Monthly alone needs an explicit choice', (tester) async {
      await openLifetime(
        tester,
        language: AppLanguage.en,
        prices: FakeStorePrices(
          const PricesRead({PremiumPlan.monthly: StorePrice(r'$4.75', 'USD')}),
        ),
      );
      expect(
        tester.getSemantics(key('premium-card-monthly')),
        isSemantics(isSelected: false),
      );
      expect(key('premium-buy-monthly'), findsNothing);
      expect(key('lifetime-restore'), findsOneWidget);
      await tester.tap(key('premium-card-monthly'));
      await tester.pumpAndSettle();
      expect(find.text(r'Subscribe monthly · $4.75'), findsOneWidget);
      expect(find.textContaining(r'$4.75 per month.'), findsOneWidget);
      expect(find.textContaining('VAT'), findsNothing);
    });

    testWidgets('a yearly-only storefront: no Lifetime card, no error', (
      tester,
    ) async {
      final more = await openLifetime(
        tester,
        prices: FakeStorePrices(
          const PricesRead({
            PremiumPlan.yearly: StorePrice(r'R$ 29,90', 'BRL'),
          }),
        ),
      );
      expect(priceOf(tester, PremiumPlan.yearly), r'R$ 29,90 pro Jahr');
      expect(key('premium-card-lifetime'), findsNothing);
      expect(key('premium-buy-lifetime'), findsNothing);
      expect(
        tester.getSize(key('premium-card-yearly')).width,
        390 - 2 * 16,
        reason: 'one tile, full width',
      );
      expect(key('premium-terms-yearly'), findsOneWidget);
      shows({});
      expect(more.purchases.repository.calls, isEmpty);
      await tester.tap(key('premium-buy-yearly'));
      await tester.pump();
      expect(more.purchases.repository.calls, ['buy peter yearly']);
      // "Unlocking" waits for an unlock that never comes here.
      await tester.pump(unlockWait);
    });

    for (final (language, currency, yearly, lifetime) in [
      (AppLanguage.de, 'BRL', r'R$ 29,90', r'R$ 89,90'),
      (AppLanguage.en, 'CHF', 'CHF 10.00', 'CHF 30.00'),
    ]) {
      testWidgets('$currency at 358 px and text at 130 %: the tiles wrap, '
          'nothing overflows', (tester) async {
        tester.platformDispatcher.textScaleFactorTestValue = 1.3;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
        await pumpMore(
          tester,
          location: premiumPath,
          size: const Size(358, 2600),
          language: language,
          prices: FakeStorePrices(
            PricesRead({
              PremiumPlan.yearly: StorePrice(yearly, currency),
              PremiumPlan.lifetime: StorePrice(lifetime, currency),
            }),
          ),
        );
        expect(tester.takeException(), isNull);
        expect(
          tester.getRect(key('premium-card-yearly')).bottom,
          lessThan(tester.getRect(key('premium-card-lifetime')).top),
        );
        expect(
          tester.getRect(key('premium-card-lifetime')).right,
          lessThanOrEqualTo(358 - 16),
        );
      });
    }

    testWidgets('a yearly-only storefront with yearly running: no Lifetime '
        'entry, no warning', (tester) async {
      await openLifetime(
        tester,
        entitlements: FakeEntitlementsSource()
          ..userRows['peter'] = [yearlyRow(from: DateTime.now())],
        prices: FakeStorePrices(
          const PricesRead({PremiumPlan.yearly: StorePrice(r'$9.99', 'USD')}),
        ),
      );
      expect(key('premium-card-lifetime'), findsNothing);
      expect(key('premium-card-yearly'), findsNothing);
      expect(key('premium-lifetime-warning'), findsNothing);
      shows({'lifetime-unlocked', 'premium-unavailable'});
    });

    for (final (what, answer) in [
      ('unreadable', const PricesUnavailable()),
      ('empty', const PricesRead({})),
    ]) {
      testWidgets('store prices $what: no purchase without a price', (
        tester,
      ) async {
        final more = await openLifetime(
          tester,
          prices: FakeStorePrices(answer),
        );
        expect(key('premium-buy-yearly'), findsNothing);
        expect(key('premium-buy-lifetime'), findsNothing);
        expect(key('lifetime-restore'), findsNothing);
        shows({'premium-unavailable'});
        expect(
          find.text('Snacklist Premium ist gerade nicht verfügbar.'),
          findsOneWidget,
        );
        expect(more.purchases.repository.calls, isEmpty);
      });
    }

    testWidgets('switch unreadable: unavailable, no price query', (
      tester,
    ) async {
      final more = await openLifetime(
        tester,
        premium: FakePremiumServer()..offerFails = true,
      );
      expect(key('premium-buy-yearly'), findsNothing);
      expect(key('premium-buy-lifetime'), findsNothing);
      shows({'premium-unavailable'});
      expect(
        find.text('Snacklist Premium ist gerade nicht verfügbar.'),
        findsOneWidget,
      );
      expect(find.textContaining('bald verfügbar'), findsNothing);
      expect(more.purchases.storePrices.reads, 0);
      expect(more.purchases.repository.calls, isEmpty);
    });

    testWidgets('a yearly plan running: no yearly card, Lifetime offered, the '
        'status and the manage row', (tester) async {
      final now = DateTime.now();
      final more = await openLifetime(
        tester,
        entitlements: FakeEntitlementsSource()
          ..userRows['peter'] = [yearlyRow(from: now)],
        prices: FakeStorePrices(fakeStorePrices, manages: true),
      );
      expect(key('premium-card-yearly'), findsNothing);
      expect(key('premium-card-lifetime'), findsOneWidget);
      expect(
        find.textContaining(
          'Snacklist Premium aktiv (jährlich, verlängert '
          'sich am',
        ),
        findsOneWidget,
      );
      await tester.tap(key('premium-manage'));
      await tester.pump();
      expect(more.purchases.storePrices.manageCalls, 1);
      expect(find.text('Abo verwalten oder kündigen'), findsOneWidget);
    });

    testWidgets('a cancelled household plan cannot hide the monthly renewal '
        'on the account', (tester) async {
      final now = DateTime.now();
      final rows = FakeEntitlementsSource()
        ..rowsNow = [yearlyRow(from: now, renews: false)]
        ..userRows['peter'] = [monthlyRow(from: now)];
      await openLifetime(tester, entitlements: rows);
      final l10n = AppLocalizations.of(tester.element(key('lifetime-screen')));
      final monthly = l10n.premiumMonthlyStatusRenews(
        now.add(const Duration(days: 30)),
      );
      final yearly = l10n.premiumStatusEnds(now.add(const Duration(days: 200)));
      expect(find.text(monthly), findsOneWidget);
      expect(find.text(yearly), findsNothing);
      expect(key('premium-household-only'), findsNothing);

      rows
        ..userRows['peter'] = [monthlyRow(from: now, days: -1)]
        ..change();
      await tester.pumpAndSettle();
      expect(find.text(monthly), findsNothing);
      expect(find.text(yearly), findsOneWidget);
      expect(key('premium-household-only'), findsOneWidget);
    });

    for (final (language, renews, status) in [
      (
        AppLanguage.de,
        true,
        'Snacklist Premium aktiv (monatlich, verlängert sich am',
      ),
      (AppLanguage.de, false, 'Snacklist Premium aktiv (monatlich, läuft am'),
      (AppLanguage.en, true, 'Snacklist Premium active (monthly, renews on'),
      (AppLanguage.en, false, 'Snacklist Premium active (monthly, ends on'),
    ]) {
      testWidgets(
        'monthly subscriber $status sees only Lifetime and manages from Play',
        (tester) async {
          debugDefaultTargetPlatformOverride = TargetPlatform.android;
          addTearDown(() => debugDefaultTargetPlatformOverride = null);
          final launcher = fakeLauncher();
          final more = await openLifetime(
            tester,
            language: language,
            entitlements: FakeEntitlementsSource()
              ..userRows['peter'] = [
                monthlyRow(from: DateTime.now(), renews: renews),
              ],
            premium: FakePremiumServer(
              mine: MyYearlyPlan(subscriber: true, renewing: renews),
            ),
          );
          expect(find.textContaining(status), findsOneWidget);
          expect(key('premium-card-yearly'), findsNothing);
          expect(key('premium-card-monthly'), findsNothing);
          expect(key('premium-card-lifetime'), findsOneWidget);
          await tester.tap(key('premium-manage'));
          await tester.pumpAndSettle();
          expect(
            launcher.opened.single.$1,
            'https://play.google.com/store/account/subscriptions',
          );
          if (renews) {
            await tester.tap(key('premium-buy-lifetime'));
            await tester.pumpAndSettle();
            expect(
              warningText(tester),
              contains(
                language == AppLanguage.de
                    ? 'Du hast schon ein Abo.'
                    : 'You already have a subscription.',
              ),
            );
            expect(more.purchases.repository.calls, isEmpty);
          }
        },
      );
    }

    testWidgets('Lifetime while a yearly plan runs: the warning before the '
        "store's sheet; RevenueCat only on Buy anyway", (tester) async {
      final more = await openLifetime(
        tester,
        entitlements: FakeEntitlementsSource()
          ..userRows['peter'] = [yearlyRow(from: DateTime.now())],
        store: FakePurchaseRepository(bought: const Canceled()),
      );
      await tester.tap(key('premium-buy-lifetime'));
      await tester.pumpAndSettle();
      expect(key('premium-lifetime-warning'), findsOneWidget);
      expect(
        warningText(tester),
        'Es läuft schon ein Abo. Es läuft nach dem '
        'Einmalkauf weiter und wird weiter abgerechnet, bis es gekündigt '
        'wird; der restliche bezahlte Zeitraum wird nicht automatisch '
        'erstattet. '
        'Kündigen kann nur, wer das Abo abgeschlossen hat, unter Abos '
        'verwalten. Snacklist kann das Abo nicht kündigen.',
        reason: 'word for word, the link without its brackets',
      );
      expect(
        find.textContaining('[Abos verwalten]', findRichText: true),
        findsNothing,
      );
      expect(more.purchases.repository.calls, isEmpty);
      await tester.tap(key('premium-lifetime-warning-cancel'));
      await tester.pumpAndSettle();
      expect(more.purchases.repository.calls, isEmpty);
      await tester.tap(key('premium-buy-lifetime'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Trotzdem kaufen'));
      await tester.pumpAndSettle();
      expect(more.purchases.repository.calls, ['buy peter lifetime']);
    });

    testWidgets('the subscriber gets their own warning (EN)', (tester) async {
      await openLifetime(
        tester,
        language: AppLanguage.en,
        entitlements: FakeEntitlementsSource()
          ..userRows['peter'] = [yearlyRow(from: DateTime.now())],
        premium: FakePremiumServer(
          mine: const MyYearlyPlan(subscriber: true, renewing: true),
        ),
      );
      await tester.tap(key('premium-buy-lifetime'));
      await tester.pumpAndSettle();
      expect(
        warningText(tester),
        contains('You can cancel it in Manage subscription. Snacklist'),
      );
      expect(find.text('Buy anyway'), findsOneWidget);
    });

    testWidgets('no warning when the yearly plan no longer renews', (
      tester,
    ) async {
      final more = await openLifetime(
        tester,
        entitlements: FakeEntitlementsSource()
          ..userRows['peter'] = [
            yearlyRow(from: DateTime.now(), renews: false),
          ],
        store: FakePurchaseRepository(bought: const Canceled()),
      );
      expect(
        find.textContaining('Snacklist Premium aktiv (jährlich, läuft am'),
        findsOneWidget,
      );
      await tester.tap(key('premium-buy-lifetime'));
      await tester.pumpAndSettle();
      expect(key('premium-lifetime-warning'), findsNothing);
      expect(more.purchases.repository.calls, ['buy peter lifetime']);
    });

    testWidgets('after Lifetime the yearly plan still bills: the note and its '
        'link', (tester) async {
      final more = await openLifetime(
        tester,
        prices: FakeStorePrices(fakeStorePrices, manages: true),
        entitlements: FakeEntitlementsSource()
          ..userRows['peter'] = [
            yearlyRow(from: DateTime.now()),
            {
              'kind': 'premium',
              'source': 'purchase',
              'premium_source': 'lifetime',
            },
          ],
      );
      shows({'lifetime-unlocked', 'premium-lifetime-while-yearly'});
      expect(find.text('Snacklist Premium Lifetime'), findsOneWidget);
      await tester.tapOnText(find.textRange.ofSubstring('Abos verwalten'));
      await tester.pump();
      expect(
        more.purchases.storePrices.manageCalls,
        1,
        reason: 'the link in the sentence opens the store',
      );
      expect(key('premium-lifetime-while-yearly-manage'), findsOneWidget);
      expect(key('premium-manage'), findsOneWidget);
      expect(key('premium-card-lifetime'), findsNothing);
      expect(key('premium-card-yearly'), findsNothing);
    });

    testWidgets('no Premium: no manage row', (tester) async {
      await openLifetime(tester);
      expect(key('premium-card-yearly'), findsOneWidget);
      expect(key('premium-manage'), findsNothing);
    });

    testWidgets('own Lifetime only: no manage row', (tester) async {
      await openLifetime(
        tester,
        entitlements: FakeEntitlementsSource()
          ..userRows['peter'] = [
            {
              'kind': 'premium',
              'source': 'purchase',
              'premium_source': 'lifetime',
            },
          ],
      );
      shows({'lifetime-unlocked'});
      expect(key('premium-manage'), findsNothing);
    });

    testWidgets('own yearly plan: the manage row', (tester) async {
      await openLifetime(
        tester,
        entitlements: FakeEntitlementsSource()
          ..userRows['peter'] = [yearlyRow(from: DateTime.now())],
      );
      expect(key('premium-manage'), findsOneWidget);
      expect(find.text('Abo verwalten oder kündigen'), findsOneWidget);
    });

    testWidgets('a lapsed yearly plan: all plans again', (tester) async {
      await openLifetime(
        tester,
        entitlements: FakeEntitlementsSource()
          ..rowsNow = [yearlyRow(from: DateTime.now(), days: -2)],
      );
      expect(key('premium-card-yearly'), findsOneWidget);
      expect(key('premium-card-lifetime'), findsOneWidget);
      expect(key('premium-manage'), findsNothing);
      shows({});
    });

    testWidgets('a grant to 2100-01-01 is a tester grant: the line for testers '
        'and app review, also before sales start (N-70)', (tester) async {
      await openLifetime(
        tester,
        premium: FakePremiumServer(offer: false),
        entitlements: FakeEntitlementsSource()
          ..rowsNow = [
            {...promotionalRow(), 'expires_at': '2100-01-01T00:00:00Z'},
          ],
      );
      expect(
        find.text('Kostenlos freigeschaltet (Test und App-Prüfung)'),
        findsOneWidget,
      );
      expect(key('premium-beta-body'), findsOneWidget);
      expect(find.textContaining('In der Beta'), findsNothing);
      expect(key('premium-card-lifetime'), findsNothing);
      expect(key('premium-card-yearly'), findsNothing);
      expect(key('premium-manage'), findsNothing);
    });

    testWidgets('an account-Lifetime holder in a household with a leftover '
        'unlock reads no household Lifetime wording', (tester) async {
      await openLifetime(
        tester,
        entitlements: FakeEntitlementsSource()
          ..rowsNow = [promotionalRow(from: DateTime.now(), days: 60)]
          ..userRows['peter'] = [lifetimeGrantRow],
      );
      shows({'lifetime-unlocked'});
      expect(key('premium-household-only'), findsNothing);
      for (final old in [
        'Haushalt hat Snacklist Lifetime',
        'Du musst nichts kaufen',
        'euer Haushalt',
        'Euer Haushalt',
        'für euren ganzen Haushalt',
      ]) {
        expect(find.textContaining(old), findsNothing, reason: old);
      }
    });

    testWidgets("a beta account's own grant for good: Lifetime as thanks for "
        'the beta, no end, nothing to buy (job 371)', (tester) async {
      await openLifetime(
        tester,
        entitlements: FakeEntitlementsSource()
          ..rowsNow = [promotionalRow(from: DateTime.now(), days: 60)]
          ..userRows['peter'] = [lifetimeGrantRow],
      );
      shows({'lifetime-unlocked'});
      expect(
        find.text(
          'Snacklist Premium Lifetime, kostenlos als Dank für die Beta',
        ),
        findsOneWidget,
      );
      expect(
        find.text(
          'Du zahlst nichts, und nichts verlängert sich automatisch. Es ist '
          'kein Kauf. Die Freischaltung gilt für dein Konto, solange es '
          'besteht und wir Snacklist betreiben. Löschst du das Konto, endet '
          'sie. Es gibt nichts zu erstatten, weil du nichts gezahlt hast.',
        ),
        findsOneWidget,
      );
      expect(key('premium-beta-lifetime-body'), findsOneWidget);
      expect(key('premium-beta-body'), findsNothing);
      expect(key('premium-beta-privacy'), findsOneWidget);
      expect(find.textContaining('Test und App-Prüfung'), findsNothing);
      expect(find.textContaining('In der Beta'), findsNothing);
      expect(find.textContaining('4 Wochen'), findsNothing);
      for (final plan in PremiumPlan.values) {
        expect(key('premium-card-${plan.name}'), findsNothing);
        expect(key('premium-buy-${plan.name}'), findsNothing);
      }
      expect(find.byType(FilledButton), findsNothing);
    });

    testWidgets("a beta account's own grant for good, in English", (
      tester,
    ) async {
      await openLifetime(
        tester,
        language: AppLanguage.en,
        entitlements: FakeEntitlementsSource()
          ..userRows['peter'] = [lifetimeGrantRow],
      );
      expect(
        find.text(
          'Snacklist Premium Lifetime, free as a thank-you for the beta',
        ),
        findsOneWidget,
      );
      expect(
        find.text(
          'You pay nothing, and nothing renews automatically. It is not a '
          'purchase. The unlock applies to your account for as long as it '
          'exists and we run Snacklist. If you delete the account, it ends. '
          'There is nothing to refund, because you paid nothing.',
        ),
        findsOneWidget,
      );
    });

    testWidgets('a grant without end is a tester grant, in English', (
      tester,
    ) async {
      await openLifetime(
        tester,
        language: AppLanguage.en,
        entitlements: FakeEntitlementsSource()..rowsNow = [promotionalRow()],
      );
      expect(
        find.text('Unlocked free of charge (testing and app review)'),
        findsOneWidget,
      );
    });

    testWidgets("a household's unlock says it is not the user's Premium; "
        'their own grant does not need the note (job 419)', (tester) async {
      await openLifetime(
        tester,
        entitlements: FakeEntitlementsSource()..rowsNow = [promotionalRow()],
      );
      expect(key('premium-household-only'), findsOneWidget);
      expect(
        find.text(
          'Diese Freischaltung gilt für diese Liste. Snacklist Premium '
          'selbst gilt für dein Konto.',
        ),
        findsOneWidget,
      );
    });

    testWidgets('no household note next to the own grant', (tester) async {
      await openLifetime(
        tester,
        entitlements: FakeEntitlementsSource()
          ..userRows['peter'] = [lifetimeGrantRow],
      );
      expect(key('premium-household-only'), findsNothing);
    });

    testWidgets('a failed renewal: only the subscriber is told', (
      tester,
    ) async {
      final rows = [yearlyRow(from: DateTime.now(), days: 10)];
      await openLifetime(
        tester,
        entitlements: FakeEntitlementsSource()..rowsNow = rows,
        premium: FakePremiumServer(
          mine: MyYearlyPlan(
            subscriber: true,
            renewing: true,
            billingIssue: true,
            until: DateTime.utc(2026, 11, 14, 12),
          ),
        ),
      );
      expect(
        find.text(
          'Apple bzw. Google konnten dein Abo nicht abbuchen. Premium '
          'läuft noch bis 14. November 2026. Prüfe deine Zahlungsmethode im '
          'Store.',
        ),
        findsOneWidget,
      );
    });

    testWidgets('a failed renewal: other members only see the end', (
      tester,
    ) async {
      await openLifetime(
        tester,
        entitlements: FakeEntitlementsSource()
          ..rowsNow = [yearlyRow(from: DateTime.now(), days: 10)],
      );
      shows({'lifetime-unlocked'});
    });

    testWidgets('two yearly plans: a note and the manage row', (tester) async {
      final now = DateTime.now();
      await openLifetime(
        tester,
        entitlements: FakeEntitlementsSource()
          ..rowsNow = [yearlyRow(from: now), yearlyRow(from: now, days: 30)],
      );
      shows({'lifetime-unlocked', 'premium-two-yearly'});
      expect(key('premium-manage'), findsOneWidget);
    });

    testWidgets('while the rows are unknown: the hero, no card, no price '
        'query result shown', (tester) async {
      await openLifetime(
        tester,
        entitlements: FakeEntitlementsSource()..offline = true,
      );
      expect(
        find.bySemanticsLabel('Vom KI-Chat bis zum Einkaufswagen'),
        findsOneWidget,
      );
      expect(key('premium-card-yearly'), findsNothing);
      expect(key('premium-card-lifetime'), findsNothing);
      expect(key('premium-price-yearly'), findsNothing);
      expect(find.byType(FilledButton), findsNothing);
      shows({'lifetime-checking'});
    });

    testWidgets('a promotional grant before Snacklist Premium starts: the beta '
        'status, nothing to buy', (tester) async {
      await openLifetime(
        tester,
        premium: FakePremiumServer(offer: false),
        entitlements: FakeEntitlementsSource()
          ..rowsNow = [promotionalRow(from: DateTime.now(), days: 60)],
      );
      shows({'lifetime-unlocked'});
      expect(
        find.text(
          'In der Beta kostenlos freigeschaltet, bis Snacklist Premium startet',
        ),
        findsOneWidget,
      );
      expect(
        find.text(
          'Du zahlst nichts, und nichts verlängert sich automatisch. Bevor die '
          'kostenlose Freischaltung endet, sagen wir dir mindestens 4 Wochen '
          'vorher Bescheid.',
        ),
        findsOneWidget,
      );
      expect(
        find.text('Mehr dazu in der Datenschutzerklärung'),
        findsOneWidget,
      );
      expect(
        tester.widget<LegalLink>(key('premium-beta-privacy')).url,
        Uri.parse('https://snacklist.app/datenschutz#premium-beta'),
      );
      expect(find.textContaining('Test und App-Prüfung'), findsNothing);
      expectBetaHero();
      expectNothingForSale();
    });

    testWidgets('a beta grant keeps the beta line once sales start: the '
        'grant decides, not the switch (N-70)', (tester) async {
      await openLifetime(
        tester,
        entitlements: FakeEntitlementsSource()
          ..rowsNow = [promotionalRow(from: DateTime.now(), days: 60)],
      );
      shows({'lifetime-unlocked'});
      expect(
        find.text(
          'In der Beta kostenlos freigeschaltet, bis Snacklist Premium startet',
        ),
        findsOneWidget,
      );
      expect(find.textContaining('Test und App-Prüfung'), findsNothing);
    });

    testWidgets('the beta status in English', (tester) async {
      await openLifetime(
        tester,
        language: AppLanguage.en,
        premium: FakePremiumServer(offer: false),
        entitlements: FakeEntitlementsSource()
          ..rowsNow = [promotionalRow(from: DateTime.now(), days: 60)],
      );
      expect(
        find.text('Free in the beta, until Snacklist Premium launches'),
        findsOneWidget,
      );
      expect(
        find.text(
          "You pay nothing, and nothing renews automatically. We'll let you "
          'know at least 4 weeks before the free unlock ends.',
        ),
        findsOneWidget,
      );
      expect(find.text('More in the privacy policy'), findsOneWidget);
      expect(
        tester.widget<LegalLink>(key('premium-beta-privacy')).url,
        Uri.parse('https://snacklist.app/en/privacy#premium-beta'),
      );
      expectHiddenBeforeSales();
    });
  });

  for (final (platform, language, terms, privacy, apple) in [
    for (final platform in [TargetPlatform.iOS, TargetPlatform.android]) ...[
      (
        platform,
        AppLanguage.de,
        'https://snacklist.app/nutzungsbedingungen',
        'https://snacklist.app/datenschutz',
        'Lizenzvertrag von Apple (EULA)',
      ),
      (
        platform,
        AppLanguage.en,
        'https://snacklist.app/en/terms',
        'https://snacklist.app/en/privacy',
        'Apple’s License Agreement (EULA)',
      ),
    ],
  ]) {
    testWidgets('$platform, ${language.name}: terms and privacy open '
        "snacklist.app; Apple's EULA only on iOS", (tester) async {
      debugDefaultTargetPlatformOverride = platform;
      addTearDown(() => debugDefaultTargetPlatformOverride = null);
      await openLifetime(tester, language: language);
      expect(
        tester.widget<LegalLink>(key('premium-terms')).url,
        Uri.parse(terms),
      );
      expect(
        tester.widget<LegalLink>(key('premium-privacy')).url,
        Uri.parse(privacy),
      );
      if (platform == TargetPlatform.iOS) {
        expect(
          tester.widget<LegalLink>(key('premium-apple-eula')).url,
          Uri.parse(
            'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/',
          ),
        );
        expect(tester.widget<Text>(find.text('EULA')).semanticsLabel, apple);
        final terms = tester.getTopLeft(key('premium-terms'));
        final eula = tester.getTopLeft(key('premium-apple-eula'));
        expect(
          eula.dy > terms.dy || (eula.dy == terms.dy && eula.dx > terms.dx),
          isTrue,
          reason: 'directly after the terms link',
        );
      } else {
        expect(key('premium-apple-eula'), findsNothing);
        expect(find.text(apple), findsNothing);
      }
      debugDefaultTargetPlatformOverride = null;
    });
  }

  testWidgets('the picked plan stays picked when the tiles scroll away and '
      'back', (tester) async {
    tester.platformDispatcher.textScaleFactorTestValue = 1.6;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    await pumpMore(tester, location: premiumPath, size: const Size(358, 300));
    await tester.scrollUntilVisible(key('premium-card-lifetime'), 200);
    await tester.ensureVisible(key('premium-card-lifetime'));
    await tester.pumpAndSettle();
    await pickLifetime(tester);
    expect(
      tester.getSemantics(key('premium-card-lifetime')),
      isSemantics(isSelected: true, isButton: true, isEnabled: true),
      reason: 'picked',
    );
    await tester.drag(key('lifetime-screen'), const Offset(0, -6000));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(key('premium-buy-lifetime'), -200);
    expect(key('premium-buy-yearly'), findsNothing);
  });

  testWidgets('yearly picked, then the household gets yearly: only Lifetime, '
      'picked, is left to buy', (tester) async {
    final more = await openLifetime(tester);
    expect(key('premium-buy-yearly'), findsOneWidget);
    more.purchases.rows
      ..userRows['peter'] = [yearlyRow(from: DateTime.now())]
      ..change();
    await tester.pumpAndSettle();
    expect(key('premium-card-yearly'), findsNothing);
    expect(key('premium-buy-yearly'), findsNothing);
    expect(key('premium-buy-lifetime'), findsOneWidget);
    expect(key('premium-terms-lifetime'), findsOneWidget);
  });

  group('Legal Review N-69, N-346: the refund link', () {
    testWidgets('hidden before sales start', (tester) async {
      await openLifetime(tester, premium: FakePremiumServer(offer: false));
      expect(key('lifetime-refund-help'), findsNothing);
      expect(find.textContaining('Doppelt gekauft'), findsNothing);
    });

    testWidgets('shown before sales start to a household that bought twice', (
      tester,
    ) async {
      await openLifetime(
        tester,
        premium: FakePremiumServer(offer: false),
        entitlements: FakeEntitlementsSource()
          ..userRows['peter'] = [
            {
              'kind': 'premium',
              'source': 'purchase',
              'premium_source': 'lifetime',
            },
            {
              'kind': 'premium',
              'source': 'purchase',
              'premium_source': 'lifetime',
            },
          ],
      );
      expect(key('lifetime-bought-twice'), findsOneWidget);
      expect(key('lifetime-refund-help'), findsOneWidget);
    });

    testWidgets('shown once sales start to a household that paid', (
      tester,
    ) async {
      await openLifetime(
        tester,
        entitlements: FakeEntitlementsSource(unlockedNow: true),
      );
      expect(key('lifetime-refund-help'), findsOneWidget);
    });

    testWidgets('shown once sales start to a user who pays yearly', (
      tester,
    ) async {
      await openLifetime(
        tester,
        entitlements: FakeEntitlementsSource()
          ..userRows['peter'] = [yearlyRow(from: DateTime.now())],
      );
      expect(key('lifetime-refund-help'), findsOneWidget);
    });

    testWidgets('hidden once sales start to someone who bought nothing', (
      tester,
    ) async {
      await openLifetime(tester);
      expect(key('premium-card-lifetime'), findsOneWidget);
      expect(key('lifetime-refund-help'), findsNothing);
    });

    // Legal Review N-346: a refund of nothing paid.
    for (final (who, entitlements) in [
      (
        "a beta account's own grant for good",
        () => FakeEntitlementsSource()..userRows['peter'] = [lifetimeGrantRow],
      ),
      (
        "a tester household's grant",
        () => FakeEntitlementsSource()..rowsNow = [lifetimeGrantRow],
      ),
      (
        "a beta household's grant with an end",
        () =>
            FakeEntitlementsSource()
              ..rowsNow = [promotionalRow(from: DateTime.now(), days: 60)],
      ),
    ]) {
      testWidgets('hidden once sales start to $who only', (tester) async {
        await openLifetime(tester, entitlements: entitlements());
        expect(key('lifetime-unlocked'), findsOneWidget);
        expect(key('lifetime-refund-help'), findsNothing);
        expect(find.textContaining('Doppelt gekauft'), findsNothing);
      });
    }

    testWidgets('shown once sales start to a beta account that also paid', (
      tester,
    ) async {
      await openLifetime(
        tester,
        entitlements: FakeEntitlementsSource()
          ..rowsNow = [
            {
              'kind': 'premium',
              'source': 'purchase',
              'premium_source': 'lifetime',
            },
          ]
          ..userRows['peter'] = [lifetimeGrantRow],
      );
      expect(key('lifetime-refund-help'), findsOneWidget);
    });
  });

  group('job 184: Siri is free, so the page never names it', () {
    const siri = 'Per Siri auf die Liste, ohne die App zu öffnen';

    testWidgets('no Siri line on the iPhone, the AI line stays', (
      tester,
    ) async {
      debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
      addTearDown(() => debugDefaultTargetPlatformOverride = null);
      await openLifetime(tester, premium: FakePremiumServer(offer: false));
      expect(find.text(siri), findsNothing);
      expect(
        find.textContaining('Verbinde deinen KI-Assistenten'),
        findsOneWidget,
      );
      debugDefaultTargetPlatformOverride = null;
    });
  });

  group('the onboarding offer', () {
    const prices = OfferPrices({
      PremiumPlan.yearly: StorePrice('24,99 €', 'EUR'),
      PremiumPlan.lifetime: StorePrice('149,99 €', 'EUR'),
    });

    OnboardingPaywallChoice choose({
      bool purchasesPossible = true,
      bool seenReady = true,
      bool seen = false,
      Premium? ownPremium = const NoPremium(),
      Offer? offer,
    }) => onboardingPaywallChoice(
      purchasesPossible: purchasesPossible,
      seenReady: seenReady,
      seen: seen,
      ownPremium: ownPremium,
      offer: offer ?? prices,
    );

    test('shows a free account once prices are known', () {
      expect(choose(), OnboardingPaywallChoice.show);
    });

    test('waits while premium or the flag is unknown', () {
      expect(choose(ownPremium: null), OnboardingPaywallChoice.wait);
      expect(choose(seenReady: false), OnboardingPaywallChoice.wait);
      expect(choose(offer: const OfferLoading()), OnboardingPaywallChoice.wait);
    });

    test('skips premium, testers, a seen flag, web and a closed offer', () {
      expect(
        choose(ownPremium: const ActivePremium(PremiumSource.yearly)),
        OnboardingPaywallChoice.skip,
      );
      expect(
        choose(
          ownPremium: const ActivePremium(
            PremiumSource.promotional,
            free: FreeUnlock.tester,
          ),
        ),
        OnboardingPaywallChoice.skip,
      );
      expect(choose(seen: true), OnboardingPaywallChoice.skip);
      expect(choose(purchasesPossible: false), OnboardingPaywallChoice.skip);
      expect(choose(offer: const OfferClosed()), OnboardingPaywallChoice.skip);
      expect(
        choose(offer: const OfferUnavailable()),
        OnboardingPaywallChoice.skip,
      );
    });
  });
}
