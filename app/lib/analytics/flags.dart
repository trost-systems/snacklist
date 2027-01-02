import 'dart:async';

import 'package:family_groceries/analytics/posthog_client.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

/// SP5 uses the same server switch for copy and enforcement.
const paidLiveSharingFlag = 'paid-live-sharing';

/// The flag that offers the public REST API: its keys under Zugänge (job
/// 73) and its line on the Premium page (job 87).
const publicApiFlag = 'public-api';

/// The flag that shows one list of access keys under Zugänge, each for the
/// MCP server and the API, read-only or read and write (job 397). Only
/// together with the server switch `app_switches.unified_keys`.
const unifiedKeysFlag = 'unified-keys';

/// The flag that offers the shopping-day reminder (job 378, P2): Mitteilungen'
/// weekdays, and the server push at 19:00 local the evening before. Needs push
/// in the build (docs/PUSH.md) and is full since 2026-11-29 (Peter E4-A).
const shoppingDayFlag = 'push-shopping-day';

/// The flag that offers shopping reminders SR1 (job 472): on More's
/// Benachrichtigungen & Erinnerungen a list of reminders, each a shopping
/// day, the day before or on the day, and a time, instead of
/// [shoppingDayFlag]'s weekday chips. Sending still needs the server switch
/// `push_shopping_day`. Full since 2026-11-29 (Peter E4-A).
const shoppingRemindersFlag = 'push-shopping-reminders';

/// The flag that shows the decluttered list (job 229): one switcher for
/// household and list in a see-through header, the total as a row of the
/// list, and the switcher sheet with a page per household and its members.
const listDeclutterFlag = 'list-declutter';

/// The flag that turns on feedback with a screenshot (job 267, FB2): a
/// shake on iOS and Android asks to report the screen, the annotator marks
/// up a screenshot, the form sends it, and Einstellungen' shake switch.
const feedbackFb2Flag = 'feedback-fb2';

/// The flag that offers the household-add alert (job 377): the switch on
/// More's Mitteilungen page (job 463) for a push when another member adds
/// an item. Off by default for each person.
const pushHouseholdAddFlag = 'push-household-add';

/// The flag that turns on Feedback & ideas (job 268, FB4): More's row opens
/// a page with the user's own notes, their status and Snacklist Support's
/// replies, a badge for new answers, and the ideas the household can +1.
/// Off, More's row opens the form as before.
const feedbackFb4Flag = 'feedback-fb4';

/// The flag that turns on JH2, joining a household in the browser first
/// (job 271): the start screen's two buttons, „Bestehendem Haushalt
/// beitreten“ on the name step, the sign-in sheet for an invite, joining
/// from a link without asking again, the approval wait's new words, the QR
/// code on a person's invite and the web app's „Öffnen“ card on phones.
const joinHouseholdJh2Flag = 'join-household-jh2';

/// The flag that keeps the add sheet's rows still while typing (job 272,
/// IN1 and ST1): rows made on the device on every key with a category
/// guess, the server's rows merged in below them, no change under a finger,
/// and a new grocery's store from what the household buys most for its
/// category.
const inputStableRowsFlag = 'input-stable-rows';

/// The flag that ranks the add sheet's rows on the device (job 274): the
/// catalog follows the server's changes once a day, the household's index
/// comes with each resync, and every key shows the rows the server would.
const onDeviceCatalogFlag = 'on-device-catalog';

/// HA2. Target only is_internal = true in PostHog.
const heardAboutFlag = 'onboarding-heard-about';

/// Optional first trip after saving a private list, before any store offer.
const marketFirstTripFlag = 'market-first-trip';

bool firstTripEnabled(Flags? flags) =>
    flags?.isOn(marketFirstTripFlag) ?? false;

/// The flag that asks for the user's name (job 297, DN3 and DE1): right
/// after the sign-in a screen asks „Wie sollen wir dich nennen?“, prefilled
/// with a Google or Apple name and required without one (once, with „Jetzt
/// nicht“, for members whose name is still their e-mail's), and Konto gets
/// a row to change it. Off, neither shows.
const displayNameFlag = 'display-name';

/// The flag that turns on reporting content in the app (job 281, RC2):
/// More's feedback row says „Auch: Inhalte melden“, Feedback & ideas (or,
/// without FB4, the feedback form opened from More) has „Inhalt melden“,
/// which opens the report form (Legal B.4) with its picker of the
/// household's items and lists and the confirmation with the report's
/// number. Off, nothing of it shows.
const reportContentEntryFlag = 'report-content-entry';

/// The flag that opens a store's chain app (job 313, DL1 and SS): the app
/// key in a linked store's section header with its one-time tip, the store
/// screen's app card with the app to open and its chain, chains suggested
/// while a store is named, „Ist das …?“ when a saved name is a chain, and
/// the list's card asking about existing stores once. Off, none shows.
const openStoreAppFlag = 'open-store-app';

/// Limits store rating requests after emptying a list and suppresses them
/// after an undo, a join, a household switch or a bug report.
const ratingTriggersV2Flag = 'rating-triggers-v2';

/// The flag that hides categories from what users see (job 350): no
/// category headings in the list, no category chip in the add and edit
/// sheets, no category order on the store screens. Items keep their order;
/// categories still sort them underneath.
const hideCategoriesFlag = 'hide-categories';

/// The flag for the learned order (job 352, IO4): the household switches
/// to `order_mode` learned, each store's items run as one walk order
/// without category headings (whatever [hideCategoriesFlag] says),
/// the edit sheet offers manual placement and Settings offers automatic
/// trip detection.
const learnedOrderFlag = 'learned-order';

/// The flag for the list's „Zuletzt verwendet“ section (job 367, RU1): it
/// starts open, faded as before, and a fold the user makes is remembered on
/// the device. Off, it starts closed every time the list shows.
const recentlyUsedOpenFlag = 'recently-used-open';

/// The flag that takes a joiner straight to the shared list (job 356): the
/// invite link (also without JH2) or a code typed in the guided start (JH2)
/// joins after the sign-in and the name step without asking again, and the
/// sign-in for an invite says in one line why an account is needed. Off,
/// joining works as before.
const joinerDirectListFlag = 'joiner-direct-list';

/// The flag that shows and copies the API's own domain under Zugänge
/// (`Environment.proxiedApiUrl`, job 398) instead of the function URL.
const apiSnacklistAppFlag = 'api-snacklist-app';

/// PostHog feature flags, the app's runtime toggles (job 44,
/// docs/ANALYTICS.md "Feature flags"). Read a toggle with [isOn] wherever it
/// matters; nothing else in the app reads PostHog flags.
///
/// After the analytics yes PostHog evaluates flags for this install (the
/// SDK, which serves the values it last received, also offline). Without
/// one, every install shares one evaluation ([sharedFlagsId]), cached on the
/// device without an id. Every flag is off until a first answer, and in a
/// build without a project key. Changelog and release holds stay in
/// `releases/flags.json`, not here.
class Flags({
  /// On whatever PostHog serves: the `FLAGS_ON` define of a build that
  /// cannot reach PostHog.
  final Set<String> forced = const {},
}) extends Cubit<Map<String, bool>> {
  this : super(const {});

  /// Whether the flag [key] is on for this install; off when unknown.
  bool isOn(String key) =>
      forced.contains(key) ||
      (state[key] ?? false) ||
      key == hideCategoriesFlag;

  /// The values PostHog served; `Analytics` only.
  void replace(Map<String, bool> values) => emit(
    Map.unmodifiable({
      for (final entry in values.entries)
        if (entry.key != paidLiveSharingFlag) entry.key: entry.value,
      paidLiveSharingFlag: ?state[paidLiveSharingFlag],
    }),
  );

  // Only a successful server read can confirm free sharing. Keep the last
  // answer across resume failures, never trust a stale off value at startup.
  var _sharingRead = 0;
  Timer? _sharingRetry;
  bool get sharingRequiresPremium => isOn(paidLiveSharingFlag);
  bool get sharingPending =>
      !sharingRequiresPremium && !state.containsKey(paidLiveSharingFlag);

  Future<void> refreshSharing(Future<bool?> Function() read) async {
    _sharingRetry?.cancel();
    final request = ++_sharingRead;
    final enabled = await read();
    if (isClosed || request != _sharingRead) {
      return;
    }
    if (enabled != null) {
      sharingSwitch(enabled);
    } else if (sharingPending) {
      _sharingRetry = Timer(
        const Duration(seconds: 3),
        () => unawaited(refreshSharing(read)),
      );
    }
  }

  @override
  Future<void> close() {
    _sharingRetry?.cancel();
    return super.close();
  }

  void sharingSwitch(bool enabled) {
    _sharingRetry?.cancel();
    if (!isClosed && enabled != state[paidLiveSharingFlag]) {
      emit(Map.unmodifiable({...state, paidLiveSharingFlag: enabled}));
    }
  }
}
