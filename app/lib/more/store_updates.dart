import 'dart:convert';

import 'package:family_groceries/core/store_listings.dart';
import 'package:family_groceries/more/app_update.dart';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:url_launcher/url_launcher.dart';

typedef StoreOffer = ({StoreVersion update, bool mandatory});

/// Resuming the app after a system dialog is an automatic policy check.
/// Only the recovery button represents a deliberate retry.
enum StoreUpdateTrigger() {
  automatic,
  retry,
}

typedef StoreOfferReader = Future<StoreOffer?> Function(
  StoreUpdateTrigger trigger,
);

/// Build numbers increase across all three platforms. A newer release
/// starts its own grace period when it is public, never on upload or review.
/// A date-only ledger can be almost a day early, so use the next midnight.
StoreOffer? storeOffer({
  required int installed,
  required DateTime served,
  required Map<String, Object?> policy,
}) {
  if (installed <= 0 || policy['schema'] != 1 || policy['paused'] != false) {
    return null;
  }
  final versions = policy['versions'];
  if (versions is! List<Object?>) {
    return null;
  }
  var previous = 0;
  var lastDay = DateTime.utc(2020);
  String? latest;
  var mandatory = false;
  for (final entry in versions) {
    if (entry case {
      'build': final int build,
      'date': final String date,
      'version': final String version,
    }) {
      final day = DateTime.tryParse('${date}T00:00:00Z');
      if (day == null ||
          day.toIso8601String().split('T').first != date ||
          day.isBefore(lastDay) ||
          day.isAfter(served) ||
          build <= previous ||
          build > 2100000000 ||
          !RegExp(r'^\d+\.\d+\.\d+$').hasMatch(version)) {
        return null;
      }
      lastDay = day;
      previous = build;
      if (build > installed) {
        latest = version;
        final deadline = day.add(const Duration(days: 91));
        mandatory = mandatory || !served.isBefore(deadline);
      }
    } else {
      return null;
    }
  }
  return latest == null
      ? null
      : (update: StoreVersion(latest), mandatory: mandatory);
}

/// No analytics, account data or installed version is sent. Never persist a
/// blocking result. An outage, revocation or offline start must be recoverable.
Future<StoreOffer?> readStoreOffer(StoreUpdateTrigger _) async {
  final info = await PackageInfo.fromPlatform();
  final installed = int.tryParse(info.buildNumber);
  if (installed == null) {
    return null;
  }
  final client = http.Client();
  try {
    final request = http.Request(
      'GET',
      Uri.https('snacklist.app', '/data/mobile-releases.json'),
    )..followRedirects = false;
    final response = await client
        .send(request)
        .timeout(const Duration(seconds: 5));
    final date = response.headers['date'];
    if (response.statusCode != 200 || date == null) {
      return null;
    }
    final text = await response.stream.bytesToString().timeout(
      const Duration(seconds: 5),
    );
    return storeOffer(
      installed: installed,
      served: parseHttpDate(date),
      policy: jsonDecode(text) as Map<String, Object?>,
    );
  } finally {
    client.close();
  }
}

Future<bool> openUpdateListing() => launchUrl(
  Uri.parse(
    defaultTargetPlatform == TargetPlatform.iOS ? appStoreUrl : playStoreUrl,
  ),
  mode: LaunchMode.externalApplication,
);

final class StoreUpdates({
  required final Future<bool> Function() hasPending,
  final StoreOfferReader read = readStoreOffer,
  final Future<bool> Function() open = openUpdateListing,
}) implements AppUpdates {
  StoreOffer? _last;

  Future<bool> refresh([
    StoreUpdateTrigger trigger = StoreUpdateTrigger.automatic,
  ]) async {
    try {
      final result = await read(trigger);
      _last = result;
      return result != null && result.mandatory && !await hasPending();
    } on Object {
      _last = null;
      return false;
    }
  }

  @override
  Future<AppUpdate?> available() async => _last?.update;

  Future<bool> launch() async {
    try {
      return await open();
    } on Object {
      return false;
    }
  }

  @override
  Future<void> apply(AppUpdate update) async {
    if (update is StoreVersion) {
      await launch();
    }
  }
}
