import 'package:family_groceries/analytics/events.dart';
import 'package:flutter/services.dart';

const _channel = MethodChannel('familygroceries/install_referrer');

Future<void> setReferrerConsent({required bool granted}) =>
    _notify(granted ? 'grant' : 'withdraw');

Future<void> cancelInstallAttribution() => _notify('cancel');

Future<void> _notify(String method) async {
  try {
    await _channel.invokeMethod<void>(method);
  } on Object {
    // The engine may already be detached.
  }
}

/// Play returns the decoded value of the store link's referrer parameter.
/// Only a complete, unambiguous post may leave this function.
Future<Map<String, Object>?> readInstallAttribution() async {
  try {
    final raw = await _channel.invokeMethod<String>('read');
    if (raw == null) {
      return null;
    }
    final query = Uri(query: raw).queryParametersAll;
    final tags = <String, Object>{};
    for (final key in eventCatalog['install_attribution']!.keys) {
      final values = query[key];
      if (values == null || values.length != 1) {
        return null;
      }
      tags[key] = values.single;
    }
    checkEvent('install_attribution', tags);
    return tags;
  } on Object {
    // Platform and decoding errors can contain the raw referrer. Drop them.
    return null;
  }
}

/// Android rechecks the grant in the same main-loop turn as SDK capture.
Future<void> captureInstallAttribution({
  required String distinctId,
  required Map<String, Object> properties,
}) => _channel.invokeMethod<void>('capture', {
  'distinctId': distinctId,
  'properties': properties,
});
