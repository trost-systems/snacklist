/// Whether events from this install, user and household are ours (Peter's
/// family, test accounts, development builds) rather than a customer's.
/// Every gate insight filters `is_internal = true` out (docs/ANALYTICS.md).
///
/// The rules, each enough on its own:
/// - a debug or profile build ([releaseBuild] false);
/// - a user in the tester group `internal` ([internalTesterGroup], the
///   server's `tester_groups`, job 337);
/// - a household listed in the `ANALYTICS_INTERNAL_HOUSEHOLDS` define;
/// - a household with a RevenueCat promotional grant ([testerHousehold]:
///   testers', App and Play Review's free premium; their households never
///   count, as the server's `household_internal` says);
/// - a user whose e-mail domain is a test domain: the reserved top-level
///   domains `.test`, `.invalid`, `.example`, `.localhost` (the fixtures'
///   `fg.test`, `fg-test.invalid`, the e2e `example.test`) and the
///   reserved `example.com/.net/.org`, plus any domain in
///   `ANALYTICS_INTERNAL_EMAIL_DOMAINS`;
/// - a test account ([isTestAccount]);
/// - an emulator or simulator ([emulator]), a TestFlight install
///   ([testFlight]), or a Firebase Test Lab / Play pre-launch device
///   ([testLab]). Play's internal track is not distinguishable from
///   production. A Play review address is [isPlayReviewEmail], not this.
///
/// To add a rule, add a parameter here and a case to
/// test/analytics/internal_test.dart. The e-mail is read on the device and
/// never sent.
bool isInternal({
  required bool releaseBuild,
  required Set<String> testerGroups,
  required String? householdId,
  required String? email,
  Set<String> providers = const {},
  Set<String> internalHouseholds = const {},
  Set<String> internalEmailDomains = const {},
  String? testerHousehold,
  bool emulator = false,
  bool testFlight = false,
  bool testLab = false,
}) =>
    !releaseBuild ||
    emulator ||
    testFlight ||
    testLab ||
    testerGroups.contains(internalTesterGroup) ||
    (householdId != null && internalHouseholds.contains(householdId)) ||
    (householdId != null && householdId == testerHousehold) ||
    (email != null && _testDomain(email, internalEmailDomains)) ||
    isTestAccount(email: email, providers: providers);

/// Whether the signed-in account is a fixture, whose installs send no
/// analytics at all in a release build (job 466): an e-mail on a reserved
/// test domain (`.test`, `.invalid`, `.example`, `.localhost`,
/// `example.com/.net/.org`; not the `ANALYTICS_INTERNAL_EMAIL_DOMAINS`,
/// which are people).
///
/// A Play review address is not one of these. It still sends, marked
/// [isPlayReviewEmail], so a filter can exclude it without deleting it.
/// [providers] stay in the signature; they no longer select an address.
/// The e-mail is read on the device and never sent.
bool isTestAccount({
  required String? email,
  // Play review addresses are [isPlayReviewEmail], for every provider.
  // Callers still pass [providers]; the address no longer depends on them.
  required Set<String> providers,
}) {
  if (email == null) {
    return false;
  }
  return _testDomain(email.trim().toLowerCase(), const {});
}

/// Google Play's test and review addresses: one or more letters, a dot,
/// five digits, `@gmail.com`, compared case-insensitively after trimming.
/// A real person can match. The address is never sent; the caller sets
/// `play_test` and keeps the events.
final playReviewEmail = RegExp(r'^[a-z]+\.[0-9]{5}@gmail\.com$');

/// Whether [email] is a Play review address ([playReviewEmail]).
bool isPlayReviewEmail(String? email) {
  if (email == null) {
    return false;
  }
  return playReviewEmail.hasMatch(email.trim().toLowerCase());
}

/// Android's `Settings.System` value `firebase.test.lab` is the string
/// `true` on a Firebase Test Lab / Play pre-launch device, and nothing else.
bool isFirebaseTestLab(Object? value) => value == 'true';

/// The tester group whose members count as internal (docs/ANALYTICS.md,
/// "Tester groups").
const internalTesterGroup = 'internal';

/// [groups] as the `tester_groups` flag property: sorted, comma-joined,
/// empty for none, so a flag can target `tester_groups icontains beta-de`.
String testerGroupsProperty(Set<String> groups) =>
    (groups.toList()..sort()).join(',');

const _reservedTopLevel = {'test', 'invalid', 'example', 'localhost'};
const _reservedDomains = {'example.com', 'example.net', 'example.org'};

bool _testDomain(String email, Set<String> extra) {
  final at = email.lastIndexOf('@');
  if (at < 0) {
    return false;
  }
  final domain = email.substring(at + 1).toLowerCase().trim();
  bool listed(String d) => domain == d || domain.endsWith('.$d');
  return _reservedTopLevel.contains(domain.split('.').last) ||
      _reservedDomains.any(listed) ||
      extra.any((d) => listed(d.toLowerCase()));
}

/// A comma-separated define as a set, blanks dropped.
Set<String> csvSet(String csv) => {
  for (final part in csv.split(','))
    if (part.trim().isNotEmpty) part.trim().toLowerCase(),
};
