import 'dart:convert';

import 'package:web/web.dart' as web;

/// SharedPreferencesAsync stores JSON under the unprefixed key. Storage
/// events can arrive after a tap, so check the live value on every use.
bool matches(String key, Object? id) {
  try {
    return web.window.localStorage.getItem(key) ==
        (id == null ? null : jsonEncode(id));
  } on Object {
    return false;
  }
}

Stream<void> changes(Set<String> keys) => web.EventStreamProviders.storageEvent
    .forTarget(web.window)
    .where((event) => event.key == null || keys.contains(event.key));
