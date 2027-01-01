import 'dart:async';

import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/analytics/consent_version.dart';
import 'package:family_groceries/analytics/events.dart';
import 'package:family_groceries/analytics/install_signals.dart';
import 'package:family_groceries/analytics/posthog_client.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:posthog_flutter/posthog_flutter.dart';

import 'fakes.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late NativePostHog native;
  late FlagsServer server;
  late MemoryAnalyticsStore store;
  late Analytics analytics;

  setUp(() async {
    native = NativePostHog()..install();
    server = FlagsServer();
    store = MemoryAnalyticsStore();
    analytics = await loadedAnalytics(store, server: server);
  });

  /// The bodies of the flag requests made without the SDK.
  List<Object?> sharedRequests() => [for (final r in server.requests) r.body];

  tearDown(() => analytics.close());

  group('consent', () {
    test('a fresh install has not decided and is asked', () {
      expect(analytics.state.consent, isNull);
      expect(analytics.asksConsent, isTrue);
    });

    test('before the decision the SDK is not even set up; only the shared '
        'flags are asked for', () async {
      analytics
        ..setUser(customer)
        ..track('item_ticked')
        ..captureException(StateError('boom'), StackTrace.current);
      await analytics.flush();
      await pumpEventQueue();
      expect(native.calls, isEmpty, reason: 'no setup, no event');
      expect(sharedRequests(), [sharedFlagsBody]);
    });

    test('yes sets the SDK up and sends one first_open per install', () async {
      analytics.setUser(customer);
      await analytics.decide(granted: true);
      await analytics.decide(granted: true);
      await analytics.flush();
      expect(native.methods.where((m) => m == 'setup'), hasLength(1));
      expect(native.names, ['first_open']);
      expect(store.firstOpen, store.id);

      // The next start of the same install sends no second first_open.
      final again = await loadedAnalytics(store);
      again.setUser(customer);
      await again.decide(granted: true);
      await again.flush();
      expect(native.names.where((n) => n == 'first_open'), ['first_open']);
      expect(again.asksConsent, isFalse);
      await again.close();
    });

    test('no never sets the SDK up, now or at the next start', () async {
      analytics.setUser(customer);
      await analytics.decide(granted: false);
      analytics
        ..track('item_added', {'source': 'typed'})
        ..captureException(StateError('boom'), null);
      await analytics.flush();
      final again = await loadedAnalytics(store, server: server);
      again.setUser(customer);
      await again.flush();
      await pumpEventQueue();
      expect(native.calls, isEmpty);
      expect(sharedRequests(), List.filled(3, sharedFlagsBody));
      expect(store.decided, isFalse);
      expect(again.asksConsent, isFalse);
      await again.close();
    });

    test('turning it off stops the SDK at once', () async {
      analytics.setUser(customer);
      await analytics.decide(granted: true);
      await analytics.decide(granted: false);
      expect(native.methods.last, 'close');
      final before = native.calls.length;
      analytics
        ..track('item_ticked')
        ..captureException(StateError('boom'), null);
      await analytics.flush();
      expect(native.calls, hasLength(before));
    });

    test('turning it off deletes what the SDK keeps on the device', () async {
      analytics.setUser(customer);
      await analytics.decide(granted: true);
      expect(native.forgotten, isEmpty);
      await analytics.decide(granted: false);
      expect(native.forgotten, ['phc_unit_test']);
    });

    test('a start with a stored no deletes it again, without setting the SDK '
        'up', () async {
      store.decided = false;
      final again = await loadedAnalytics(store);
      expect(native.forgotten, ['phc_unit_test']);
      expect(native.calls, isEmpty);
      await again.close();
    });

    test('a later yes from More sends first_open then', () async {
      analytics.setUser(customer);
      await analytics.decide(granted: false);
      await analytics.decide(granted: true);
      await analytics.flush();
      expect(native.names, ['first_open']);
    });

    test('an event right after the yes, while the SDK starts, is sent '
        'with the install id', () async {
      analytics.setUser(customer);
      final yes = analytics.decide(granted: true);
      analytics.track('item_ticked');
      await yes;
      await analytics.flush();
      expect(native.names, containsAll(['first_open', 'item_ticked']));
      expect(
        propsOf(
          native.events.firstWhere((e) => e['event'] == 'item_ticked'),
        )['install_id'],
        store.id,
      );
    });

    test('an event at app start, while the SDK starts, is sent', () async {
      await analytics.decide(granted: true);
      final again = Analytics(testClient(), store, releaseConfig);
      await again.load();
      again
        ..setUser(customer)
        ..track('store_reordered');
      await again.flush();
      expect(native.names.last, 'store_reordered');
      await again.close();
    });

    test('two quick yeses send one first_open', () async {
      analytics.setUser(customer);
      await Future.wait([
        analytics.decide(granted: true),
        analytics.decide(granted: true),
      ]);
      await analytics.flush();
      expect(native.names, ['first_open']);
    });

    test('a no while the SDK starts leaves it stopped', () async {
      analytics.setUser(customer);
      final yes = analytics.decide(granted: true);
      await analytics.decide(granted: false);
      await yes;
      await analytics.flush();
      final lifecycle = native.methods.where(
        (m) => m == 'setup' || m == 'close',
      );
      expect(lifecycle.lastOrNull, isNot('setup'));
      expect(native.names, isEmpty);
      expect(store.id, isNull);
    });

    test('the device is not read until a current yes', () async {
      var emulatorReads = 0;
      var flagReads = 0;
      Future<InstallSignals> read({
        Future<bool> Function()? emulatorOf,
        Future<Map<String, Object?>?> Function()? flagsOf,
      }) => readInstallSignals(
        emulatorOf: () async {
          emulatorReads++;
          return true;
        },
        flagsOf: () async {
          flagReads++;
          return const {'testFlight': true, 'testLab': 'true'};
        },
      );

      final fresh = Analytics(
        testClient(),
        MemoryAnalyticsStore(),
        releaseConfig,
      )..readSignals = read;
      await fresh.load();
      await fresh.flush();
      expect(emulatorReads, 0, reason: 'no decision yet');
      expect(flagReads, 0);
      expect(fresh.internalNow, isFalse);
      expect(fresh.playTestNow, isFalse);

      await fresh.decide(granted: false);
      await fresh.flush();
      expect(emulatorReads, 0, reason: 'a no does not read');
      expect(flagReads, 0);
      expect(fresh.internalNow, isFalse);
      expect(fresh.playTestNow, isFalse);

      await fresh.decide(granted: true);
      await fresh.flush();
      expect(emulatorReads, 1);
      expect(flagReads, 1);
      expect(fresh.internalNow, isTrue);
      expect(fresh.playTestNow, isTrue);

      await fresh.decide(granted: false);
      await fresh.flush();
      expect(emulatorReads, 1, reason: 'withdrawal does not read again');
      expect(flagReads, 1);
      expect(fresh.internalNow, isFalse);
      expect(fresh.playTestNow, isFalse);
      await fresh.close();

      final kept = MemoryAnalyticsStore()
        ..decided = true
        ..textVersion = consentTextVersion;
      final stored = Analytics(testClient(), kept, releaseConfig)
        ..readSignals = read;
      await stored.load();
      await stored.flush();
      expect(emulatorReads, 2, reason: 'a stored current yes reads at load');
      expect(flagReads, 2);
      expect(stored.hasCurrentConsent, isTrue);
      expect(stored.internalNow, isTrue);
      await stored.close();

      final older = MemoryAnalyticsStore()
        ..decided = true
        ..textVersion = '2026-10-30';
      final outdated = Analytics(testClient(), older, releaseConfig)
        ..readSignals = read;
      await outdated.load();
      await outdated.flush();
      expect(emulatorReads, 2, reason: 'an outdated yes is not a yes');
      expect(flagReads, 2);
      expect(outdated.state.consent, isNull);
      expect(outdated.internalNow, isFalse);
      await outdated.close();
    });

    test('a build without a key never asks and never sends', () async {
      final off = Analytics.off(store);
      await off.load();
      off.setUser(customer);
      expect(off.enabled, isFalse);
      expect(off.asksConsent, isFalse);
      await off.decide(granted: true);
      off.track('item_ticked');
      await off.flush();
      expect(native.calls, isEmpty);
      await off.close();
    });
  });

  // Legal Review 2026-11-01, addendum 12:35: every decision carries the
  // version of the text it was given under; a yes under an older or no
  // version is no decision.
  group('the consent text version', () {
    const kept = '0b9f8e3c-1d2a-4c5b-8e7f-123456789abc';

    MemoryAnalyticsStore storedYes(String? version) => MemoryAnalyticsStore()
      ..id = kept
      ..decided = true
      ..textVersion = version
      ..firstOpen = kept;

    for (final (label, version) in [
      ('no version', null),
      ('an older version', '2026-10-30'),
      ('the pre-layered version', '2026-12-12'),
      ('an unknown version', '2099-01-01'),
    ]) {
      test('a yes with $label is asked again and sends only the shared flag '
          'request', () async {
        final older = storedYes(version);
        final own = FlagsServer();
        final a = Analytics(testClient(own), older, releaseConfig);
        expect(a.hasCurrentConsent, isFalse);
        a.track('item_ticked');
        final startup = a.load();
        expect(a.hasCurrentConsent, isFalse);
        a.track('item_ticked');
        await startup;
        expect(a.hasCurrentConsent, isFalse);
        a
          ..setUser(customer)
          ..track('item_ticked')
          ..captureException(StateError('boom'), StackTrace.current);
        await a.flush();
        await pumpEventQueue();
        expect(a.state.consent, isNull);
        expect(a.asksConsent, isTrue);
        expect(a.flags.isOn('new-thing'), isFalse);
        expect(native.calls, isEmpty, reason: 'no setup, no event');
        expect([for (final r in own.requests) r.body], [sharedFlagsBody]);
        expect(native.forgotten, ['phc_unit_test'], reason: 'as on a no');
        expect(older.id, isNull);
        expect(older.firstOpen, isNull);
        expect(older.decided, isNull, reason: 'asked again at every start');
        expect(older.textVersion, isNull);
        await a.close();
      });
    }

    test(
      'a yes to the current version sends events and asks for flags',
      () async {
        native.served = {'new-thing': true};
        final current = storedYes(consentTextVersion);
        final a = await loadedAnalytics(current);
        a
          ..setUser(customer)
          ..track('item_ticked');
        await a.flush();
        await pumpEventQueue();
        expect(a.state.consent, isTrue);
        expect(a.asksConsent, isFalse);
        expect(native.methods, containsAll(['setup', 'getAllFeatureFlags']));
        expect(native.names, ['item_ticked']);
        expect(a.flags.isOn('new-thing'), isTrue);
        expect(native.forgotten, isEmpty);
        await a.close();
      },
    );

    test('a new yes after the re-ask stores the current version', () async {
      final older = storedYes(null);
      final a = await loadedAnalytics(older);
      a.setUser(customer);
      await a.decide(granted: true);
      await a.flush();
      expect(older.decided, isTrue);
      expect(older.textVersion, consentTextVersion);
      expect(older.id, allOf(isNotNull, isNot(kept)));
      expect(native.names, ['first_open']);
      await a.close();
    });

    test('a no is stored with the version and sends only shared flag '
        'requests', () async {
      analytics.setUser(customer);
      await analytics.decide(granted: false);
      analytics.track('item_ticked');
      await analytics.flush();
      await pumpEventQueue();
      expect(store.decided, isFalse);
      expect(store.textVersion, consentTextVersion);
      expect(native.calls, isEmpty);
      expect(sharedRequests(), List.filled(2, sharedFlagsBody));
    });

    test('a no an older build stored stays a no', () async {
      final older = MemoryAnalyticsStore()..decided = false;
      final a = await loadedAnalytics(older);
      expect(a.state.consent, isFalse);
      expect(a.asksConsent, isFalse);
      expect(native.calls, isEmpty);
      await a.close();
    });

    test('the server gets the version with every answer', () async {
      final versions = <String?>[];
      analytics
        ..recordConsent =
            ({
              required installId,
              required consent,
              required internal,
              required answered,
              required textVersion,
            }) async {
              versions.add(textVersion);
            }
        ..setUser(customer);
      await analytics.decide(granted: true);
      await analytics.decide(granted: false);
      expect(versions, [consentTextVersion, consentTextVersion]);
    });

    test('an outdated yes is not recorded on the server again', () async {
      final recorded = <bool>[];
      final a = await loadedAnalytics(storedYes('2026-10-30'));
      a
        ..recordConsent =
            ({
              required installId,
              required consent,
              required internal,
              required answered,
              required textVersion,
            }) async {
              recorded.add(consent);
            }
        ..setUser(customer);
      await a.flush();
      expect(recorded, isEmpty, reason: 'only a new answer is recorded');
      await a.close();
    });
  });

  group('what the SDK is set up to do', () {
    late Map<Object?, Object?> setup;

    setUp(() async {
      analytics.setUser(customer);
      await analytics.decide(granted: true);
      setup = native.setup;
    });

    test('only the EU host or a stand-in, a person only after identify', () {
      expect(setup['projectToken'], 'phc_unit_test');
      expect(setup['disableGeoIp'], isTrue);
      expect(setup['host'], 'https://posthog.invalid');
      expect(setup['personProfiles'], 'identifiedOnly');
    });

    test('nothing it would capture by itself', () {
      expect(setup['captureApplicationLifecycleEvents'], isFalse);
      expect(setup['sessionReplay'], isFalse);
      expect(setup['surveys'], isFalse);
      expect(setup['sendFeatureFlagEvents'], isFalse);
      expect(setup['capturePushNotificationSubscriptions'], isFalse);
      expect(setup['capturePushNotificationOpened'], isFalse);
      expect(setup['rageClickConfig'], containsPair('enabled', false));
    });

    test('native crashes on, its Dart error hooks off', () {
      expect(
        setup['errorTrackingConfig'],
        containsPair('exceptionSteps', containsPair('enabled', false)),
      );
      expect(setup['errorTrackingConfig'], {
        ...setup['errorTrackingConfig']! as Map,
        'captureNativeExceptions': true,
        'captureNativeCrashes': true,
        'captureFlutterErrors': false,
        'capturePlatformDispatcherErrors': false,
        'captureIsolateErrors': false,
      });
    });
  });

  test('the context goes to the SDK as super properties, for native '
      'crash reports', () async {
    Map<String, Object?> registered() => {
      for (final c in native.calls)
        if (c.method == 'register')
          (c.arguments as Map)['key'] as String: (c.arguments as Map)['value']
        else if (c.method == 'unregister')
          (c.arguments as Map)['key'] as String: null,
    };
    await analytics.decide(granted: true);
    await analytics.flush();
    expect(registered(), {
      'install_id': store.id,
      'household_id': null,
      'platform': 'web',
      'app_version': '0.1.0+7',
      'is_internal': false,
      'play_test': false,
      r'$geoip_disable': true,
    });
    analytics
      ..setUser(customer)
      ..setTesterGroups({'internal'});
    await analytics.flush();
    expect(registered(), containsPair('household_id', householdA));
    expect(registered(), containsPair('is_internal', true));
  });

  group('the install id exists only while the answer is yes', () {
    test('a fresh install stores none before the answer', () {
      expect(store.id, isNull);
      expect(store.firstOpen, isNull);
    });

    test('yes stores the SDK distinct id and every event carries it', () async {
      analytics.setUser(customer);
      await analytics.decide(granted: true);
      analytics.track('item_ticked');
      await analytics.flush();
      expect(store.id, matches(uuidPattern));
      expect(native.storedId, store.id);
      expect((native.setup['bootstrap']! as Map)['distinctId'], store.id);
      expect(
        [for (final e in native.events) propsOf(e)['install_id']],
        [store.id, store.id],
      );
    });

    test('no stores none', () async {
      analytics.setUser(customer);
      await analytics.decide(granted: false);
      expect(store.id, isNull);
    });

    test('turning it off deletes it; a later yes makes a new one, '
        'also where the SDK kept the old one', () async {
      analytics.setUser(customer);
      await analytics.decide(granted: true);
      final first = store.id;

      await analytics.decide(granted: false);
      expect(store.id, isNull);
      expect(store.firstOpen, isNull);
      expect(native.storedId, first, reason: 'the native SDK keeps its own');

      await analytics.decide(granted: true);
      await analytics.flush();
      expect(native.methods, contains('reset'));
      expect(store.id, allOf(isNotNull, isNot(first)));
      expect(native.storedId, store.id);
      expect(native.names, ['first_open', 'first_open']);
      expect(propsOf(native.events.last)['install_id'], store.id);
    });

    test('a stored yes starts the SDK with its id at the next start', () async {
      const kept = '0b9f8e3c-1d2a-4c5b-8e7f-123456789abc';
      final older = MemoryAnalyticsStore()
        ..id = kept
        ..decided = true
        ..textVersion = consentTextVersion
        ..firstOpen = kept;
      final a = await loadedAnalytics(older);
      a
        ..setUser(customer)
        ..track('item_ticked');
      await a.flush();
      expect((native.setup['bootstrap']! as Map)['distinctId'], kept);
      expect(native.methods, isNot(contains('reset')));
      expect(older.id, kept);
      expect(native.names, ['item_ticked'], reason: 'no second first_open');
      expect(propsOf(native.events.single)['install_id'], kept);
      await a.close();
    });

    for (final decided in [null, false]) {
      test('an id an older build stored without a yes ($decided) '
          'is deleted at start', () async {
        final older = MemoryAnalyticsStore()
          ..id = '0b9f8e3c-1d2a-4c5b-8e7f-123456789abc'
          ..decided = decided
          ..firstOpen = '0b9f8e3c-1d2a-4c5b-8e7f-123456789abc';
        final a = await loadedAnalytics(older);
        expect(older.id, isNull);
        expect(older.firstOpen, isNull);
        expect(a.state.consent, decided);
        expect(native.calls, isEmpty);
        await a.close();
      });
    }

    test('a build without a key stores none', () async {
      final fresh = MemoryAnalyticsStore();
      final off = Analytics.off(fresh);
      await off.load();
      expect(fresh.id, isNull);
      await off.close();
    });
  });

  group('heard_about_answered', () {
    void answer() => analytics.trackReferral('x');

    const account = AnalyticsUser(
      userId: '11111111-1111-4111-8111-111111111111',
    );

    for (final source in ['x', 'skipped']) {
      void send(Analytics a) => a.trackReferral(source);

      test('$source rechecks anonymity at web delivery', () async {
        final client = _WebFilterClient(server);
        final a = Analytics(client, store, releaseConfig);
        addTearDown(a.close);
        await a.load();
        await a.decide(granted: true);
        a.installSignals = const InstallSignals(testFlight: true);
        send(a);
        await a.flush();
        expect(native.names, ['heard_about_answered']);
        final id = store.id!;
        expect(client.canDeliver(id), isTrue);
        expect(client.canDeliver('different-install'), isFalse);

        // Another tab identifies after Dart admission, before JS before_send.
        store.anonymousId = null;
        expect(a.hasReferralConsent, isTrue);
        expect(client.canDeliver(id), isFalse);

        a.setUser(account);
        await a.flush();
        expect(client.canDeliver(id), isTrue);
      });

      test('$source needs a new yes after a pre-layered restart', () async {
        store
          ..decided = true
          ..textVersion = '2026-12-12'
          ..id = account.userId
          ..anonymousId = account.userId;
        final a = await loadedAnalytics(store);
        addTearDown(a.close);
        a.installSignals = const InstallSignals(testFlight: true);
        expect(a.hasReferralConsent, isFalse);
        send(a);
        a.setUser(account);
        send(a);
        await a.decide(granted: true);
        expect(store.textVersion, consentTextVersion);
        a.installSignals = const InstallSignals(testFlight: true);
        send(a);
        await a.flush();
        expect(
          native.names.where((e) => e == 'heard_about_answered'),
          hasLength(1),
        );
      });

      test('$source is dropped on withdrawal before SDK filtering', () async {
        await analytics.decide(granted: true);
        analytics.installSignals = const InstallSignals(testFlight: true);
        send(analytics);
        await analytics.decide(granted: false);
        send(analytics);
        await analytics.flush();
        await pumpEventQueue();
        expect(native.events, isEmpty);
      });

      test(
        '$source rechecks shared consent beforeSend even signed in',
        () async {
          await analytics.decide(granted: true);
          analytics
            ..installSignals = const InstallSignals(testFlight: true)
            ..setUser(account);
          await analytics.flush();
          send(analytics);
          store.decided = false;
          expect(analytics.hasReferralConsent, isFalse);
          send(analytics);
          await analytics.flush();
          await pumpEventQueue();
          expect(native.names, isNot(contains('heard_about_answered')));
        },
      );
    }

    test('another tab identifies while the question is open', () async {
      final shared = _SharedStore();
      addTearDown(shared.close);
      final first = await loadedAnalytics(shared);
      addTearDown(first.close);
      await first.decide(granted: true);
      first.installSignals = const InstallSignals(testFlight: true);
      expect(first.anonymousInstall, isTrue);
      final other = await loadedAnalytics(shared);
      addTearDown(other.close);
      other.setUser(account);
      await other.flush();
      expect(native.methods, contains('identify'));
      other.setUser(null);
      await other.flush();

      // The tap can beat the browser's storage notification.
      expect(first.anonymousInstall, isFalse);
      first.trackReferral('x');
      await first.flush();
      expect(native.names, isNot(contains('heard_about_answered')));
      final rebuild = first.stream.first;
      shared.changes.add(null);
      await rebuild;
    });

    test('sign-out blocks new answers and one awaiting beforeSend', () async {
      await analytics.decide(granted: true);
      analytics
        ..installSignals = const InstallSignals(testFlight: true)
        ..setUser(account);
      await analytics.flush();
      answer();
      analytics.setUser(null);
      answer();
      await analytics.flush();
      await pumpEventQueue();
      expect(native.names, isNot(contains('heard_about_answered')));
      analytics.setUser(account);
      await analytics.flush();
      answer();
      await analytics.flush();
      expect(
        native.names.where((e) => e == 'heard_about_answered'),
        hasLength(1),
      );
    });

    test(
      'only an anonymous SDK identity survives signed-out restarts',
      () async {
        await analytics.decide(granted: true);
        for (final fresh in [true, false, false]) {
          if (!fresh) {
            native.storedId = account.userId;
          }
          final again = await loadedAnalytics(store);
          again.installSignals = const InstallSignals(testFlight: true);
          expect(again.anonymousInstall, fresh);
          again.trackReferral('x');
          await again.flush();
          await again.close();
        }
        expect(native.names, ['heard_about_answered']);
      },
    );

    test('an internal install needs current consent', () async {
      analytics.installSignals = const InstallSignals(testFlight: true);
      answer();
      await analytics.decide(granted: false);
      analytics.installSignals = const InstallSignals(testFlight: true);
      answer();
      await analytics.flush();
      expect(native.events, isEmpty);
    });

    test('external installs cannot answer before or after sign-in', () async {
      await analytics.decide(granted: true);
      answer();
      await analytics.flush();
      expect(native.events, isEmpty);
      analytics.setUser(customer);
      answer();
      await analytics.flush();
      expect(native.names, ['first_open']);
    });

    test(
      'only the referral answer can leave a signed-out internal install',
      () async {
        await analytics.decide(granted: true);
        analytics.installSignals = const InstallSignals(testFlight: true);
        answer();
        analytics
          ..track('item_ticked')
          ..track('onboarding_completed');
        await analytics.flush();
        expect(native.names, ['heard_about_answered']);
      },
    );
  });

  group('signed out', () {
    test('ordinary events and errors still require a user', () async {
      await analytics.decide(granted: true);
      analytics
        ..track('item_ticked')
        ..captureException(StateError('login screen'), StackTrace.current);
      await analytics.flush();
      expect(native.events, isEmpty);
    });

    test('nothing after signing out', () async {
      analytics.setUser(customer);
      await analytics.decide(granted: true);
      analytics
        ..setUser(null)
        ..track('item_ticked');
      await analytics.flush();
      expect(native.names, ['first_open']);
    });
  });

  group('payload', () {
    late Map<String, Object?> properties;

    setUp(() async {
      analytics.setUser(customer);
      await analytics.decide(granted: true);
      analytics.track('item_ticked', {
        'actor_role': 'owner',
        'household_size': 2,
      });
      await analytics.flush();
      properties = propsOf(native.events.last);
    });

    test('keeps only the app context and event fields', () {
      final sent = native.calls.lastWhere((c) => c.method == 'sendBuiltEvent');
      expect(
        (sent.arguments as Map)['options'],
        containsPair('process_person_profile', false),
      );
      expect(properties.keys.toSet(), {
        'actor_role',
        'household_size',
        'install_id',
        'household_id',
        'platform',
        'app_version',
        'is_internal',
        'play_test',
        r'$geoip_disable',
        r'$process_person_profile',
      });
      expect(properties['play_test'], isFalse);
      expect(properties[r'$geoip_disable'], isTrue);
      expect(properties[r'$process_person_profile'], isFalse);
      expect(properties['install_id'], store.id);
      expect(properties['household_id'], householdA);
      expect(properties['is_internal'], isFalse);
      expect(properties['platform'], 'web');
      expect(properties['app_version'], '0.1.0+7');
    });

    test('no household yet sends no household_id', () async {
      analytics
        ..setUser(const AnalyticsUser(email: 'neu@gmail.com'))
        ..track('household_created');
      await analytics.flush();
      expect(propsOf(native.events.last), isNot(contains('household_id')));
    });

    test('the household group goes only with its flag', () async {
      expect(properties, isNot(contains(r'$groups')));
      final grouped = await loadedAnalytics(
        store,
        config: const AnalyticsConfig(
          releaseBuild: true,
          platform: 'ios',
          appVersion: '1.0.0+2',
          householdGroups: true,
        ),
      );
      grouped
        ..setUser(customer)
        ..track('store_reordered');
      await grouped.flush();
      expect(propsOf(native.events.last)[r'$groups'], {
        'household': householdA,
      });
      await grouped.close();
    });
  });

  group('the allow-list', () {
    setUp(() async {
      analytics.setUser(customer);
      await analytics.decide(granted: true);
    });

    test('an unknown event is dropped', () async {
      analytics.track('item_name_typed', {'source': 'typed'});
      await analytics.flush();
      expect(native.names, ['first_open']);
    });

    test('an item name in a property is dropped', () async {
      analytics
        ..track('item_added', {'source': 'Hafermilch'})
        ..track('item_ticked', {'name': 'Hafermilch'});
      await analytics.flush();
      expect(native.names, ['first_open']);
    });

    test('the SDK drops what passes Posthog() by Analytics', () async {
      await Posthog().capture(
        eventName: 'item_ticked',
        properties: {'name': 'Hafermilch'},
      );
      await Posthog().screen(screenName: '/join/ABCD-1234');
      await Posthog().captureException(error: StateError('Hafermilch'));
      await analytics.flush();
      expect(
        native.methods.where((m) => m == 'discardBuiltEvent'),
        hasLength(3),
      );
      expect(native.names, ['first_open']);
    });
  });

  group('is_internal', () {
    Future<bool> internalFor(
      AnalyticsUser user, {
      AnalyticsConfig config = releaseConfig,
      Set<String> groups = const {},
    }) async {
      final a = await loadedAnalytics(store, config: config);
      a
        ..setTesterGroups(groups)
        ..setUser(user);
      await a.decide(granted: true);
      a.track('store_reordered');
      await a.flush();
      await a.close();
      return propsOf(native.events.last)['is_internal']! as bool;
    }

    test('a customer in a release build is not internal', () async {
      expect(await internalFor(customer), isFalse);
    });

    test('a debug or profile build is internal', () async {
      expect(
        await internalFor(
          customer,
          config: const AnalyticsConfig(
            releaseBuild: false,
            householdGroups: false,
            platform: 'web',
            appVersion: '0.1.0',
          ),
        ),
        isTrue,
      );
    });

    test('a test account is internal', () {
      for (final email in [
        'peter@fg.test',
        'lea@fg-test.invalid',
        'e2e-1234@example.test',
      ]) {
        analytics.setUser(AnalyticsUser(email: email, householdId: householdA));
        expect(analytics.internalNow, isTrue);
      }
      analytics.setUser(
        const AnalyticsUser(
          email: 'johnsmith.12345@gmail.com',
          providers: {'google'},
        ),
      );
      expect(analytics.internalNow, isFalse);
      expect(analytics.playTestNow, isTrue);
    });

    test('a listed household is internal', () async {
      expect(
        await internalFor(
          customer,
          config: const AnalyticsConfig(
            releaseBuild: true,
            householdGroups: false,
            platform: 'web',
            appVersion: '0.1.0',
            internalHouseholds: {householdA},
          ),
        ),
        isTrue,
      );
    });

    test('a user in the tester group internal is internal', () async {
      expect(await internalFor(customer, groups: {'internal'}), isTrue);
      expect(await internalFor(customer, groups: {'beta-de'}), isFalse);
    });

    test('the mark an older build kept is deleted at start and counts for '
        'nothing', () async {
      store.internalMark = true;
      expect(await internalFor(customer), isFalse);
      expect(store.internalMark, isFalse);
    });
  });

  group('a test account sends nothing in a release build (job 466)', () {
    const robot = AnalyticsUser(
      email: 'johnsmith.12345@gmail.com',
      householdId: householdA,
      providers: {'google'},
    );
    const fixture = AnalyticsUser(
      email: 'lea@fg-test.invalid',
      householdId: householdA,
      providers: {'email'},
    );

    /// Everything that went to the SDK or to PostHog's flags.
    String sent() =>
        '${native.calls.map((c) => c.arguments)} ${sharedRequests()}';

    for (final (kind, user) in [('fixture', fixture)]) {
      test(
        '$kind signs in after a yes: the SDK stops, the answer stays',
        () async {
          await analytics.decide(granted: true);
          await analytics.flush();
          final id = store.id;
          expect(native.methods, contains('setup'));
          final asked = server.requests.length;

          analytics
            ..setUser(user)
            ..track('item_ticked')
            ..captureException(StateError('boom'), StackTrace.current);
          await analytics.flush();
          await pumpEventQueue();

          expect(native.events, isEmpty, reason: 'not even first_open');
          expect(native.methods.last, 'close');
          expect(analytics.state.consent, isTrue);
          expect(store.decided, isTrue);
          expect(store.id, allOf(isNotNull, id));
          expect(server.requests.length, greaterThan(asked));
          expect(sent(), isNot(contains(user.email!.split('@').first)));
        },
      );

      test('$kind answers yes when signed in: no SDK at all', () async {
        analytics.setUser(user);
        await analytics.decide(granted: true);
        analytics.track('item_ticked');
        await analytics.flush();
        await pumpEventQueue();

        expect(native.calls, isEmpty);
        expect(store.decided, isTrue);
        expect(sent(), isNot(contains(user.email!.split('@').first)));
      });
    }

    test('a stored yes and a restored test account: no SDK at the start, '
        'not even a flag request with an id', () async {
      const kept = '0b9f8e3c-1d2a-4c5b-8e7f-123456789abc';
      final older = MemoryAnalyticsStore()
        ..id = kept
        ..decided = true
        ..textVersion = consentTextVersion
        ..firstOpen = kept;
      final shared = FlagsServer();
      final a = await loadedAnalytics(older, server: shared, user: fixture);
      a
        ..setUser(fixture)
        ..track('item_ticked');
      await a.flush();
      await pumpEventQueue();
      expect(native.calls, isEmpty);
      expect(shared.requests, isNotEmpty, reason: 'the shared flags');
      expect(a.state.consent, isTrue);
      expect(older.id, kept);

      // Signed out: still nothing, as on the login screen.
      a.setUser(null);
      await a.flush();
      await pumpEventQueue();
      expect(native.calls, isEmpty);

      // The next user who is not a test account starts it with the id.
      a.setUser(customer);
      await a.flush();
      expect((native.setup['bootstrap']! as Map)['distinctId'], kept);
      await a.close();
    });

    test('a test account signs out: the SDK stays off, at this start and '
        'the next one, until a real user signs in', () async {
      analytics.setUser(fixture);
      await analytics.decide(granted: true);
      analytics.setUser(null);
      await analytics.flush();
      await pumpEventQueue();
      expect(native.calls, isEmpty);
      expect(store.id, isNull);

      final next = await loadedAnalytics(store);
      await pumpEventQueue();
      expect(native.calls, isEmpty, reason: 'a cold start signed out');
      expect(store.id, isNull);

      next
        ..setUser(customer)
        ..track('item_ticked');
      await next.flush();
      await pumpEventQueue();
      expect(native.names, ['first_open', 'item_ticked']);
      expect(store.id, isNotNull);
      await next.close();
    });

    test('a yes signed out after a test account starts the SDK', () async {
      analytics
        ..setUser(fixture)
        ..setUser(null);
      await analytics.decide(granted: true);
      await analytics.flush();
      expect(native.methods, contains('setup'));
    });

    test("a test account's answer is not recorded on the server", () async {
      final recorded = <bool>[];
      analytics.recordConsent = ({
        required installId,
        required consent,
        required internal,
        required answered,
        required textVersion,
      }) async => recorded.add(consent);
      await analytics.decide(granted: true);
      analytics.setUser(fixture);
      await analytics.decide(granted: false);
      await analytics.decide(granted: true);
      expect(recorded, isEmpty);
    });

    group('still sends, marked internal, in a release build', () {
      for (final (index, (groups, config, tester)) in [
        ({'internal'}, releaseConfig, null),
        (
          <String>{},
          const AnalyticsConfig(
            releaseBuild: true,
            householdGroups: false,
            platform: 'web',
            appVersion: '0.1.0',
            internalHouseholds: {householdA},
          ),
          null,
        ),
        (<String>{}, releaseConfig, householdA),
      ].indexed) {
        test('case $index', () async {
          final a = await loadedAnalytics(store, config: config);
          a
            ..testerHousehold = tester
            ..setTesterGroups(groups)
            ..setUser(customer);
          await a.decide(granted: true);
          a.track('item_ticked');
          await a.flush();
          await a.close();
          expect(native.names, ['first_open', 'item_ticked']);
          expect(propsOf(native.events.last)['is_internal'], isTrue);
        });
      }
    });

    test(
      'a restored customer starts the SDK at the start, as before',
      () async {
        final older = MemoryAnalyticsStore()
          ..decided = true
          ..textVersion = consentTextVersion;
        final a = await loadedAnalytics(older, user: customer);
        expect(native.methods, contains('setup'));
        await a.close();
      },
    );

    test('the next user who is no test account starts it again', () async {
      await analytics.decide(granted: true);
      analytics.setUser(fixture);
      await analytics.flush();
      expect(native.methods.last, 'close');
      analytics.setUser(null);
      await analytics.flush();
      analytics
        ..setUser(customer)
        ..track('item_ticked');
      await analytics.flush();
      await pumpEventQueue();

      expect(native.names, ['first_open', 'item_ticked']);
      expect(propsOf(native.events.last)['install_id'], store.id);
      expect(propsOf(native.events.last)['is_internal'], isFalse);
    });

    test('the same address signed in with e-mail still sends', () async {
      analytics.setUser(
        const AnalyticsUser(
          email: 'johnsmith.12345@gmail.com',
          householdId: householdA,
          providers: {'email'},
        ),
      );
      await analytics.decide(granted: true);
      analytics.track('item_ticked');
      await analytics.flush();

      expect(native.names, ['first_open', 'item_ticked']);
      expect(propsOf(native.events.last)['is_internal'], isFalse);
      expect(propsOf(native.events.last)['play_test'], isTrue);
    });

    test('a debug or profile build still sends, marked internal', () async {
      final debug = await loadedAnalytics(
        store,
        config: const AnalyticsConfig(
          releaseBuild: false,
          householdGroups: false,
          platform: 'web',
          appVersion: '0.1.0',
        ),
      );
      debug.setUser(robot);
      await debug.decide(granted: true);
      debug.track('item_ticked');
      await debug.flush();
      await debug.close();

      expect(native.names, ['first_open', 'item_ticked']);
      expect(propsOf(native.events.last)['is_internal'], isTrue);
      expect(propsOf(native.events.last)['play_test'], isTrue);
      expect(sent(), isNot(contains('johnsmith')));
    });
  });

  group('Play review and Test Lab are marked before the first event', () {
    const account = '00000000-0000-4000-8000-000000000001';

    test(
      'a Play review address sends, with play_test and not is_internal',
      () async {
        analytics.setUser(
          const AnalyticsUser(
            userId: account,
            email: 'johnsmith.12345@gmail.com',
            householdId: householdA,
            providers: {'google'},
          ),
        );
        await analytics.decide(granted: true);
        analytics.track('item_ticked');
        await analytics.flush();

        expect(native.names, ['first_open', 'item_ticked']);
        for (final event in native.events) {
          expect(propsOf(event)['play_test'], isTrue);
          expect(propsOf(event)['is_internal'], isFalse);
        }
        expect(native.methods, contains('identify'));
        final text = '${native.calls.map((c) => c.arguments)}';
        expect(text, isNot(contains('johnsmith')));
        expect(text, isNot(contains('@')));
      },
    );

    test('Test Lab is internal and play_test on the first event', () async {
      final lab = await loadedAnalytics(
        store,
        config: const AnalyticsConfig(
          releaseBuild: true,
          householdGroups: false,
          platform: 'android',
          appVersion: '0.1.0',
        ),
      );
      lab
        ..readSignals = (({emulatorOf, flagsOf}) async =>
            const InstallSignals(testLab: true))
        ..setUser(customer);
      await lab.decide(granted: true);
      await lab.flush();
      await lab.close();
      expect(propsOf(native.events.first)['is_internal'], isTrue);
      expect(propsOf(native.events.first)['play_test'], isTrue);
      expect(native.names.first, 'first_open');
    });

    test('an emulator is internal before tester groups are read', () async {
      final device = await loadedAnalytics(
        store,
        config: const AnalyticsConfig(
          releaseBuild: true,
          householdGroups: false,
          platform: 'android',
          appVersion: '0.1.0',
        ),
      );
      device
        ..readSignals = (({emulatorOf, flagsOf}) async =>
            const InstallSignals(emulator: true))
        ..holdFirstOpenForGroups()
        ..setUser(customer);
      await device.decide(granted: true);
      await device.flush();
      expect(native.names, contains('first_open'));
      expect(propsOf(native.events.first)['is_internal'], isTrue);
      await device.close();
    });

    test('a release phone waits, then first_open is internal', () async {
      final phone = await loadedAnalytics(store);
      phone
        ..holdFirstOpenForGroups()
        ..setUser(customer);
      await phone.decide(granted: true);
      phone.track('item_ticked');
      await phone.flush();
      expect(native.names, isEmpty);
      phone
        ..setTesterGroups({'internal'})
        ..groupsReady();
      await phone.flush();
      expect(native.names, ['first_open', 'item_ticked']);
      for (final event in native.events) {
        expect(propsOf(event)['is_internal'], isTrue);
      }
      await phone.close();
    });

    test('app_opened collapses two calls a few seconds apart', () async {
      analytics.setUser(customer);
      await analytics.decide(granted: true);
      await analytics.flush();
      final before = native.names.where((n) => n == 'app_opened').length;
      final at = DateTime.utc(2026, 12, 12, 12);
      analytics
        ..appOpened(at: at)
        ..appOpened(at: at.add(const Duration(seconds: 4)))
        ..appOpened(at: at.add(const Duration(seconds: 5)));
      await analytics.flush();
      expect(native.names.where((n) => n == 'app_opened').length, before + 2);
    });

    test('setUser does not send another app_opened', () async {
      addTearDown(debugStopAppOpens);
      var now = DateTime.utc(2026, 12, 12, 8);
      analytics
        ..clock = (() => now)
        ..setUser(customer);
      await analytics.decide(granted: true);
      listenForAppOpens(analytics);
      await analytics.flush();
      expect(native.names.where((n) => n == 'app_opened'), ['app_opened']);
      now = now.add(const Duration(seconds: 6));
      analytics.setUser(
        const AnalyticsUser(
          email: 'kunde@gmail.com',
          householdId: '33333333-3333-4333-8333-333333333333',
        ),
      );
      await analytics.flush();
      expect(native.names.where((n) => n == 'app_opened'), ['app_opened']);
      now = now.add(const Duration(seconds: 6));
      analytics.appOpened();
      await analytics.flush();
      expect(native.names.where((n) => n == 'app_opened'), [
        'app_opened',
        'app_opened',
      ]);
    });

    test('a later sign-in waits for its tester groups', () async {
      const ada = AnalyticsUser(
        userId: '11111111-1111-4111-8111-111111111111',
        email: 'ada@gmail.com',
        householdId: householdA,
      );
      const bob = AnalyticsUser(
        userId: '22222222-2222-4222-8222-222222222222',
        email: 'bob@gmail.com',
        householdId: householdA,
      );
      final phone = await loadedAnalytics(store);
      phone
        ..holdFirstOpenForGroups()
        ..setUser(ada);
      await phone.decide(granted: true);
      await phone.flush();
      expect(native.names, isEmpty);
      phone.groupsReady();
      await phone.flush();
      expect(native.names, ['first_open']);
      phone
        ..setUser(bob)
        ..track('item_ticked');
      await phone.flush();
      expect(native.names, ['first_open']);
      phone
        ..setTesterGroups({'internal'})
        ..groupsReady();
      await phone.flush();
      expect(native.names, ['first_open', 'item_ticked']);
      expect(propsOf(native.events.last)['is_internal'], isTrue);
      await phone.close();
    });
  });

  test('checkContext refuses an unknown or malformed property', () {
    const id = '0b9f8e3c-1d2a-4c5b-8e7f-123456789abc';
    expect(
      () => checkContext({'install_id': id, r'$ip': '1.2.3.4'}),
      throwsA(isA<RefusedEvent>()),
    );
    expect(
      () => checkContext({'install_id': id, 'household_id': 'Familie Trost'}),
      throwsA(isA<RefusedEvent>()),
    );
    expect(
      () => checkContext({'install_id': id, 'app_version': 'Milch'}),
      throwsA(isA<RefusedEvent>()),
    );
    expect(
      () => checkContext({'install_id': id, r'$geoip_disable': false}),
      throwsA(isA<RefusedEvent>()),
    );
    expect(
      () => checkContext({'platform': 'web'}),
      throwsA(isA<RefusedEvent>()),
    );
  });

  // Job 31: the server keeps each install's answer, so an add over Alexa is
  // counted only after a yes in the app.
  group('the answer reaches the server', () {
    late List<String> recorded;

    Future<void> record({
      required String? installId,
      required bool consent,
      required bool internal,
      required bool answered,
      required String? textVersion,
    }) async {
      recorded.add('$installId $consent $internal $answered');
    }

    setUp(() {
      recorded = [];
      analytics.recordConsent = record;
    });

    test('a yes is recorded under the install id, as an answer', () async {
      analytics.setUser(customer);
      expect(recorded, isEmpty, reason: 'not before the answer');
      await analytics.decide(granted: true);
      expect(recorded, ['${store.id} true false true']);
      // Token refreshes and reloads: nothing new.
      analytics
        ..setUser(customer)
        ..setUser(customer);
      expect(recorded, hasLength(1));
    });

    test(
      'a no is recorded under the id the install had, then without one',
      () async {
        analytics.setUser(customer);
        await analytics.decide(granted: true);
        final id = store.id;
        await analytics.decide(granted: false);
        expect(recorded.last, '$id false false true');
        expect(store.id, isNull, reason: 'job 33b: a no deletes the id');
        // The next start of this install: a no without an id, not an answer.
        final again = await loadedAnalytics(store);
        again
          ..recordConsent = record
          ..setUser(customer);
        expect(recorded.last, 'null false false false');
        await again.close();
      },
    );

    test('a first no on a fresh install has no id', () async {
      analytics.setUser(customer);
      await analytics.decide(granted: false);
      expect(recorded, ['null false false true']);
    });

    test(
      'an answer given signed out is recorded at the next sign-in',
      () async {
        await analytics.decide(granted: true);
        expect(recorded, isEmpty);
        analytics.setUser(customer);
        expect(recorded, ['${store.id} true false false']);
        // Another account on the same install: recorded for it too.
        analytics
          ..setUser(null)
          ..setUser(
            const AnalyticsUser(
              email: 'lea@gmail.com',
              householdId: householdA,
            ),
          );
        expect(recorded, hasLength(2));
      },
    );

    test('joining the tester group internal records that', () async {
      analytics.setUser(customer);
      await analytics.decide(granted: true);
      analytics.setTesterGroups({'internal'});
      expect(recorded.last, '${store.id} true true false');
    });

    test('a failed write is tried again on the next change', () async {
      var fail = true;
      analytics
        ..recordConsent =
            ({
              required installId,
              required consent,
              required internal,
              required answered,
              required textVersion,
            }) async {
              if (fail) {
                throw Exception('offline');
              }
              recorded.add('$installId $consent');
            }
        ..setUser(customer);
      await analytics.decide(granted: true);
      await pumpEventQueue();
      fail = false;
      analytics.setUser(customer);
      expect(recorded, ['${store.id} true']);
    });

    test('a build without a key records nothing', () async {
      final off = Analytics(null, store, releaseConfig);
      await off.load();
      off
        ..recordConsent = record
        ..setUser(customer);
      await off.decide(granted: true);
      expect(recorded, isEmpty);
      await off.close();
    });
  });
}

class _SharedStore() extends MemoryAnalyticsStore {
  final changes = StreamController<void>.broadcast();

  Future<void> close() => changes.close();

  @override
  Stream<void> get referralChanges => changes.stream;
}

/// Capture the web filter callback while using the usual fake native SDK.
class _WebFilterClient(FlagsServer server) extends PostHogClient {
  this
    : super(
        host: 'https://posthog.invalid',
        projectKey: 'phc_unit_test',
        http: server.client,
      );

  late final bool Function(String) canDeliver;

  @override
  Future<String> start({
    required String? installId,
    required bool Function(String) referralConsent,
    required Admit admit,
    required void Function() onFlags,
  }) {
    canDeliver = referralConsent;
    return super.start(
      installId: installId,
      referralConsent: referralConsent,
      admit: admit,
      onFlags: onFlags,
    );
  }
}
