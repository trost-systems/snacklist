import 'dart:async';
import 'dart:convert';

import 'package:family_groceries/analytics/events.dart';
import 'package:family_groceries/analytics/posthog_platform.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:http/http.dart' show Client;
import 'package:posthog_flutter/posthog_flutter.dart';

/// The one distinct id every install without an analytics yes shares for
/// its flag requests ([PostHogClient.sharedFlags], Legal §18 FL1'). Never
/// an id of this install: nothing about it is stored or sent.
const sharedFlagsId = 'no-consent';

/// Whether the shared flag request also carries `is_internal` and
/// `tester_groups` for an internal user or one in a tester group, so
/// testers get their flags without an analytics yes. Legal rejected it
/// (N-313): it stays false (docs/ANALYTICS.md, "Tester groups without
/// consent", job 337).
const sharedFlagsCarryTesterGroups = false;

/// What may go to PostHog for [event] with [properties], or null to drop
/// it. Native SDKs add their own properties before this gate runs.
/// The web SDK adds them afterwards.
typedef Admit = Map<String, Object>? Function(
  String event,
  Map<String, Object> properties,
);

/// PostHog for one project, the only file that talks to it
/// (docs/ANALYTICS.md, "How it is built"). After a yes: the posthog_flutter
/// SDK (posthog-js under it on the web), set up only then. Without one:
/// [sharedFlags], one plain request, since the SDK keeps device ids on the
/// device and sends them with its flag requests.
class PostHogClient({
  required final String host,
  required final String projectKey,

  /// For [sharedFlags]; tests hand in a fake server.
  Client? http,
}) {
  final Client _http = http ?? Client();
  PostHogFeatureFlagsSubscription? _flagSubscription;

  /// OB-R2 uses a separate identity. Never initialize or enqueue on the SDK.
  Future<void> sendOnboarding(
    String event,
    Map<String, Object> properties,
  ) async {
    if (host != 'https://eu.i.posthog.com') {
      return;
    }
    final fields = {...properties}..remove('distinct_id');
    if (event == 'onboarding_answers') {
      checkEvent(event, fields);
    } else if (event != r'$identify' ||
        fields.length != 1 ||
        fields[r'$anon_distinct_id'] is! String) {
      return;
    }
    final response = await _http
        .post(
          Uri.parse('$host/i/v0/e/'),
          headers: {'Content-Type': 'application/json'},
          body: jsonEncode({
            'api_key': projectKey,
            'event': event,
            'properties': {
              ...properties,
              r'$geoip_disable': true,
              'is_internal': true,
            },
          }),
        )
        .timeout(const Duration(seconds: 5));
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw StateError('PostHog refused onboarding event');
    }
  }

  /// Sets the SDK up, seeding [installId] as its distinct id when it has
  /// none stored, and returns the distinct id it uses. Every Dart-side event
  /// passes [admit] first; [onFlags] runs when flags arrive.
  Future<String> start({
    required String? installId,
    required bool Function(String) referralConsent,
    required Admit admit,
    required void Function() onFlags,
  }) async {
    await loadPostHogJs(
      host: host,
      projectKey: projectKey,
      installId: installId,
      referralConsent: referralConsent,
    );
    final config = PostHogConfig(projectKey)
      ..host = host
      // A person exists only after identify, and only for the two yes/no
      // flags. Ordinary events still set $process_person_profile false.
      ..personProfiles = PostHogPersonProfiles.identifiedOnly
      ..disableGeoIp = true
      ..captureApplicationLifecycleEvents = false
      ..sendFeatureFlagEvent = false
      ..sessionReplay = false
      ..surveys = false
      ..capturePushNotificationSubscriptions = false
      ..capturePushNotificationOpened = false
      ..beforeSend = [(event) => _admitted(event, admit)]
      ..bootstrap = installId == null
          ? null
          : PostHogBootstrapConfig(distinctId: installId);
    config.rageClickConfig.enabled = false;
    // Dart errors come through Analytics.captureException, which scrubs them
    // with the error at hand; the SDK's own Dart hooks would hand beforeSend
    // only strings. Native crashes never reach Dart (docs/ANALYTICS.md).
    config.errorTrackingConfig
      ..exceptionSteps.enabled = false
      ..captureNativeExceptions = true
      ..captureNativeCrashes = true;
    // Subscribe before setup for the first load. The notification lists
    // only enabled flags, so read the full snapshot as on later refreshes.
    cancelFlagUpdates();
    _flagSubscription = Posthog().onFeatureFlags((_) => onFlags());
    try {
      await Posthog().setup(config);
      return await Posthog().getDistinctId();
    } on Object {
      cancelFlagUpdates();
      rethrow;
    }
  }

  /// The SDK keeps listeners across reset and close.
  void cancelFlagUpdates() {
    _flagSubscription?.unsubscribe();
    _flagSubscription = null;
  }

  static PostHogEvent? _admitted(PostHogEvent event, Admit admit) {
    final incoming = <String, Object>{...?event.properties};
    if (event.event == r'$identify' && event.userProperties != null) {
      incoming[r'$set'] = event.userProperties!;
    }
    final properties = admit(event.event, incoming);
    if (properties == null) {
      return null;
    }
    final set = properties[r'$set'];
    return event
      ..properties = properties
      ..userProperties = switch (set) {
        final Map<Object?, Object?> flags when event.event == r'$identify' =>
          Map<String, Object>.from(flags),
        _ => null,
      }
      ..userPropertiesSetOnce = null;
  }

  /// The account id becomes the distinct id. [properties] are the only
  /// person properties: `is_internal` and `play_test`.
  Future<void> identify(String userId, Map<String, Object> properties) =>
      Posthog().identify(userId: userId, userProperties: properties);

  /// Drops the stored distinct id for a new one and returns it.
  Future<String> newDistinctId() async {
    await Posthog().reset();
    return await Posthog().getDistinctId();
  }

  /// Super properties, added by the SDK to every event it sends, the ones
  /// it builds natively (crash reports) included; null removes one.
  Future<void> register(Map<String, Object?> properties) => Future.wait([
    for (final MapEntry(:key, :value) in properties.entries)
      if (value == null)
        Posthog().unregister(key)
      else
        Posthog().register(key, value),
  ]);

  Future<void> capture(String event, Map<String, Object> properties) =>
      Posthog().capture(eventName: event, properties: properties);

  Future<void> captureException(
    Object error,
    StackTrace? stack,
    Map<String, Object> properties,
  ) => Posthog().captureException(
    error: error,
    stackTrace: stack,
    properties: properties,
  );

  /// The flags PostHog evaluated for this install, by key.
  Future<Map<String, bool>> flags() async {
    final results = await Posthog().getAllFeatureFlags();
    return {
      for (final flag in results ?? const <PostHogFeatureFlagResult>[])
        flag.key: flag.enabled,
    };
  }

  /// Person properties for flag targeting only: they go with each flag
  /// request and make no person profile. Waits for the flags they select.
  Future<void> flagProperties(Map<String, Object> properties) =>
      Posthog().setPersonPropertiesForFlags(properties);

  Future<void> flush() => Posthog().flush();

  /// Stops the SDK and deletes what it keeps on the device, ids and queued
  /// events included; [start] sets it up again.
  Future<void> stop() async {
    cancelFlagUpdates();
    // posthog_flutter's web handler drops `reloadFeatureFlags: false`, and
    // posthog-js would ask for flags with the install id after the no; its
    // `close` leaves posthog-js running. It keeps state in memory only.
    // The next start sends `is_internal` again.
    if (!kIsWeb) {
      await Posthog().resetPersonPropertiesForFlags(reloadFeatureFlags: false);
    }
    await Posthog().close();
    await forget();
  }

  /// Deletes what a stopped SDK left on the device.
  Future<void> forget() => forgetPostHogState(projectKey);

  /// The flags PostHog evaluates for [sharedFlagsId], by key, or null
  /// without a usable answer. Sends the project key, that id, [platform],
  /// [appVersion] and [targeting] (empty unless
  /// [sharedFlagsCarryTesterGroups]) as flag properties (which make no
  /// person profile) and no GeoIP lookup; no cookies, no SDK. Never throws.
  Future<Map<String, bool>?> sharedFlags({
    required String platform,
    required String appVersion,
    Map<String, Object> targeting = const {},
  }) async {
    try {
      final response = await _http
          .post(
            Uri.parse(host).resolve('/flags/?v=2'),
            headers: const {'content-type': 'application/json'},
            body: jsonEncode({
              'token': projectKey,
              'distinct_id': sharedFlagsId,
              'person_properties': {
                'platform': platform,
                'app_version': appVersion,
                ...targeting,
              },
              'geoip_disable': true,
            }),
          )
          .timeout(const Duration(seconds: 10));
      if (response.statusCode != 200) {
        return null;
      }
      return _servedFlags(jsonDecode(response.body));
    } on Object {
      return null;
    }
  }

  /// The flags of a `/flags/?v=2` answer. Null for one computed with errors
  /// or over the quota: PostHog then serves flags off that may be on.
  static Map<String, bool>? _servedFlags(Object? answer) => switch (answer) {
    {'errorsWhileComputingFlags': true} => null,
    {'quotaLimited': final List<Object?> limited}
        when limited.contains('feature_flags') =>
      null,
    {'flags': final Map<String, Object?> flags} => {
      for (final MapEntry(:key, :value) in flags.entries)
        if (value case {'enabled': final bool enabled}) key: enabled,
    },
    _ => null,
  };
}
