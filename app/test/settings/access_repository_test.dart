import 'dart:convert';

import 'package:family_groceries/settings/access_repository.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

void main() {
  for (final independent in [true, false]) {
    test('read the catalog switch for independent=$independent', () async {
      final calls = <String>[];
      final client = SupabaseClient(
        'http://localhost:54321',
        'test',
        httpClient: MockClient((req) async {
          calls.add(req.url.pathSegments.last);
          return http.Response(
            'true',
            200,
            request: req,
            headers: const {'content-type': 'application/json'},
          );
        }),
      );
      addTearDown(client.dispose);
      final repo = SupabaseAccessRepository(client, independent: independent);
      expect(await repo.listsStores(), isTrue);
      expect(calls.single, independent ? 'mcp_lists' : 'mcp_lists_stores');
    });
  }

  for (final outcome in [
    'all',
    'create',
    'selected',
    'old',
    'unknown',
    'no names',
    'no current lists',
  ]) {
    test(
      'list names and disconnect survive the mode lookup, $outcome',
      () async {
        final deleted = <String>[];
        final client = SupabaseClient(
          'http://localhost:54321',
          'test',
          httpClient: MockClient((req) async {
            http.Response reply(Object body, [int status = 200]) =>
                http.Response(
                  jsonEncode(body),
                  status,
                  request: req,
                  headers: const {'content-type': 'application/json'},
                );
            if (req.method == 'DELETE') {
              deleted.add(req.url.queryParameters['client_id']!);
              return reply({});
            }
            return switch (req.url.pathSegments.last) {
              'grants' => reply([
                {
                  'client': {'id': 'c', 'name': 'Planner'},
                  'scopes': ['openid'],
                  'granted_at': '2026-12-01T12:00:00Z',
                },
              ]),
              'connected_app_details' => reply([]),
              'my_agent_lists' when outcome == 'no names' => reply({
                'code': '42501',
                'message': 'unavailable',
              }, 403),
              'my_agent_lists' when outcome == 'no current lists' => reply([]),
              'my_agent_lists' => reply([
                {'client_id': 'c', 'list_name': 'Home'},
                {'client_id': 'c', 'list_name': 'Trip'},
              ]),
              'my_agent_permissions' when outcome == 'old' => reply({
                'code': 'PGRST202',
                'message': 'absent',
              }, 404),
              'my_agent_permissions' when outcome == 'unknown' => reply({
                'code': '42501',
                'message': 'unavailable',
              }, 403),
              'my_agent_permissions' => reply([
                {
                  'client_id': 'c',
                  'list_access': outcome == 'no current lists'
                      ? 'all'
                      : outcome,
                },
              ]),
              _ => throw StateError('unexpected RPC ${req.url.path}'),
            };
          }),
        );
        addTearDown(client.dispose);
        final repository = SupabaseAccessRepository(client, independent: true);
        final app = (await repository.fetchApps()).single;
        expect(
          app.grantedLists,
          outcome == 'no names' || outcome == 'no current lists'
              ? isEmpty
              : ['Home', 'Trip'],
        );
        expect(app.listAccess, switch (outcome) {
          'old' => 'selected',
          'no current lists' => 'all',
          'unknown' || 'no names' => null,
          _ => outcome,
        });
        await repository.disconnect(app.clientId);
        expect(deleted, ['c']);
      },
    );
  }

  AccessToken row(String kind, [List<String>? scopes]) => AccessToken.fromJson({
    'id': 't1',
    'name': 'Home Assistant',
    'kind': kind,
    'scopes': scopes,
    'token_hint': '1234',
    'created_at': '2026-11-02T10:00:00Z',
    'last_used_at': null,
  });

  test('an API key carries its scopes', () {
    final read = row('api', ['read']);
    expect(read.kind, AccessKind.api);
    expect(read.scopes, ApiScopes.read);
    expect(row('api', ['read', 'write']).scopes, ApiScopes.readWrite);
    expect(row('api', ['write', 'read']).scopes, ApiScopes.readWrite);
  });

  test('MCP tokens and Siri credentials have no scopes', () {
    expect(row('pat').kind, AccessKind.pat);
    expect(row('pat').scopes, isNull);
    expect(row('siri').kind, AccessKind.siri);
    expect(row('siri').scopes, isNull);
  });

  test('the scopes go to the server as it names them', () {
    expect(ApiScopes.read.wire, ['read']);
    expect(ApiScopes.readWrite.wire, ['read', 'write']);
  });
}
