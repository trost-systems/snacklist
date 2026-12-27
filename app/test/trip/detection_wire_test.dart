import 'dart:convert';

import 'package:family_groceries/trip/detection.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

/// Job 352's calls as the server sees them, and its answers as read.
void main() {
  final sent = <http.Request>[];
  late Object? answer;

  SupabaseClient client() => SupabaseClient(
    'http://127.0.0.1:1',
    'sb_publishable_test',
    httpClient: MockClient((request) async {
      sent.add(request);
      return http.Response(
        jsonEncode(answer),
        200,
        headers: {'content-type': 'application/json'},
        request: request,
      );
    }),
  );

  String rpc(http.Request r) => r.url.pathSegments.last;
  Object? params(http.Request r) => jsonDecode(r.body);

  setUp(sent.clear);

  group('my_trip_detection', () {
    test('reads the preference and ignores legacy card data', () async {
      answer = {
        'on': true,
        'card_seen': false,
        'first_trip': {
          'id': 'trip-d',
          'household_id': 'home',
          'store_name': 'Lidl',
        },
      };
      final detection = await SupabaseTripDetection(client()).fetch();
      expect(rpc(sent.single), 'my_trip_detection');
      expect(detection.on, isTrue);
    });

    test('an answer of another shape is a FormatException', () async {
      answer = {'on': 'yes'};
      await expectLater(
        SupabaseTripDetection(client()).fetch(),
        throwsFormatException,
      );
    });

    test('the switch updates the preference', () async {
      answer = null;
      final repo = SupabaseTripDetection(client());
      await repo.setOn(on: false);
      expect(rpc(sent.single), 'set_trip_detection');
      expect(params(sent.first), {'p_on': false});
    });
  });
}
