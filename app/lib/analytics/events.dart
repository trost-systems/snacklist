/// The analytics event catalog (docs/ANALYTICS.md): every event the app may
/// send and, per event, every property it may carry. Anything not listed
/// here is refused before it reaches the queue, so an item name, a store
/// name or free text cannot slip into PostHog through a new call site.
///
/// To add an event (jobs 21 and 22 do): add its name and its properties to
/// [eventCatalog], each with a [PropertyRule] that admits only the values
/// it needs, add a case to test/analytics/events_test.dart, and list it in
/// docs/ANALYTICS.md.
library;

import 'package:family_groceries/core/screen_names.dart';
import 'package:family_groceries/session/session_cubit.dart'
    show HouseholdOrigin;

/// Where an added item came from, as the app knows it.
enum AddSource() {
  /// Typed into the add field and taken as typed (Enter or the first row).
  typed,

  /// Dictated in the app and split on the server.
  spoken,

  /// A row the app suggested: bought before, a pack or size, a brand, a
  /// dictionary word, a due usual, or a re-add from recently used.
  suggestion,

  /// A barcode scan (job 195, F3). Listed before the scanner exists; only
  /// its flagged code path may send it.
  scan,
}

/// How an item was added, when the app or a skill knows the channel.
/// `voice` is in-app dictation; Siri stays the `siri_add` event. The home
/// screen widget opens the list and does not add, and MCP sends
/// `mcp_tool_call` rather than `item_added`, so those two values are
/// allowed and not sent today.
const inputMethods = {'typed', 'voice', 'widget', 'assistant'};

/// The [inputMethods] value for an add the app made, or null when the
/// source is not one of those channels.
String? inputMethodFor(AddSource source) => switch (source) {
  AddSource.typed => 'typed',
  AddSource.spoken => 'voice',
  AddSource.suggestion || AddSource.scan => null,
};

/// What a match row of the add sheet did, or its + row (job 324, flag
/// `add-match-rows`).
enum MatchOutcome() {
  /// Folded what is typed into the open item.
  merge,

  /// Ticked the open item off.
  tick,

  /// Put the ticked item back on the list.
  readd,

  /// Added what is typed as a separate item next to the open one.
  separate,
}

/// Which order a category reorder changed; [wire] is what is sent.
enum ReorderScope(final String wire) {
  /// The household's default (route) order, used without a store.
  route('default'),

  /// One store's layout.
  store('store'),
}

/// How a join reached the app: `link` when the code came from an invite
/// link (`/join/<code>` or `?invite=`), `code` when it was typed, `paste`
/// from the start screens' "Einladung einfügen".
enum JoinMethod() {
  link,
  code,
  paste,
}

/// The answer to „Kaufst du gerade ein?“ after a tick (job 234); [wire]
/// is what is sent.
enum ShopAnswer(final String wire) {
  yes('yes'),
  no('no'),
  takeBack('take_back'),
}

/// How long a trip ran on its stopwatch, coarsely: never the minutes.
enum ShopMinutes(final String wire) {
  lt15('lt15'),
  from15to30('15to30'),
  from30to60('30to60'),
  from60to120('60to120'),
  gt120('gt120');

  /// The bucket [active] falls in.
  static ShopMinutes of(Duration active) => switch (active.inMinutes) {
    < 15 => lt15,
    < 30 => from15to30,
    < 60 => from30to60,
    < 120 => from60to120,
    _ => gt120,
  };
}

/// One allowed property: a check its value must pass.
sealed class const PropertyRule();

/// One of a fixed set of short strings.
final class const OneOf(final Set<String> values) extends PropertyRule;

/// A whole number in `[min, max]`.
final class const IntIn(final int min, final int max) extends PropertyRule;

/// True or false.
final class const IsBool() extends PropertyRule;

/// How the server chose an added item's category (`items.categorized_via`,
/// job 32a): a household correction, the dictionary (also after folding the
/// spelling), a synonym, a typo match, the fallback Sonstiges, picked (the
/// add brought another category than the guess), or device (a word the
/// classifier does not know kept the app's guess, job 470).
const categorizedVia = {
  'household',
  'exact',
  'synonym',
  'fuzzy',
  'fallback',
  'picked',
  'device',
};

const _roles = OneOf({'owner', 'admin', 'member'});
const _hintIds = OneOf({
  'edit-long-press',
  'quick-add-amounts',
  'dictation',
  'siri',
  'store-order',
  'add-store',
  'invite-partner',
  'second-household',
  'own-household',
  'ai-assistant',
  'home-widget',
});
const _householdSize = IntIn(1, 100);

/// The chain ids of `supabase/retailers/retailers.json` (job 313); the lint
/// gate's `scripts/retailers.ts --check` keeps the two equal.
const retailerChains = {
  'albert-heijn',
  'aldi-nord',
  'aldi-sued',
  'auchan',
  'b1-discount',
  'bauhaus',
  'biedronka',
  'billa',
  'carrefour',
  'conad',
  'coop-ch',
  'coop-it',
  'denner',
  'dia',
  'dino',
  'dirk',
  'dm',
  'edeka',
  'eroski',
  'esselunga',
  'eurospin',
  'globus',
  'globus-baumarkt',
  'hagebau',
  'hellweg',
  'hornbach',
  'ikea',
  'intermarche',
  'jumbo',
  'kaufland',
  'kruidvat',
  'leclerc',
  'lidl',
  'mercadona',
  'migros',
  'monoprix',
  'mpreis',
  'netto-md',
  'obi',
  'penny',
  'plus-nl',
  'rewe',
  'rossmann',
  'sonderpreis-baumarkt',
  'spar-at',
  'super-u',
  'toom',
  'zabka',
};

/// The countries of that registry, ISO 3166-1 alpha-2.
const retailerCountries = {
  'AT',
  'BE',
  'CH',
  'CZ',
  'DE',
  'DK',
  'ES',
  'FI',
  'FR',
  'HR',
  'HU',
  'IE',
  'IT',
  'LU',
  'NL',
  'NO',
  'PL',
  'PT',
  'RO',
  'SE',
  'SI',
  'SK',
};

/// Event name to its allowed properties. An event not in here is refused;
/// so is a property not listed for it.
final eventCatalog = <String, Map<String, PropertyRule>>{
  'first_open': const {},
  // Each time the app is shown, including the session of first_open.
  // A second one within a few seconds is not sent.
  'app_opened': const {},
  // Job 22: whether it started with dm, Lidl and Edeka.
  // default_stores: builds before job 58; store_count: the stores picked
  // in onboarding; context (job 169b): onboarding or the switcher's
  // "Neuer Haushalt".
  'household_created': {
    'default_stores': const IsBool(),
    'store_count': const IntIn(0, 50),
    'context': _namesOf(HouseholdOrigin.values),
  },
  // Job 169b: the user picked another of their households in the switcher.
  // Nothing else: the household rides along as every event's household_id.
  'household_switched': const {},
  'invite_accepted': {'method': _namesOf(JoinMethod.values)},
  // A new membership, counted once beside invite_accepted. No properties.
  'household_joined': const {},
  // Job 22: an invite handed out (share sheet opened, link or code
  // copied). Never the code, the link or the household's name. Job 169b
  // W2: which kind of invite, and the invite sheet's places.
  'invite_sent': {
    'channel': const OneOf({'share_sheet', 'copy_link', 'copy_code'}),
    'context': const OneOf({'onboarding', 'settings', 'switcher', 'household'}),
    'kind': const OneOf({'person', 'group'}),
  },
  // An invite was handed out, counted once beside invite_sent.
  'list_shared': const {},
  // Job 169b W2: an owner or admin removed a member. Nothing else: not who.
  'member_removed': const {},
  // Job 169b W3 M: an invite made a join request (the household confirms
  // joins); an owner or admin decided on one. Never who asked or the
  // household's name.
  'join_requested': const {},
  'join_request_decided': const {'approved': IsBool()},
  'item_added': {
    'source': _namesOf(AddSource.values),
    'input_method': const OneOf(inputMethods),
    'actor_role': _roles,
    'household_size': _householdSize,
  },
  'item_ticked': const {'actor_role': _roles, 'household_size': _householdSize},
  'category_reordered': {
    'scope': OneOf({for (final s in ReorderScope.values) s.wire}),
  },
  'store_reordered': const {},
  // Job 169b K: the user added a list, or picked another one in the tabs.
  // Never its name: the household rides along as household_id.
  'list_created': const {},
  'list_switched': const {},
  // Job 169b L: the user said "Ich bringe das" on an item they had not
  // claimed yet. Never the item, the amount or who else brings it.
  'item_claimed': const {
    'actor_role': _roles,
    'household_size': _householdSize,
  },
  // Job 32a: once per added item, when the server confirmed the add.
  'item_categorized': const {'via': OneOf(categorizedVia)},
  // Spec #8 Part B (job 32b): the duplicate hint ("Möhren steht schon auf
  // der Liste"). Listed by 32a so 32b only emits them; never the item names.
  'dedupe_hint_shown': const {
    'actor_role': _roles,
    'household_size': _householdSize,
  },
  'dedupe_hint_merged': const {
    'actor_role': _roles,
    'household_size': _householdSize,
  },
  'dedupe_hint_ignored': const {
    'actor_role': _roles,
    'household_size': _householdSize,
  },
  // Job 324 (AM2, flag add-match-rows): the add sheet showed the items
  // already on the list that are the same thing as the typed text, and what
  // one tap did with them. Never the text or the items.
  'add_match_shown': const {},
  'add_match_outcome': {'outcome': _namesOf(MatchOutcome.values)},
  // Job 50 (Spec #4 AC7): the Premium page offered a plan with its price,
  // once per visit, from More, the integration settings, the history's
  // locked row (job 199) or a trip summary's card (job 234). Never a price.
  'paywall_viewed': const {
    'entry_point': OneOf({
      'more',
      'integrations',
      'history',
      'trip',
      'onboarding',
    }),
    // The same value as entry_point, so a funnel can filter on source.
    'source': OneOf({'more', 'integrations', 'history', 'trip', 'onboarding'}),
  },
  // The Premium page closed after it had shown a price.
  'paywall_dismissed': const {},
  // Buy was tapped, before the store's sheet. product is the plan's name.
  'purchase_started': const {
    'product': OneOf({'yearly', 'lifetime'}),
  },
  // The store sheet ended without a purchase. No error code, no product id.
  'purchase_failed': const {
    'reason': OneOf({'cancelled', 'error'}),
  },
  // An MCP token, an API key or an OAuth approve succeeded.
  'assistant_connected': const {},
  // Job 155: the app asked the store for its rating prompt (the store may
  // not show it and never says). Nothing else: no gate, no counts.
  'review_prompt_requested': const {},
  // Job 168b: the guided start's invite step was left, the household made.
  // What was answered, as counts and the first kind; never names or items.
  'onboarding_completed': const {
    'kind': OneOf({
      'partner',
      'family',
      'flat',
      'club',
      'solo',
      'other',
      'skipped',
    }),
    'kind_count': IntIn(0, 6),
    'item_count': IntIn(0, 500),
    'store_count': IntIn(0, 50),
    'invited': IsBool(),
  },
  // Job 168b: a List tab hint shown (once per session), hidden with X, or
  // its button tapped. Only the catalogue id.
  'hint_shown': {'hint_id': _hintIds},
  'hint_dismissed': {'hint_id': _hintIds},
  'hint_acted': {'hint_id': _hintIds},
  // Job 168b: an item of „Erste Schritte“ done (once per user), and the X
  // on the card with how many items were open.
  'checklist_step_done': {
    'step': const OneOf({'invite', 'first_shop', 'assistant'}),
  },
  'checklist_dismissed': const {'open_steps': IntIn(0, 3)},
  // Job 195 (F2): a shopping trip began, a price was entered or a remembered
  // one confirmed, the running or final trip total was shown. Job 190's
  // flagged prices send the last two. Never a store name, a price or a total.
  // Job 234's trip mode sends shop_started (asked after a tick, or by hand),
  // the answer to the question, and the end with its reason and a duration
  // bucket. Never an item, a store, a name or a price.
  'shop_started': const {
    'source': OneOf({'ask', 'manual'}),
  },
  'shop_asked': {
    'answer': OneOf({for (final a in ShopAnswer.values) a.wire}),
  },
  'shop_ended': {
    'reason': const OneOf({'user', 'auto'}),
    'minutes': OneOf({for (final m in ShopMinutes.values) m.wire}),
  },
  'price_entered': const {'confirmed': IsBool()},
  'trip_total_viewed': const {'final': IsBool()},
  // Job 195 (F3): a barcode scan began; the Open Food Facts lookup for a
  // scanned code found nothing. Listed before the scanner exists. Never the
  // EAN or a product name.
  'scan_started': const {},
  'off_miss': const {},
  // Job 199: a new trip was saved in the grocery log, from the history's
  // "Einkauf eintragen" or the list's card after a store's section was
  // ticked off. Never the store, the day or the items.
  'trip_logged': const {
    'source': OneOf({'manual', 'prompt'}),
  },
  // Job 313 (DL1): a store's chain app, its store page or the chain's site
  // opened; job 399: from the list's header key (`header`), the done card
  // (`card`) or the store's screen (`store`). The chain and its country,
  // never the store's name.
  'store_app_opened': const {
    'chain': OneOf(retailerChains),
    'country': OneOf(retailerCountries),
    'outcome': OneOf({'app', 'store_page'}),
    'source': OneOf({'header', 'card', 'store'}),
  },
  // Job 21: after the server took a note, once per note. Never its text.
  // Job 267: whether a screenshot went along, never the image or its name.
  'feedback_submitted': {
    'category': const OneOf({'bug', 'idea', 'other', 'none'}),
    'entry_point': const OneOf({'settings', 'shake'}),
    'screen': const OneOf(screenNames),
    'contact_ok': const IsBool(),
    'screenshot': const IsBool(),
  },
};

OneOf _namesOf(List<Enum> values) => OneOf({for (final v in values) v.name});

/// Why [checkEvent] refused an event; names the event and the property,
/// never the value.
final class const RefusedEvent(final String reason) implements Exception {
  @override
  String toString() => 'RefusedEvent: $reason';
}

/// Throws [RefusedEvent] unless [event] is in [eventCatalog] and each of
/// [properties] is listed for it and passes its rule.
void checkEvent(String event, Map<String, Object> properties) {
  final allowed = eventCatalog[event];
  if (allowed == null) {
    throw RefusedEvent('unknown event $event');
  }
  for (final MapEntry(:key, :value) in properties.entries) {
    final rule = allowed[key];
    if (rule == null) {
      throw RefusedEvent('$event does not carry $key');
    }
    if (!_passes(rule, value)) {
      throw RefusedEvent('$event.$key has a value its rule refuses');
    }
  }
}

bool _passes(PropertyRule rule, Object value) => switch (rule) {
  OneOf(:final values) => value is String && values.contains(value),
  IntIn(:final min, :final max) => value is int && value >= min && value <= max,
  IsBool() => value is bool,
};

/// A random (version 4) UUID, lower case.
final uuidPattern = RegExp(
  r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$',
);

/// Any UUID, lower case: household ids come from Postgres.
final anyUuidPattern = RegExp(
  r'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$',
);

/// An app version like `0.1.0+1023`: digits, dots and a build number.
final versionPattern = RegExp(
  r'^[0-9]{1,4}(\.[0-9]{1,4}){0,3}(\+[0-9]{1,9})?$',
);

/// The platforms the app reports.
const platforms = {'ios', 'android', 'web', 'macos', 'linux', 'windows'};

/// The properties `Analytics` adds to every event.
const contextKeys = {
  'install_id',
  'household_id',
  'platform',
  'app_version',
  'is_internal',
  'play_test',
  r'$geoip_disable',
  r'$process_person_profile',
  r'$groups',
};

/// What an error report carries besides [contextKeys].
const exceptionKeys = {r'$exception_list', r'$exception_level'};

/// Every event name the app sends: the catalog and error reports.
final sentEventNames = {...eventCatalog.keys, r'$exception'};

/// What posthog-js may add on the web (job 44): the browser's kind and
/// version, the screen, the time zone and language, its own name and
/// version. Its URL, referrer, user agent, session and device ids are not
/// among them.
const webSdkKeys = {
  'token',
  'distinct_id',
  r'$lib',
  r'$lib_version',
  r'$os',
  r'$os_version',
  r'$browser',
  r'$browser_version',
  r'$browser_language',
  r'$device_type',
  r'$screen_height',
  r'$screen_width',
  r'$viewport_height',
  r'$viewport_width',
  r'$timezone',
};

/// Every property key a web event may leave the browser with.
final webEventKeys = {
  ...contextKeys,
  ...exceptionKeys,
  ...webSdkKeys,
  for (final properties in eventCatalog.values) ...properties.keys,
};
