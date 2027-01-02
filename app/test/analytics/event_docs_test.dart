import 'dart:io';

import 'package:family_groceries/analytics/events.dart';
import 'package:flutter_test/flutter_test.dart';

// Some rows document several events together in the first column.
Iterable<String> _missing(
  String markdown,
  String event,
  Iterable<String> properties,
) sync* {
  final rows = markdown
      .split('\n')
      .where(
        (line) =>
            line.startsWith('|') && line.split('|')[1].contains('`$event`'),
      );
  if (rows.isEmpty) {
    yield event;
    return;
  }
  for (final property in properties) {
    if (!rows.any((row) => row.contains('`$property`'))) {
      yield '$event.$property';
    }
  }
}

void main() {
  test('properties count only in their own event row', () {
    const rows = '| `event_a`, `event_b` | `count` |\n| `event_c` | `kind` |';
    expect(_missing(rows, 'event_b', ['count']), isEmpty);
    expect(_missing(rows, 'event_a', ['kind']), ['event_a.kind']);
    expect(_missing(rows, 'event_d', []), ['event_d']);
  });

  test('analytics catalog has documented events and properties', () {
    final markdown = File('../docs/ANALYTICS.md').readAsStringSync();
    expect(
      [
        for (final entry in eventCatalog.entries)
          ..._missing(markdown, entry.key, entry.value.keys),
      ],
      isEmpty,
      reason: 'Add each missing event to the first column of docs/ANALYTICS.md and its properties to that row, in backticks.',
    );
  });
}
