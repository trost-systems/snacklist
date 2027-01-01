import 'package:family_groceries/analytics/events.dart';
import 'package:flutter/services.dart';

const _channel = MethodChannel('familygroceries/install_referrer');

Future<void> cancelInstallAttribution() async {
  try {
    await _channel.invokeMethod<void>('cancel');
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
