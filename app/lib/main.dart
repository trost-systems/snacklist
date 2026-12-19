import 'dart:async';

import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/analytics/setup.dart';
import 'package:family_groceries/analytics/tester_groups.dart';
import 'package:family_groceries/core/device_cache.dart';
import 'package:family_groceries/core/early_keys.dart';
import 'package:family_groceries/core/environment.dart';
import 'package:family_groceries/core/language.dart';
import 'package:family_groceries/core/network.dart';
import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/design/fonts.dart';
import 'package:family_groceries/design/look.dart';
import 'package:family_groceries/feedback/feedback_repository.dart';
import 'package:family_groceries/home_widget/home_widget_sync.dart';
import 'package:family_groceries/home_widget/widget_launch.dart';
import 'package:family_groceries/household/invite_repository.dart';
import 'package:family_groceries/household/pending_invite.dart';
import 'package:family_groceries/list/catalog/catalog_loader.dart';
import 'package:family_groceries/list/item_icons_remote.dart';
import 'package:family_groceries/list/list_view/item_icon.dart';
import 'package:family_groceries/more/store_updates.dart';
import 'package:family_groceries/onboarding/onboarding_cubit.dart';
import 'package:family_groceries/purchases/entitlements.dart';
import 'package:family_groceries/purchases/premium_server.dart';
import 'package:family_groceries/purchases/purchase_cubit.dart';
import 'package:family_groceries/purchases/setup.dart';
import 'package:family_groceries/purchases/store_prices.dart';
import 'package:family_groceries/push/firebase_push.dart';
import 'package:family_groceries/push/household_add_alert.dart';
import 'package:family_groceries/push/push_registration.dart';
import 'package:family_groceries/report/report_repository.dart';
import 'package:family_groceries/review/review_gates.dart';
import 'package:family_groceries/review/review_prompt.dart';
import 'package:family_groceries/review/store_review.dart';
import 'package:family_groceries/session/mail_language.dart';
import 'package:family_groceries/session/plugin_sign_in.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/session/social_sign_in.dart';
import 'package:family_groceries/session/your_name.dart';
import 'package:family_groceries/settings/access_repository.dart';
import 'package:family_groceries/settings/account_repository.dart';
import 'package:family_groceries/settings/shopping_day.dart';
import 'package:family_groceries/settings/shopping_reminders.dart';
import 'package:family_groceries/shell/app.dart';
import 'package:family_groceries/siri/siri_channel.dart';
import 'package:family_groceries/siri/siri_credentials.dart';
import 'package:family_groceries/tips/hint_host.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter_web_plugins/url_strategy.dart';
import 'package:http/http.dart' as http;
import 'package:material_ui/material_ui.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

/// Set once analytics is loaded; errors before that are not reported.
Analytics? _analytics;

/// Set with analytics; an error holds the rating prompt back.
ReviewPrompt? _reviewPrompt;

Future<void> main() => bootstrap(WidgetsFlutterBinding.ensureInitialized);

/// Starts the app with [binding], which `test_driver/main_marionette.dart`
/// swaps for its own. The binding is initialized in the same zone as
/// `runApp`; Flutter asserts that ("Zone mismatch").
Future<void> bootstrap(
  WidgetsBinding Function() binding, {
  Future<StoreOffer?> Function()? updateProbe,
}) async {
  // Errors no one caught go to error tracking (job 19): those in this zone
  // here, the framework's through FlutterError.onError, the rest through
  // the platform dispatcher. Analytics sends nothing without consent.
  await runZonedGuarded(
    () => _main(binding, kReleaseMode ? null : updateProbe),
    (error, stack) {
      _analytics?.captureException(error, stack);
      unawaited(_reviewPrompt?.errorSeen());
      Zone.root.print('Uncaught: $error\n$stack');
    },
  );
}

Future<void> _main(
  WidgetsBinding Function() binding,
  Future<StoreOffer?> Function()? updateProbe,
) async {
  // Path URLs (/join/CODE, later /oauth/consent) instead of #-fragments.
  usePathUrlStrategy();
  binding();
  registerFontLicenses();
  if (kIsWeb) {
    // Exposes the widget tree to the DOM for screen readers and Playwright.
    SemanticsBinding.instance.ensureSemantics();
    // Semantics hands a field's input to the app a frame late.
    EarlyKeys();
  }
  await Supabase.initialize(
    url: Environment.supabaseUrl,
    publishableKey: Environment.supabasePublishableKey,
    // The list and session retry on their own (every 3 s, ops until acked);
    // postgrest's GET retries (1 + 2 + 4 s) only hid an offline start.
    // `client.from` ignores this option, so reads go through `client.rest`.
    postgrestOptions: const PostgrestClientOptions(retryEnabled: false),
  );
  final client = Supabase.instance.client;
  final social = SocialSignIn(
    client.auth,
    flows: socialFlows(
      (
        googleWebClientId: Environment.googleWebClientId,
        googleIosClientId: Environment.googleIosClientId,
        apple: Environment.signInWithApple,
      ),
      web: kIsWeb,
      platform: defaultTargetPlatform,
    ),
    native: PluginSignIn(
      googleWebClientId: Environment.googleWebClientId,
      googleIosClientId: defaultTargetPlatform == TargetPlatform.iOS
          ? Environment.googleIosClientId
          : null,
    ),
  );
  final cache = DeviceCache.onDevice();
  final storeReview = InAppStoreReview();
  final restored = client.auth.currentUser;
  final analytics = _analytics = await startAnalytics(
    cache,
    user: restored == null ? null : analyticsUserOf(restored),
  );
  // Before the session can emit: first_open waits for tester groups unless
  // the build or the device is already internal. Sessions are counted too.
  listenForAppOpens(analytics..holdFirstOpenForGroups());
  appLook = await startLook(analytics.flags, cache);
  keepLook(analytics.flags, cache);
  final reviewPrompt = _reviewPrompt = ReviewPrompt(
    cache,
    storeReview,
    channel: BuildChannel.current,
    version: appVersionName(),
    analytics: analytics,
    v2: () => analytics.flags.isOn(ratingTriggersV2Flag),
  );
  unawaited(reviewPrompt.load());
  reportUncaughtErrors(
    analytics,
    onError: () => unawaited(reviewPrompt.errorSeen()),
  );
  final account = SupabaseAccountRepository(
    client,
    // Only iOS has Apple's own dialog; elsewhere the server answers
    // `manual` and the user unlinks the app on their iPhone.
    appleCode: !kIsWeb && defaultTargetPlatform == TargetPlatform.iOS
        ? appleAuthorizationCode
        : null,
  );
  final language = AppLanguage.byCode(await cache.language());
  final theme = themeModeOf(await cache.theme());
  final pendingInvite = await PendingInvite.load(cache);
  final onboarding = await OnboardingCubit.load(cache, analytics: analytics);
  final siri = switch (siriChannelFor(
    web: kIsWeb,
    platform: defaultTargetPlatform,
  )) {
    final channel? => SiriCredentials(
      SupabaseSiriServer(client),
      channel,
      voiceUrl: Environment.voiceUrl,
    ),
    null => null,
  };
  // Push only on iOS and Android in a build with the Firebase defines.
  final push = switch (pushPluginFor(
    web: kIsWeb,
    platform: defaultTargetPlatform,
  )) {
    final plugin? => PushRegistration(
      plugin,
      cache,
      SupabasePushTokens(client),
    ),
    null => null,
  };
  final session = SessionCubit(
    client,
    cache,
    analytics: analytics,
    pendingInvite: pendingInvite,
    // Push forgets the device even when Siri's step fails.
    beforeSignOut: () async {
      try {
        await siri?.signingOut();
      } finally {
        await push?.forget();
      }
    },
  );
  siri?.follow(session);
  push?.follow(session);
  // The name switch (Art. 21) exists everywhere; the alert's switch needs push.
  // Each in-app push type that joins registers itself with [pushAlerts]: the
  // alert's off keeps the device registered while another is on (N-427).
  final pushAlerts = PushAlertRegistry();
  final householdAdd = HouseholdAddAlert(
    push,
    SupabaseHouseholdAddPrefs(client),
    alerts: pushAlerts,
    pending: cache,
  )..follow(session);
  final shoppingDay = switch (push) {
    final push? => ShoppingDayService(
      SupabaseShoppingDayRepository(client),
      const FlutterDeviceTimeZone(),
      push.optIn,
      () async {
        await push.resume();
        return push.state is PushOn;
      },
      push.forget,
      householdAdd.isOn,
      readPending: cache.pendingShoppingDayClear,
      writePending: cache.savePendingShoppingDayClear,
    )..follow(session),
    null => null,
  };
  if (shoppingDay != null) {
    pushAlerts.register(shoppingDay.hasDays);
  }
  final shoppingReminders = switch (push) {
    final push? => ShoppingReminders(
      SupabaseShoppingRemindersRepository(client),
      const FlutterDeviceTimeZone(),
      push.optIn,
      () async {
        await push.resume();
        return push.state is PushOn;
      },
      push.forget,
      householdAdd.isOn,
      settlePendingClear: shoppingDay?.retryPendingClear,
      dropPendingClear: shoppingDay?.dropPendingClear,
    ),
    null => null,
  };
  TesterGroupsSync(
    SupabaseTesterGroupsSource(client),
    cache,
    analytics,
  ).follow(session);
  final homeWidgets = homeWidgetSyncFor(
    web: kIsWeb,
    platform: defaultTargetPlatform,
  )?..follow(session);
  final entitlements = Entitlements(
    SupabaseEntitlementsSource(client),
    session,
  );
  // Offline the last answer stands; it names its household, so it never
  // marks another one.
  entitlements.stream.listen((state) {
    if (state case EntitlementsKnown(:final householdId, :final unlocks)) {
      analytics.testerHousehold = unlocks.tester ? householdId : null;
    }
  });
  final itemIcons = ItemIconsCubit();
  final catalog = CatalogCubit();
  if (kIsWeb) {
    warmItemIconFonts(itemIcons.state);
    itemIcons.stream.listen(warmItemIconFonts);
  }
  runApp(
    App(
      mailLanguage: MailLanguageSync(client.auth),
      itemIcons: itemIcons,
      catalog: catalog,
      language: language,
      theme: theme,
      session: session,
      entitlements: entitlements,
      // Asks no store until a tap on Buy or Restore (Legal Review H-67).
      purchases: PurchaseCubit(
        purchaseRepository(client),
        entitlements,
        session,
        analytics: analytics,
      ),
      premium: SupabasePremiumServer(client),
      storePrices: storePriceReader(),
      analytics: analytics,
      reviewPrompt: reviewPrompt,
      storeReview: storeReview,
      social: social,
      cache: cache,
      account: account,
      feedback: SupabaseFeedbackRepository(client),
      report: SupabaseReportRepository(client),
      invites: SupabaseInviteRepository(client),
      pendingInvite: pendingInvite,
      yourName: YourNameCubit(
        SupabaseNameRepository(client),
        cache,
        client.auth.onAuthStateChange,
      ),
      onboarding: onboarding,
      onboardingBackend: SupabaseOnboardingBackend(client),
      homeWidgets: homeWidgets,
      hints: HintHost(
        assistantConnected: () =>
            assistantConnected(SupabaseAccessRepository(client)),
        widgetPlaced: homeWidgets == null ? null : homeWidgetPlaced,
      ),
      widgetLaunches: widgetLaunchesFor(
        web: kIsWeb,
        platform: defaultTargetPlatform,
      ),
      pushTaps: push?.taps,
      householdAdd: householdAdd,
      shoppingDay: shoppingDay,
      shoppingReminders: shoppingReminders,
      updates:
          (kReleaseMode || updateProbe != null) &&
              storeListingShown(web: kIsWeb, platform: defaultTargetPlatform)
          ? StoreUpdates(
              hasPending: cache.hasPendingListWrites,
              read: updateProbe ?? readStoreOffer,
            )
          : null,
      network: networkWatchFor(web: kIsWeb, platform: defaultTargetPlatform),
    ),
  );
  // Started after runApp, so the first frame waits for no cache read; the
  // bundled table shows until then.
  final iconClient = http.Client();
  unawaited(
    ItemIconsLoader(
      store: cache,
      cubit: itemIcons,
      client: iconClient,
      url: Environment.itemIconsUrl.isEmpty
          ? null
          : Uri.parse(Environment.itemIconsUrl),
    ).start().whenComplete(iconClient.close),
  );
  // The catalog follows the server only while the flag is on (job 274).
  final catalogLoader = CatalogLoader(
    store: cache,
    repository: SupabaseCatalogRepository(client),
    cubit: catalog,
  );
  void followCatalog() => unawaited(
    catalogLoader.follow(
      on: analytics.flags.isOn(onDeviceCatalogFlag),
      signedIn: session.state is NeedsHousehold || session.state is InHousehold,
    ),
  );
  analytics.flags.stream.listen((_) => followCatalog());
  session.stream.listen((_) => followCatalog());
  followCatalog();
}
