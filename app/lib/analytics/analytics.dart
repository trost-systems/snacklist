import 'dart:async';

import 'package:family_groceries/analytics/consent_version.dart';
import 'package:family_groceries/analytics/events.dart';
import 'package:family_groceries/analytics/exceptions.dart';
import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/analytics/install_attribution.dart';
import 'package:family_groceries/analytics/install_signals.dart';
import 'package:family_groceries/analytics/internal.dart';
import 'package:family_groceries/analytics/onboarding_answers.dart';
import 'package:family_groceries/analytics/posthog_client.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:uuid/uuid.dart';

/// The analytics consent on this install, as the router and More see it.
@immutable
class const AnalyticsState({
  /// False until the stored decision was read.
  final bool loaded = false,

  /// Null: not asked yet, or a yes under an older consent text
  /// ([consentTextVersion]). True: a yes to the current text; events and
  /// errors are sent while signed in, flags are this install's. Otherwise
  /// nothing is sent and flags are the ones all installs without consent
  /// share ([sharedFlagsId]).
  final bool? consent,

  /// The signed-in user's tester groups (`my_tester_groups`, job 337),
  /// empty while signed out or not known.
  final Set<String> testerGroups = const {},
});

/// What analytics keeps on the device, per install (not per account): the
/// pseudonymous install id, the consent decision, whether `first_open`
/// went out for this install id, the flags served without consent and the
/// last user's tester groups. The
/// install id and the `first_open` mark exist only while the consent is yes
/// (TDDDG §25).
abstract interface class AnalyticsStore() {
  /// Builds before #363 already read Play on some installations.
  Future<bool> legacyReferrerRead();

  Future<String?> installId();

  Future<void> saveInstallId(String id);

  /// Only a fresh SDK identity can be known to be anonymous. Older builds
  /// may have adopted an account's distinct id as the stored install id.
  Future<String?> anonymousInstallId();

  /// Recheck shared storage synchronously, including in beforeSend.
  bool stillAnonymous(String id);

  bool stillConsenting(String id, String version);

  Stream<void> get referralChanges;

  /// Clearing must throw if removal cannot be confirmed.
  Future<void> saveAnonymousInstallId(String? id);

  /// Deletes the install id and the `first_open` mark.
  Future<void> forgetInstallId();

  Future<bool?> consent();

  /// The [consentTextVersion] the stored decision was given under; null for
  /// one an older build stored.
  Future<String?> consentTextVersion();

  Future<void> saveConsent({
    required bool granted,
    required String textVersion,
  });

  /// Deletes the decision and its version: asked again at the next start.
  Future<void> forgetConsent();

  /// The install id `first_open` was sent for, if any.
  Future<String?> firstOpenSentFor();

  Future<void> saveFirstOpenSentFor(String installId);

  /// Deletes the internal-install mark a long press under More set before
  /// job 337: only the server's tester groups make a release build
  /// internal now.
  Future<void> forgetInternalInstallMark();

  /// [userId]'s tester groups as last read, or null if none were kept for
  /// that user.
  Future<Set<String>?> testerGroups(String userId);

  /// Keeps [groups] as [userId]'s, in place of any other user's.
  Future<void> saveTesterGroups(String userId, Set<String> groups);

  /// Deletes the tester groups kept (at sign-out).
  Future<void> forgetTesterGroups();

  /// The flags last served without consent ([PostHogClient.sharedFlags]),
  /// for an offline start; empty if none.
  Future<Map<String, bool>> sharedFlags();

  Future<void> saveSharedFlags(Map<String, bool> values);
}

/// Who is signed in, as analytics needs it. The e-mail and the sign-in
/// [providers] (`app_metadata.providers`) only decide `is_internal`,
/// `play_test` and whether this is a test account ([isTestAccount]); they
/// are never sent. [userId] is the account id (`auth.users.id`), the same
/// id RevenueCat already uses, and becomes the PostHog distinct id after
/// sign-in. It is not an e-mail.
@immutable
class const AnalyticsUser({
  final String? userId,
  final String? email,
  final String? householdId,
  final Set<String> providers = const {},
});

/// Records this install's answer for the signed-in user on the server
/// (`record_analytics_consent`, job 31), so server events such as an add over
/// Alexa follow the same consent. [installId] is null for an install that
/// said no and so has none; [answered] is true when the user just answered,
/// which makes it the user's newest answer; [textVersion] is the consent
/// text it was given under (null for a no an older build stored).
typedef ConsentRecorder = Future<void> Function({
  required String? installId,
  required bool consent,
  required bool internal,
  required bool answered,
  required String? textVersion,
});

/// Build facts every event carries.
@immutable
class const AnalyticsConfig({
  required final bool releaseBuild,

  /// ios, android, web, …
  required final String platform,

  /// `0.1.0+1023`.
  required final String appVersion,

  /// Also sends the `household` group (`$groups`). Group analytics is a
  /// paid PostHog add-on, so this stays off until Peter decides.
  required final bool householdGroups,
  final Set<String> internalHouseholds = const {},
  final Set<String> internalEmailDomains = const {},

  /// Flags on without PostHog ([Flags.forced]).
  final Set<String> forcedFlags = const {},

  /// The shared flag request carries the flag targeting of an internal
  /// user or one in a tester group ([sharedFlagsCarryTesterGroups]).
  final bool sharedFlagsTargeting = sharedFlagsCarryTesterGroups,
}) {
  /// The build number of [appVersion] (`1023`), null without one.
  int? get appBuild => switch (appVersion.split('+')) {
    [_, final build] => int.tryParse(build),
    _ => null,
  };
}

class _QueuedStep(final Future<void> Function() step) {
  final done = Completer<void>();
}

/// Product analytics, error tracking and feature flags for PostHog EU, on
/// the posthog_flutter SDK (docs/ANALYTICS.md).
///
/// The SDK is set up only after a yes on this install and stopped by a no.
/// Without a current yes the one request is for the flags every install
/// without consent shares ([PostHogClient.sharedFlags], Legal §18 FL1').
/// Events and errors also need someone signed in. Android attribution
/// passes [checkEvent] and [checkContext] before native SDK capture. Other
/// events pass the checks twice, here and in the SDK's
/// `beforeSend` ([_admit]), which also scrubs error reports.
///
/// The sole sign-in exception is [trackReferral] on an internal install.
class Analytics(
  final PostHogClient? _posthog,
  final AnalyticsStore _store,
  final AnalyticsConfig _config,
) extends Cubit<AnalyticsState> {
  this : super(const AnalyticsState());

  /// A build without a project key: nothing can be sent and no one is
  /// asked.
  factory off(AnalyticsStore store) => Analytics(
    null,
    store,
    const AnalyticsConfig(
      releaseBuild: false,
      platform: 'web',
      appVersion: '0',
      householdGroups: false,
    ),
  );

  /// The runtime toggles PostHog serves, all off until a first answer.
  late final flags = Flags(forced: _config.forcedFlags);

  /// Counts shared flag requests: only the newest one's answer counts.
  var _sharedRequest = 0;

  String? _installId;
  String? _anonymousInstallId;

  StreamSubscription<void>? _markerChanges;

  bool get anonymousInstall {
    final id = _installId;
    return _running &&
        id != null &&
        _anonymousInstallId == id &&
        _store.stillAnonymous(id);
  }

  /// A different tab can withdraw consent before its storage event arrives.
  bool get hasReferralConsent {
    final id = _installId;
    return hasCurrentConsent &&
        id != null &&
        _store.stillConsenting(id, consentTextVersion);
  }

  AnalyticsUser? _user;

  /// Who the auth client restored at start ([load]), until the session
  /// says who is signed in ([setUser]); decides only [_testAccount].
  AnalyticsUser? _restored;

  /// The SDK waits for a signed-in user who is not a test account: one was
  /// signed in on this run, or a yes is stored without an install id (one
  /// given while a test account was signed in), so signing out starts
  /// nothing.
  var _held = false;

  /// The SDK is set up and not stopped.
  var _running = false;

  /// The flag targeting PostHog has ([_flagTargeting]), null until sent.
  Map<String, Object>? _flagsSent;

  /// The targeting the newest shared flag request carried.
  Map<String, Object>? _sharedTargeting;

  /// SDK set-ups and stops, one after the other. The steps run in the zone
  /// that is waiting (a widget test's fake-async zone, or runAsync), never
  /// in [Zone.root]: a root-zone step finishes on a real timer the test zone
  /// never flushes, and the test sits until its timeout.
  final List<_QueuedStep> _queue = [];

  var _pumping = false;

  /// Bumps when [flush] takes the queue, so a microtask scheduled earlier
  /// does not run the same steps again.
  var _pumpTicket = 0;

  /// Completes when the current drain finishes. Created in the waiter's zone.
  final List<Completer<void>> _afterDrain = [];

  /// Set by the session: where this install's answer goes for the signed-in
  /// user.
  ConsentRecorder? recordConsent;

  /// The answer last recorded, so a token refresh does not record it again.
  String? _recorded;

  /// The consent text version [AnalyticsState.consent] was given under.
  String? _textVersion;

  /// The install id `first_open` went out for, claimed before the write so
  /// two quick yeses send one.
  String? _firstOpenFor;

  /// False until the signed-in user's tester groups have been read once.
  /// The app holds it before the session starts, so `first_open` can carry
  /// the tester-group mark. Tests leave it true.
  var _groupsReady = true;

  /// The app asked to hold `first_open` for tester groups. A later sign-in
  /// holds again, so its first event is not sent before the groups are read.
  var _waitForGroups = false;

  /// The user id [groupsReady] last released. A different sign-in waits again.
  String? _groupsHeldFor;

  /// Clock for [appOpened]'s dedupe. Tests move it; production uses now.
  DateTime Function() _clock = DateTime.now;

  /// The household's sticky Play-test mark, from `household_play_test`.
  var _householdPlayTest = false;

  /// Events captured while groups are still unread, sent after them.
  final _heldSends =
      <
        Future<void> Function(
          PostHogClient posthog,
          Map<String, Object> context,
        )
      >[];

  /// When `app_opened` last went out, so a cold start and the first
  /// foreground collapse into one.
  DateTime? _appOpenedAt;

  /// Whether this build can send at all.
  bool get enabled => _posthog != null;

  OnboardingAnswers onboardingAnswers(AnswerReceiptStore? store) =>
      OnboardingAnswers(
        store,
        send: (account, body) async {
          if (body['action'] == 'withdraw' ||
              (store != null &&
                  !isClosed &&
                  _posthog?.host == 'https://eu.i.posthog.com' &&
                  internalNow &&
                  flags.isOn(obR2Flag) &&
                  !_testAccount)) {
            await sendAnswerRequest(account, body);
          }
        },
      );

  /// Whether this install, the signed-in user and their household are
  /// internal now ([isInternal]); also for feedback (job 21), which is
  /// stored with or without consent and with or without a project key.
  bool get internalNow => isInternal(
    releaseBuild: _config.releaseBuild,
    testerGroups: state.testerGroups,
    householdId: _user?.householdId,
    email: _user?.email,
    providers: _user?.providers ?? const {},
    internalHouseholds: _config.internalHouseholds,
    internalEmailDomains: _config.internalEmailDomains,
    testerHousehold: testerHousehold,
    emulator: _signals.emulator,
    testFlight: _signals.testFlight,
    testLab: _signals.testLab,
  );

  /// Play review: the signed-in address, the household's sticky mark, or a
  /// Firebase Test Lab device. Separate from [internalNow]. The address is
  /// never a property. The device mark is read only after a current yes.
  bool get playTestNow =>
      _signals.testLab || isPlayReviewEmail(_user?.email) || _householdPlayTest;

  /// A yes to the current consent text. Device checks and the Play-test
  /// note run only then.
  bool get hasCurrentConsent =>
      state.consent == true && _textVersion == consentTextVersion;

  /// Emulator, TestFlight and Test Lab. False until a current yes, and
  /// again after a no. Not read from the device before that.
  var _signals = const InstallSignals();

  /// The device marks. Production sets them from [readSignals] only after
  /// a current yes; a no sets all three false.
  InstallSignals get installSignals => _signals;
  set installSignals(InstallSignals signals) {
    if (signals.emulator == _signals.emulator &&
        signals.testFlight == _signals.testFlight &&
        signals.testLab == _signals.testLab) {
      return;
    }
    if (isClosed) {
      return;
    }
    _signals = signals;
    _targetingChanged();
  }

  /// Reads the device. Tests replace it; production is [readInstallSignals].
  /// Called only from [load] on a stored current yes and from [decide] on
  /// a yes, and not at all while consent is no or not yet given.
  @visibleForTesting
  var readSignals = readInstallSignals;

  Future<void> _applyInstallSignals() async {
    final signals = await readSignals();
    if (!hasCurrentConsent || isClosed) {
      installSignals = const InstallSignals();
      return;
    }
    installSignals = signals;
  }

  void _clearInstallSignals() {
    installSignals = const InstallSignals();
  }

  /// The household's sticky Play-test mark. Setting it again after the
  /// account is known updates the person and the events that follow.
  bool get householdPlayTest => _householdPlayTest;
  set householdPlayTest(bool value) {
    if (_householdPlayTest == value || isClosed) {
      return;
    }
    _householdPlayTest = value;
    _registerContext();
    unawaited(_serially(_identify));
  }

  /// The next `first_open` waits for [groupsReady], unless the install is
  /// already internal from the build or the device. Stays in force for
  /// every later sign-in in this process.
  void holdFirstOpenForGroups() {
    _cancelReferrer();
    _waitForGroups = true;
    _groupsReady = false;
  }

  /// The signed-in user's tester groups have been applied, or the read
  /// failed. Sends what was waiting, `first_open` included.
  void groupsReady() {
    if (_groupsReady || isClosed) {
      return;
    }
    _groupsHeldFor = _user?.userId;
    _groupsReady = true;
    unawaited(
      _serially(() async {
        await _openSession();
        _flushHeld();
      }),
    );
  }

  /// Whether More offers the install id and a test error: in a build that
  /// can send, a debug or profile build or a user in the tester group
  /// `internal`. Not every [internalNow]: a test account or the RevenueCat
  /// tester household (App and Play Review's accounts) only keeps the
  /// analytics clean and gets no tools.
  bool get showsInternalTools =>
      enabled &&
      (!_config.releaseBuild ||
          state.testerGroups.contains(internalTesterGroup));

  /// The install id, while the consent is yes, for the copy button under
  /// More. After sign-in PostHog evaluates flags for the account id
  /// (`identify`), the same id as RevenueCat, so a `distinct_id` condition
  /// targets the account. This value stays the install id, also sent on
  /// every event as `install_id`.
  String? get flagInstallId => state.consent == true ? _installId : null;

  /// Set by the household's entitlements: the household, if it has a
  /// RevenueCat promotional grant (testers, App and Play Review).
  String? get testerHousehold => _testerHousehold;
  set testerHousehold(String? household) {
    _testerHousehold = household;
    _targetingChanged();
  }

  /// Set by the tester groups sync (`tester_groups.dart`): the signed-in
  /// user's tester groups.
  void setTesterGroups(Set<String> groups) {
    if (setEquals(groups, state.testerGroups) || isClosed) {
      return;
    }
    emit(_with(testerGroups: groups));
    _syncConsent();
    _targetingChanged();
  }

  String? _testerHousehold;

  /// Whether the consent screen is due: the build can send and this
  /// install has not decided yet.
  bool get asksConsent => enabled && state.loaded && state.consent == null;

  /// Reads the decision; after a yes it starts the SDK with the install id
  /// in the background. Without a yes no install id is kept, and one stored
  /// by an older build is deleted; the shared flags are cached ones at once,
  /// then PostHog's. A yes under an older consent text (or
  /// none, from a build before [consentTextVersion]) is no decision: it is
  /// deleted with the install id and the SDK's data on the device, as on a
  /// no, and the consent screen asks again. Call once before the first
  /// frame, with the [user] the auth client restored, if any: a test
  /// account's install then starts no SDK at all ([setUser]).
  Future<void> load({AnalyticsUser? user}) async {
    _markerChanges = _store.referralChanges.listen((_) {
      // Rebuild an open question after identification or withdrawal.
      if (!isClosed) {
        emit(_with());
      }
    });
    _restored = user;
    final (stored, decided, version, firstOpen, _) = await (
      _store.installId(),
      _store.consent(),
      _store.consentTextVersion(),
      _store.firstOpenSentFor(),
      _store.forgetInternalInstallMark(),
    ).wait;
    final outdated = decided == true && version != consentTextVersion;
    final consent = outdated ? null : decided;
    _textVersion = consent == null ? null : version;
    if (outdated) {
      _cancelReferrer(withdraw: true);
      await _store.forgetConsent();
    }
    if (consent == true) {
      _anonymousInstallId = await _store.anonymousInstallId();
      _firstOpenFor = firstOpen;
      _installId = stored != null && anyUuidPattern.hasMatch(stored)
          ? stored
          : null;
    } else {
      // A failed delete can leave only the anonymous copy of the UUID.
      // Retry all keys even when the reads above found nothing.
      await _store.forgetInstallId();
    }
    if (consent == false || outdated) {
      // An off whose clean-up did not finish (the app was closed) ends here,
      // and so does what the SDK kept after an outdated yes.
      unawaited(_serially(_forgetSdkState));
    }
    emit(
      AnalyticsState(
        loaded: true,
        consent: consent,
        testerGroups: state.testerGroups,
      ),
    );
    // The device is read only for a yes to the current text, after that
    // yes is what [hasCurrentConsent] sees, and before the SDK starts.
    if (consent == true) {
      await _applyInstallSignals();
    } else {
      _clearInstallSignals();
    }
    _held =
        _testAccount ||
        (consent == true && _installId == null && _restored == null);
    if (_sdkWanted) {
      unawaited(_serially(() => _start(fresh: false)));
    } else {
      await _loadSharedFlags();
    }
  }

  /// Signed in as [user], or signed out (null).
  /// A test account ([isTestAccount]) in a release build stops the SDK as
  /// a no would, without touching the answer, and gets the shared flags;
  /// the next signed-in user who is not one starts it again, signing out
  /// does not.
  void setUser(AnalyticsUser? user) {
    final wanted = _sdkWanted;
    if (user == null ||
        user.userId != _user?.userId ||
        (user.userId == null && user.email != _user?.email)) {
      _cancelReferrer();
    }
    _user = user;
    _restored = null;
    if (user == null) {
      _recorded = null;
      _groupsHeldFor = null;
    } else if (_waitForGroups &&
        user.userId != null &&
        user.userId != _groupsHeldFor) {
      // A second sign-in must not send before its own groups are read.
      // The previous user's groupsReady left the gate open.
      _groupsReady = false;
    }
    if (_testAccount) {
      _held = true;
    } else if (user != null) {
      _held = false;
    }
    if (wanted && !_sdkWanted) {
      unawaited(_serially(_stop));
      unawaited(_loadSharedFlags());
    } else if (!wanted && _sdkWanted) {
      unawaited(
        _serially(() async {
          await _start(fresh: false);
          await _openSession();
        }),
      );
    }
    _syncConsent();
    _targetingChanged();
    if (user != null) {
      // Queued behind the SDK's set-up, then behind the tester groups when
      // those are still unread, so first_open is never the unmarked one.
      unawaited(_serially(_openSession));
    }
  }

  /// A test account is signed in to a release build: nothing is sent.
  bool get _testAccount => switch (_user ?? _restored) {
    final user? =>
      _config.releaseBuild &&
          isTestAccount(email: user.email, providers: user.providers),
    null => false,
  };

  /// The SDK should run: a yes, and no test account signed in or [_held].
  bool get _sdkWanted => state.consent == true && !_testAccount && !_held;

  /// The user's answer on the consent screen or the More toggle. Yes starts
  /// the SDK with a new install id (unless it runs already) and sends
  /// `first_open` once per install id; the shared flags show until the
  /// SDK's arrive. No stops the SDK and deletes the install id, so a later
  /// yes starts with a new one, and switches to the shared flags.
  Future<void> decide({required bool granted}) async {
    _textVersion = consentTextVersion;
    emit(_with(consent: granted));
    if (!granted) {
      _cancelReferrer(withdraw: true);
      // A no does not read the device, and drops marks a yes had read.
      _clearInstallSignals();
      // The server learns the no under the id it had (job 31) before it goes.
      _syncConsent(answered: true, installId: _installId);
      _anonymousInstallId = null;
      _installId = null;
      _firstOpenFor = null;
      try {
        await _store.saveConsent(
          granted: false,
          textVersion: consentTextVersion,
        );
      } finally {
        await _store.forgetInstallId();
        // Not behind the SDK's stop, which waits for a start in progress: the
        // SDK's own flags no longer land once the consent is not yes.
        await _loadSharedFlags();
        await _serially(_stop);
      }
      return;
    }
    if (_config.platform == 'android') {
      unawaited(setReferrerConsent(granted: true));
    }
    // A yes signed out (the guided start) starts the SDK even after a test
    // account; one while a test account is signed in does not.
    _held = _testAccount;
    // Queued before the first await, so an event tracked right after the
    // yes waits for the start. The device is read inside that step, and
    // only while the yes still stands, before the SDK starts.
    final starting = _serially(() async {
      if (!hasCurrentConsent) {
        return;
      }
      await _applyInstallSignals();
      await _start(fresh: true);
    });
    await _store.saveConsent(granted: true, textVersion: consentTextVersion);
    await starting;
    final id = _installId;
    if (id == null) {
      return;
    }
    _syncConsent(answered: true);
    await _openSession();
  }

  /// Identifies the account, then sends `first_open` once. Waits for tester
  /// groups unless the install is already internal. A yes before sign-in
  /// has no user yet: it goes at the sign-in. `app_opened` is not sent
  /// here: a household switch calls [setUser] again, and that must not
  /// count as another session.
  Future<void> _openSession() async {
    if (!_live) {
      return;
    }
    if (!_groupsReady && !internalNow) {
      return;
    }
    final generation = _referrerGeneration;
    await _identify();
    await _emitFirstOpen();
    if (_config.platform == 'android' &&
        generation == _referrerGeneration &&
        !_checkingReferrer &&
        !_closing) {
      _checkingReferrer = true;
      unawaited(_attributeInstall(generation));
    }
  }

  var _referrerGeneration = 0;
  var _checkingReferrer = false;
  var _closing = false;

  void _cancelReferrer({bool withdraw = false}) {
    _referrerGeneration++;
    if (withdraw && _config.platform == 'android') {
      _checkingReferrer = false;
      unawaited(setReferrerConsent(granted: false));
    } else if (_checkingReferrer) {
      _checkingReferrer = false;
      unawaited(cancelInstallAttribution());
    }
  }

  Future<void> _attributeInstall(int generation) async {
    final id = _installId;
    final userId = _user?.userId;
    bool eligible() =>
        generation == _referrerGeneration &&
        _live &&
        hasCurrentConsent &&
        _installId == id &&
        _user?.userId == userId &&
        !_holdEvents;
    try {
      // Only native claims the installation, just before the Binder call.
      if (!eligible() || await _store.legacyReferrerRead() || !eligible()) {
        return;
      }
      final tags = await readInstallAttribution();
      if (tags != null && eligible()) {
        final context = _context();
        checkContext(context);
        await captureInstallAttribution(
          distinctId: userId ?? id!,
          properties: {...tags, ...context},
        );
      }
    } on Object {
      // Fail closed on storage errors. Never report referrer details.
    } finally {
      if (generation == _referrerGeneration) {
        _checkingReferrer = false;
      }
    }
  }

  /// The account id becomes the distinct id, with only the two yes/no
  /// person properties. Earlier events on the install id alias onto it.
  Future<void> _identify() async {
    final posthog = _posthog;
    final id = _user?.userId;
    if (posthog == null || !_live || id == null) {
      return;
    }
    try {
      // Sign-out does not reset PostHog. Close the anonymous path before
      // identify can race a sign-out, time out or finish after a restart.
      // Always retry the durable removal, even after a failed attempt
      // cleared our local copy or a startup read failed.
      _anonymousInstallId = null;
      await _store.saveAnonymousInstallId(null);
      if (!_live || _user?.userId != id) {
        return;
      }
      // A hung native identify must not hold the serial chain, or
      // first_open and later events never leave.
      await posthog
          .identify(id, {'is_internal': internalNow, 'play_test': playTestNow})
          .timeout(const Duration(seconds: 3));
    } on Object catch (e) {
      debugPrint('analytics: not identified: ${e.runtimeType}');
    }
  }

  /// `first_open`, once per install id.
  Future<void> _emitFirstOpen() async {
    final id = _installId;
    if (id == null || _firstOpenFor == id || !_live) {
      return;
    }
    _firstOpenFor = id;
    track('first_open');
    await _store.saveFirstOpenSentFor(id);
  }

  /// [appOpened]'s clock. Production leaves it on [DateTime.now].
  @visibleForTesting
  DateTime Function() get clock => _clock;

  @visibleForTesting
  set clock(DateTime Function() now) => _clock = now;

  /// `app_opened` for a foreground, including the session that sends
  /// `first_open`. A second call within five seconds sends nothing, so a
  /// cold start and the framework's first `onShow` count once.
  void appOpened({DateTime? at}) {
    final now = at ?? _clock();
    final last = _appOpenedAt;
    if (last != null && now.difference(last) < const Duration(seconds: 5)) {
      return;
    }
    if (!_willSend) {
      return;
    }
    _appOpenedAt = now;
    track('app_opened');
  }

  /// Runs [step] after the steps already queued, in the zone that drains the
  /// queue. Chaining with [Future.then] would resume in the zone that created
  /// the previous future (often runAsync), which a later `await flush()` in
  /// the test zone never flushes.
  Future<void> _serially(Future<void> Function() step) {
    final job = _QueuedStep(step);
    _queue.add(job);
    _schedulePump();
    return job.done.future;
  }

  void _schedulePump() {
    if (_pumping) {
      return;
    }
    final ticket = ++_pumpTicket;
    scheduleMicrotask(() {
      if (ticket != _pumpTicket || _pumping) {
        return;
      }
      unawaited(_pumpQueue());
    });
  }

  Future<void> _pumpQueue() async {
    if (_pumping) {
      return;
    }
    _pumping = true;
    try {
      while (_queue.isNotEmpty) {
        final job = _queue.removeAt(0);
        try {
          await job.step();
          job.done.complete();
        } on Object catch (error, stack) {
          job.done.completeError(error, stack);
        }
      }
    } finally {
      _pumping = false;
      final waiting = List<Completer<void>>.of(_afterDrain);
      _afterDrain.clear();
      for (final gate in waiting) {
        if (!gate.isCompleted) {
          gate.complete();
        }
      }
      if (_queue.isNotEmpty) {
        _schedulePump();
      }
    }
  }

  /// Sets the SDK up. A [fresh] yes gets a new install id: the SDK seeds a
  /// new one, or, if it kept an id from an earlier yes on this device,
  /// replaces it.
  Future<void> _start({required bool fresh}) async {
    final posthog = _posthog;
    if (posthog == null || _running || !_sdkWanted || isClosed) {
      return;
    }
    final seed = fresh ? const Uuid().v4() : _installId;
    try {
      var id = await posthog.start(
        installId: seed,
        admit: _admit,
        referralConsent: (id) =>
            id == _installId && _canSendEvent('heard_about_answered'),
        onFlags: () => unawaited(_refreshFlags()),
      );
      if (fresh && id != seed) {
        id = await posthog.newDistinctId();
      }
      if (!_sdkWanted) {
        // A no or a test account came while the SDK started.
        await posthog.stop();
        return;
      }
      if (fresh) {
        _anonymousInstallId = id;
      }
      _running = true;
      if (id != _installId) {
        _installId = id;
        await _store.saveInstallId(id);
        if (fresh && _anonymousInstallId == id) {
          await _store.saveAnonymousInstallId(id);
        }
        if (!fresh) {
          _syncConsent();
        }
      }
      _registerContext();
      unawaited(_refreshFlags());
    } on Object catch (e) {
      debugPrint('analytics: PostHog did not start: ${e.runtimeType}');
    }
  }

  Future<void> _stop() async {
    if (!_running) {
      return;
    }
    _running = false;
    _flagsSent = null;
    try {
      await _posthog?.stop();
    } on Object catch (e) {
      debugPrint('analytics: PostHog did not stop: ${e.runtimeType}');
    }
  }

  Future<void> _forgetSdkState() async {
    try {
      await _posthog?.forget();
    } on Object catch (e) {
      debugPrint('analytics: PostHog state not deleted: ${e.runtimeType}');
    }
  }

  Future<void> _refreshFlags() async {
    final posthog = _posthog;
    if (posthog == null || !_running) {
      return;
    }
    try {
      final values = await posthog.flags();
      // Empty: no answer yet, so the shared flags stay until one comes.
      if (_running && _sdkWanted && values.isNotEmpty) {
        flags.replace(values);
      }
    } on Object catch (e) {
      debugPrint('analytics: flags not read: ${e.runtimeType}');
    }
  }

  /// Without a current yes: the flags all installs without consent share,
  /// the cached ones at once, then in the background PostHog's, which a
  /// yes or a newer request in between discards.
  Future<void> _loadSharedFlags() async {
    final posthog = _posthog;
    if (posthog == null || _sdkWanted) {
      return;
    }
    final request = ++_sharedRequest;
    final targeting = _sharedTargeting = _config.sharedFlagsTargeting
        ? _sharedFlagTargeting()
        : const <String, Object>{};
    bool current() =>
        request == _sharedRequest && !_sdkWanted && !flags.isClosed;
    final cached = await _store.sharedFlags();
    if (current()) {
      flags.replace(cached);
    }
    unawaited(() async {
      final served = await posthog.sharedFlags(
        platform: _config.platform,
        appVersion: _config.appVersion,
        targeting: targeting,
      );
      if (served != null && current()) {
        flags.replace(served);
        // A tester's answer is theirs: the device keeps only everyone's.
        if (targeting.isEmpty) {
          await _store.saveSharedFlags(served);
        }
      }
    }());
  }

  /// The user, the household or the tester groups changed: the context
  /// and the flag targeting follow, and so do the shared flags when they
  /// carry the targeting ([AnalyticsConfig.sharedFlagsTargeting]).
  void _targetingChanged() {
    _registerContext();
    if (_config.sharedFlagsTargeting &&
        state.loaded &&
        !_sdkWanted &&
        !mapEquals(_sharedFlagTargeting(), _sharedTargeting)) {
      unawaited(_loadSharedFlags());
    }
  }

  /// What flags are targeted by: `is_internal` and `tester_groups`
  /// ([testerGroupsProperty], empty for none, so that leaving a group
  /// replaces the value the SDK had).
  Map<String, Object> _flagTargeting() => {
    'is_internal': internalNow,
    'tester_groups': testerGroupsProperty(state.testerGroups),
  };

  /// [_flagTargeting] for the shared flag request: nothing unless internal
  /// or in a group, so everyone else's request stays as without the switch.
  Map<String, Object> _sharedFlagTargeting() =>
      internalNow || state.testerGroups.isNotEmpty
      ? _flagTargeting()
      : const {};

  /// Hands [event] to PostHog if analytics is live; refuses (and drops)
  /// anything [checkEvent] does not allow.
  void track(String event, [Map<String, Object> properties = const {}]) {
    // Only the native reader can authorize attribution across engines.
    if (!_willSend ||
        event == 'install_attribution' ||
        event == 'onboarding_answers') {
      return;
    }
    _trackEvent(event, properties);
  }

  /// The optional onboarding answer can precede sign-in on an internal install.
  void trackReferral(String source) {
    _trackEvent('heard_about_answered', {'source': source});
  }

  void _trackEvent(String event, Map<String, Object> properties) {
    if (!_canSendEvent(event)) {
      return;
    }
    try {
      checkEvent(event, properties);
    } on RefusedEvent catch (e) {
      debugPrint('analytics: $e');
      return;
    }
    _whenRunning(
      (posthog, context) => posthog.capture(event, {...properties, ...context}),
      event: event,
    );
  }

  /// Reports an error to PostHog error tracking, scrubbed
  /// ([scrubMessage]); same rules as events.
  void captureException(
    Object error,
    StackTrace? stack, {
    bool handled = false,
  }) {
    if (!_willSend) {
      return;
    }
    final (inner, trace) = switch (error) {
      AsyncError(:final error, :final stackTrace) => (
        error,
        stack ?? stackTrace,
      ),
      _ => (error, stack),
    };
    final Map<String, Object> report;
    try {
      report = {
        'type': errorType(inner),
        'value': scrubMessage(inner),
        'handled': handled,
      };
    } on Object catch (e) {
      // Reporting an error must never raise one.
      debugPrint('analytics: exception not captured: ${e.runtimeType}');
      return;
    }
    _whenRunning(
      (posthog, context) => posthog.captureException(inner, trace, {
        ...context,
        _reportKey: report,
      }),
    );
  }

  /// Hands an event to the SDK once it runs, so one captured while it starts
  /// (right after the yes, or at app start) is not lost, with the context of
  /// that moment; dropped if analytics is no longer live by then.
  /// Events wait for the tester groups when the install is not already
  /// internal, so the first of them is not sent unmarked.
  bool get _holdEvents => !_groupsReady && !internalNow && _user != null;

  void _flushHeld() {
    final held = [..._heldSends];
    _heldSends.clear();
    held.forEach(_whenRunning);
  }

  void _whenRunning(
    Future<void> Function(PostHogClient posthog, Map<String, Object> context)
    send, {
    String? event,
  }) {
    if (_holdEvents) {
      _heldSends.add(send);
      return;
    }
    void now() {
      if (!_liveFor(event)) {
        return;
      }
      try {
        final context = _context();
        checkContext(context);
        unawaited(send(_posthog!, context));
      } on Object catch (e) {
        debugPrint('analytics: not sent: $e');
      }
    }

    if (_liveFor(event)) {
      now();
    } else if (_queue.isNotEmpty || _pumping) {
      // Behind the set-up, in the same drain, so the event is not a
      // [Future.then] parked in another zone.
      unawaited(
        _serially(() async {
          now();
        }),
      );
    } else {
      scheduleMicrotask(now);
    }
  }

  /// Keeps the context as the SDK's super properties, so an event the SDK
  /// builds itself, a native crash report, carries it too: above all
  /// `$geoip_disable` and `is_internal`.
  void _registerContext() {
    final posthog = _posthog;
    final id = _installId;
    if (posthog == null || !_running || !_sdkWanted || id == null) {
      return;
    }
    unawaited(
      posthog
          .register({
            'install_id': id,
            'household_id': _user?.householdId,
            'platform': _config.platform,
            'app_version': _config.appVersion,
            'is_internal': internalNow,
            'play_test': playTestNow,
            r'$geoip_disable': true,
          })
          .catchError((Object e) {
            debugPrint('analytics: context not registered: ${e.runtimeType}');
          }),
    );
    // Flags may be released to internal installs or tester groups only,
    // or from a build on (docs/ANALYTICS.md). Only installs with a yes send
    // `app_build`, so a version condition never matches the shared request
    // (Legal §18 L2).
    final targeting = {
      ..._flagTargeting(),
      'platform': _config.platform,
      'app_version': _config.appVersion,
      'app_build': ?_config.appBuild,
    };
    if (!mapEquals(targeting, _flagsSent)) {
      _flagsSent = targeting;
      unawaited(
        posthog
            .flagProperties(targeting)
            .then((_) => _refreshFlags())
            .catchError((Object e) {
              _flagsSent = null;
              debugPrint('analytics: flag targeting not set: ${e.runtimeType}');
            }),
      );
    }
  }

  /// Hands what the SDK holds to PostHog now. Drains the queue in this zone:
  /// a widget test awaits it in the fake-async zone, and the guided start
  /// awaits it inside runAsync. Either way the steps' timers and microtasks
  /// are ones that waiter flushes.
  Future<void> flush() async {
    if (_pumping) {
      final gate = Completer<void>();
      _afterDrain.add(gate);
      await gate.future;
    }
    if (_queue.isNotEmpty) {
      // A microtask scheduled in the other zone has not run. Take the queue.
      _pumpTicket++;
      await _pumpQueue();
    }
    if (_running) {
      await _posthog?.flush();
    }
  }

  /// Ordinary events require consent and a signed-in non-test account.
  bool get _willSend =>
      _posthog != null && _sdkWanted && _user != null && !isClosed;

  /// The only event allowed before an account. Even after sign-in it
  /// requires a current yes and an internal install. Never queue for setup.
  bool _canSendEvent(String? event) => event == 'heard_about_answered'
      ? (_user != null || anonymousInstall) &&
            hasReferralConsent &&
            _sdkWanted &&
            _running &&
            _installId != null &&
            !isClosed &&
            internalNow
      : _willSend;

  bool _liveFor(String? event) =>
      _canSendEvent(event) && _running && _installId != null;

  bool get _live => _liveFor(null);

  Map<String, Object> _context() {
    final household = _user?.householdId;
    return {
      'install_id': _installId!,
      'household_id': ?household,
      'platform': _config.platform,
      'app_version': _config.appVersion,
      'is_internal': internalNow,
      'play_test': playTestNow,
      r'$geoip_disable': true,
      r'$process_person_profile': false,
      if (_config.householdGroups && household != null)
        r'$groups': {'household': household},
    };
  }

  /// The SDK's `beforeSend`: what of [event] may leave the app, or null.
  /// Events are checked again, since consent or the user may have changed
  /// since [track]; an error report keeps its context and the scrubbed
  /// `$exception_list` only, and comes only from [captureException].
  Map<String, Object>? _admit(String event, Map<String, Object> captured) {
    if (event == 'onboarding_answers' ||
        !_liveFor(event) ||
        (event == 'heard_about_answered' &&
            captured['install_id'] != _installId)) {
      return null;
    }
    if (event == r'$identify') {
      return _personSet(captured[r'$set']);
    }
    // Since SDK 6 the native event already includes device, session and
    // screen properties. Drop SDK metadata before checking the app fields.
    // A screen name can include an invite code.
    final properties = {
      for (final MapEntry(:key, :value) in captured.entries)
        if (!key.startsWith(r'$') ||
            contextKeys.contains(key) ||
            (event == r'$exception' && exceptionKeys.contains(key)))
          key: value,
    };
    final context = {
      for (final MapEntry(:key, :value) in properties.entries)
        if (contextKeys.contains(key)) key: value,
    };
    try {
      checkContext(context);
      if (event != r'$exception') {
        checkEvent(event, {
          for (final MapEntry(:key, :value) in properties.entries)
            if (!contextKeys.contains(key)) key: value,
        });
        return properties;
      }
    } on RefusedEvent catch (e) {
      debugPrint('analytics: $e');
      return null;
    }
    final report = properties[_reportKey];
    final list = properties[r'$exception_list'];
    if (report is! Map || list is! List || list.isEmpty) {
      return null;
    }
    // The native channel round trip erases the report's generic types.
    final clean = switch (report) {
      {
        'type': final String type,
        'value': final String value,
        'handled': final bool handled,
      } =>
        <String, Object>{'type': type, 'value': value, 'handled': handled},
      _ => null,
    };
    if (clean == null) {
      return null;
    }
    return {
      ...context,
      r'$exception_level': 'error',
      r'$exception_list': [
        for (final (index, item) in list.indexed)
          if (item is Map) scrubException(item, index == 0 ? clean : null),
      ],
    };
  }

  /// Records the answer of this install for the signed-in user: always when
  /// the user just [answered], otherwise (sign-in, start) once per change. A
  /// failure is retried on the next sign-in or app start.
  void _syncConsent({bool answered = false, String? installId}) {
    final record = recordConsent;
    final consent = state.consent;
    final user = _user;
    // A test account's answer is not recorded: no server events for it.
    if (!enabled ||
        record == null ||
        consent == null ||
        user == null ||
        _testAccount) {
      return;
    }
    // A yes always has an install id; a no keeps the one it had, if any.
    final id = answered ? installId ?? _installId : _installId;
    if (consent && id == null) {
      return;
    }
    final internal = internalNow;
    final version = _textVersion;
    final key = '${user.email}|$consent|$internal|$id|$version';
    if (!answered && key == _recorded) {
      return;
    }
    _recorded = key;
    unawaited(
      Future.sync(
        () => record(
          installId: id,
          consent: consent,
          internal: internal,
          answered: answered,
          textVersion: version,
        ),
      ).catchError((Object e) {
        if (_recorded == key) {
          _recorded = null;
        }
        debugPrint('analytics: consent not recorded: ${e.runtimeType}');
      }),
    );
  }

  AnalyticsState _with({bool? consent, Set<String>? testerGroups}) =>
      AnalyticsState(
        loaded: state.loaded,
        consent: consent ?? state.consent,
        testerGroups: testerGroups ?? state.testerGroups,
      );

  @override
  Future<void> close() async {
    _closing = true;
    _cancelReferrer();
    _posthog?.cancelFlagUpdates();
    await _markerChanges?.cancel();
    await flags.close();
    await super.close();
  }
}

/// `$identify` may leave with only the two yes/no person properties.
/// Anything else in `$set`, an address included, is dropped. Null when
/// either flag is missing: that identify is not sent.
Map<String, Object>? _personSet(Object? set) {
  if (set is! Map) {
    return null;
  }
  final internal = set['is_internal'];
  final play = set['play_test'];
  if (internal is! bool || play is! bool) {
    return null;
  }
  return {
    r'$set': {'is_internal': internal, 'play_test': play},
  };
}

/// `app_opened` when the app is shown, kept for the life of the process.
AppLifecycleListener? _foregroundOpens;

/// Counts a session at startup and each time the app comes to the
/// foreground. The two that land together collapse in [Analytics.appOpened].
/// Signing in or switching household does not count as another open.
void listenForAppOpens(Analytics analytics) {
  analytics.appOpened();
  _foregroundOpens ??= AppLifecycleListener(
    onShow: () => analytics.appOpened(),
  );
}

/// Drops the process-wide foreground listener. Tests that call
/// [listenForAppOpens] use this so a later test does not keep it.
@visibleForTesting
void debugStopAppOpens() {
  _foregroundOpens?.dispose();
  _foregroundOpens = null;
}

/// Where [Analytics.captureException] hands the scrubbed type and message
/// to [Analytics._admit]; never sent.
const _reportKey = 'snacklist_report';

/// The properties every event carries ([contextKeys]), and only those.
/// Throws [RefusedEvent] for an unknown key, a value of the wrong shape or
/// a missing install id.
void checkContext(Map<String, Object?> context) {
  bool ok(String key, Object? value) => switch (key) {
    'install_id' => value is String && anyUuidPattern.hasMatch(value),
    'household_id' => value is String && anyUuidPattern.hasMatch(value),
    'platform' => value is String && platforms.contains(value),
    'app_version' => value is String && versionPattern.hasMatch(value),
    'is_internal' => value is bool,
    'play_test' => value is bool,
    r'$geoip_disable' => value == true,
    r'$process_person_profile' => value == false,
    r'$groups' =>
      value is Map &&
          value.length == 1 &&
          value['household'] is String &&
          anyUuidPattern.hasMatch(value['household'] as String),
    _ => false,
  };
  for (final MapEntry(:key, :value) in context.entries) {
    if (!ok(key, value)) {
      throw RefusedEvent('context property $key refused');
    }
  }
  if (!context.containsKey('install_id')) {
    throw const RefusedEvent('context without install_id');
  }
}
