import 'dart:convert';

import 'package:family_groceries/list/add_sheet/suggestion.dart';
import 'package:family_groceries/list/dictation.dart';
import 'package:family_groceries/list/list_repository.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/list/pricing.dart';
import 'package:family_groceries/list/retailer.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

void main() {
  /// A repository whose PostgREST answers every write with [status] and [body].
  SupabaseListRepository answering(int status, Object body) =>
      SupabaseListRepository(
        SupabaseClient(
          'http://127.0.0.1:1',
          'sb_publishable_test',
          httpClient: MockClient(
            (request) async => http.Response(
              jsonEncode(body),
              status,
              headers: {'content-type': 'application/json'},
              request: request,
            ),
          ),
        ),
        'household',
      );

  final add = AddItem(
    Item(
      id: 'item-1',
      name: 'Brot',
      status: ItemStatus.active,
      createdAt: DateTime.utc(2026, 10, 28),
      updatedAt: DateTime.utc(2026, 10, 28),
    ),
  );

  test('a write refused by the database is a rejection', () async {
    final repo = answering(409, {
      'code': '23505',
      'message': 'duplicate key value violates unique constraint',
    });
    await expectLater(
      repo.send(add),
      throwsA(isA<RejectedOp>().having((e) => e.nameTaken, 'nameTaken', true)),
    );
  });

  group('the server in trouble is no rejection, so the op stays queued '
      '(job 161)', () {
    /// A repository whose every answer is [status] with a plain [body].
    SupabaseListRepository plain(int status, String body) =>
        SupabaseListRepository(
          SupabaseClient(
            'http://127.0.0.1:1',
            'sb_publishable_test',
            httpClient: MockClient(
              (request) async => http.Response(
                body,
                status,
                headers: {'content-type': 'text/plain'},
                request: request,
              ),
            ),
          ),
          'household',
        );

    const trouble = {
      'PGRST301': 401, // JWT expired
      'PGRST303': 401,
      'PGRST000': 503, // no database connection
      'PGRST002': 503,
      '08006': 503, // connection failure
      '40001': 500, // serialization failure
      '40P01': 500, // deadlock
      '53300': 503, // too many connections
      '57014': 500, // statement timeout
      '57P01': 503, // admin shutdown
      '58030': 500, // io error
      'XX000': 500, // internal error
    };
    const refusals = {
      '23505': 409, // unique violation
      '42501': 403, // row-level security
      'P0001': 400, // raised by a function
      '22001': 400, // value too long
      'PGRST116': 406, // not one row
      'PGRST204': 400, // unknown column
    };

    test('PostgREST codes and SQLSTATEs', () async {
      for (final MapEntry(key: code, value: status) in trouble.entries) {
        await expectLater(
          answering(status, {'code': code, 'message': 'trouble'}).send(add),
          throwsA(isA<ServerTrouble>()),
          reason: code,
        );
      }
      for (final MapEntry(key: code, value: status) in refusals.entries) {
        await expectLater(
          answering(status, {'code': code, 'message': 'no'}).send(add),
          throwsA(isA<RejectedOp>()),
          reason: code,
        );
      }
    });

    test('a 5xx with no PostgREST body, as a gateway sends', () async {
      for (final status in [500, 502, 503, 504]) {
        await expectLater(
          plain(status, 'Service Unavailable').send(add),
          throwsA(isA<ServerTrouble>()),
          reason: '$status',
        );
      }
      await expectLater(
        plain(404, 'Not Found').send(add),
        throwsA(isA<RejectedOp>()),
      );
    });

    test("a gateway's 401, 408 or 429 refuses no change: it is asked "
        'again (job 222)', () async {
      for (final status in [401, 408, 429]) {
        await expectLater(
          plain(status, 'gateway').send(add),
          throwsA(isA<ServerTrouble>()),
          reason: '$status, no JSON',
        );
        await expectLater(
          answering(status, {'message': 'gateway'}).send(add),
          throwsA(isA<ServerTrouble>()),
          reason: '$status, JSON without a code',
        );
      }
      for (final status in [400, 403, 404, 409, 413, 422]) {
        await expectLater(
          plain(status, 'no').send(add),
          throwsA(isA<RejectedOp>()),
          reason: '$status',
        );
      }
    });

    test('reads map the same way, and a refused read stays an error, not '
        'trouble', () async {
      final down = plain(503, 'Service Unavailable');
      await expectLater(down.fetchItems(), throwsA(isA<ServerTrouble>()));
      await expectLater(down.fetchCatalog(), throwsA(isA<ServerTrouble>()));
      await expectLater(down.parse('Milch'), throwsA(isA<ServerTrouble>()));
      await expectLater(
        answering(403, {'code': '42501', 'message': 'no'}).fetchItems(),
        throwsA(isA<PostgrestException>()),
      );
    });

    test('no answer at all is neither: the list is offline', () async {
      final repo = SupabaseListRepository(
        SupabaseClient(
          'http://127.0.0.1:1',
          'sb_publishable_test',
          httpClient: MockClient(
            (request) async => throw http.ClientException('refused'),
          ),
        ),
        'household',
      );
      await expectLater(
        repo.send(add),
        throwsA(allOf(isNot(isA<ServerTrouble>()), isNot(isA<RejectedOp>()))),
      );
      await expectLater(
        repo.fetchItems(),
        throwsA(isNot(isA<ServerTrouble>())),
      );
    });
  });

  group('an add answers with the row it is (put_item, job 64b)', () {
    Map<String, Object?> row(String id) => {
      'id': id,
      'name': 'Brot',
      'quantity': '1',
      'category_id': 'bakery',
      'store_id': 'bakery-store',
      'status': 'active',
      'created_at': '2026-10-28T00:00:00Z',
      'updated_at': '2026-10-28T00:00:00Z',
    };

    test('its own row', () async {
      final rows = await answering(200, [row('item-1')]).send(add);
      expect(rows.keys, ['item-1']);
      expect(rows['item-1']!.categoryId, 'bakery');
    });

    test(
      'the open item it already is: this id is gone, that row is there',
      () async {
        final rows = await answering(200, [row('leas-brot')]).send(add);
        expect(rows['item-1'], isNull);
        expect(rows.containsKey('item-1'), isTrue);
        expect(rows['leas-brot']!.storeId, 'bakery-store');
      },
    );

    test('no row: the item is gone', () async {
      expect(await answering(200, <Object>[]).send(add), {'item-1': null});
    });

    test(
      'a guessed category is left to the server, a picked one sent',
      () async {
        final sent = <Object?>[];
        final repo = SupabaseListRepository(
          SupabaseClient(
            'http://127.0.0.1:1',
            'sb_publishable_test',
            httpClient: MockClient((request) async {
              sent.add((jsonDecode(request.body) as Map)['p_category']);
              return http.Response(
                jsonEncode([row('item-1')]),
                200,
                headers: {'content-type': 'application/json'},
                request: request,
              );
            }),
          ),
          'household',
        );
        final guessed = add.item.copyWith(categoryId: 'bakery');
        await repo.send(AddItem(guessed, autoCategory: true));
        await repo.send(AddItem(guessed));
        expect(sent, [null, 'bakery']);
      },
    );
  });

  test('a dictated item keeps the brand and details the server split off '
      '(job 111)', () async {
    final repo = answering(200, {
      'speech': 'Verstanden: Windeln Pampers Größe 3, 2 l Milch.',
      'items': [
        {
          'name': 'Windeln',
          'brand': 'Pampers',
          'properties': 'Größe 3, Big Pack',
          'quantity': null,
          'storeId': 'dm',
        },
        {
          'name': 'Milch',
          'brand': null,
          'properties': null,
          'quantity': '2 l',
          'storeId': null,
        },
      ],
      'truncated': false,
    });
    final (:entries, :truncated, destination: _) = await repo.splitSpoken(
      'Windeln Pampers Größe 3 Big Pack',
      SpokenLanguage.de,
    );
    expect(truncated, isFalse);
    expect(
      entries.map(
        (e) => (e.name, e.brand, e.properties, e.quantity, e.storeId),
      ),
      [
        ('Windeln', 'Pampers', 'Größe 3, Big Pack', null, 'dm'),
        ('Milch', null, null, '2 l', null),
      ],
    );
  });

  test(
    'a dictated item shows in the category the server will give it, '
    'and an older voice function leaves it to the server (job 150)',
    () async {
      final repo = answering(200, {
        'speech': 'Verstanden: Pizza, Orangensaft.',
        'items': [
          {
            'name': 'Pizza',
            'brand': null,
            'properties': null,
            'quantity': null,
            'storeId': null,
            'categoryId': 'frozen',
          },
          {
            'name': 'Orangensaft',
            'brand': null,
            'properties': null,
            'quantity': null,
            'storeId': null,
          },
        ],
        'truncated': false,
      });
      final (:entries, truncated: _, destination: _) = await repo.splitSpoken(
        'Pizza und Orangensaft',
        SpokenLanguage.de,
      );
      expect(entries.map((e) => (e.name, e.categoryId)), [
        ('Pizza', 'frozen'),
        ('Orangensaft', null),
      ]);
    },
  );

  for (final (language, lang) in [
    (SpokenLanguage.de, 'de'),
    (SpokenLanguage.en, 'en'),
  ]) {
    test(
      'dictation asks the voice function for the split, in the shown '
      'household (job 169b) and the spoken language ($lang, job 256)',
      () async {
        Object? sent;
        final repo = SupabaseListRepository(
          SupabaseClient(
            'http://127.0.0.1:1',
            'sb_publishable_test',
            httpClient: MockClient((request) async {
              sent = jsonDecode(request.body);
              return http.Response(
                jsonEncode({'items': <Object>[], 'truncated': false}),
                200,
                headers: {'content-type': 'application/json'},
                request: request,
              );
            }),
          ),
          'household-b',
        );
        await repo.splitSpoken('Milch', language);
        expect(sent, {
          'text': 'Milch',
          'mode': 'parse',
          'split': true,
          'household': 'household-b',
          'lang': lang,
        });
      },
    );
  }

  test('a dictated list cut at 30 items says so (job 111)', () async {
    final repo = answering(200, {
      'speech': 'Verstanden: …',
      'items': [
        for (var i = 0; i < 30; i++)
          {
            'name': 'Ding $i',
            'brand': null,
            'properties': null,
            'quantity': null,
          },
      ],
      'truncated': true,
    });
    final (:entries, :truncated, destination: _) = await repo.splitSpoken(
      'Ding 0, …',
      SpokenLanguage.de,
    );
    expect(entries, hasLength(30));
    expect(truncated, isTrue);
  });

  test('an add typed offline is split by parse_item when it syncs, as '
      'online (job 111)', () async {
    final calls = <String, Map<String, Object?>>{};
    final repo = SupabaseListRepository(
      SupabaseClient(
        'http://127.0.0.1:1',
        'sb_publishable_test',
        httpClient: MockClient((request) async {
          final body = jsonDecode(request.body) as Map<String, Object?>;
          final function = request.url.pathSegments.last;
          calls[function] = body;
          final answer = switch (function) {
            'parse_item' => [
              {
                'name': 'Windeln',
                'brand': 'Pampers',
                'properties': 'Größe 3',
                'quantity': null,
                'store_id': 'dm',
                'category_id': 'baby',
              },
            ],
            _ => [
              {
                'id': body['p_id'],
                'name': body['p_name'],
                'quantity': body['p_quantity'],
                'brand': body['p_brand'],
                'properties': body['p_properties'],
                'category_id': body['p_category'],
                'store_id': body['p_store'],
                'status': 'active',
                'created_at': '2026-11-05T00:00:00Z',
                'updated_at': '2026-11-05T00:00:00Z',
              },
            ],
          };
          return http.Response(
            jsonEncode(answer),
            200,
            headers: {'content-type': 'application/json; charset=utf-8'},
            request: request,
          );
        }),
      ),
      'household',
    );
    final typed = Item(
      id: 'item-2',
      name: 'Windeln Pampers Größe 3',
      quantity: '2',
      status: ItemStatus.active,
      createdAt: DateTime.utc(2026, 11, 5),
      updatedAt: DateTime.utc(2026, 11, 5),
    );

    final rows = await repo.send(AddItem(typed, deviceParsed: true));

    expect(calls['parse_item'], {
      'p_household': 'household',
      'p_text': 'Windeln Pampers Größe 3',
    });
    final row = rows['item-2']!;
    expect(
      (row.name, row.brand, row.properties, row.quantity, row.storeId),
      ('Windeln', 'Pampers', 'Größe 3', '2', 'dm'),
    );
    expect(row.categoryId, 'baby');

    // „Ohne Laden“ picked offline: the parsed store is not taken.
    await repo.send(
      AddItem(typed.copyWith(), noStore: true, deviceParsed: true),
    );
    expect(calls['put_item']!['p_store'], isNull);
    expect(calls['put_item']!['p_no_store'], isTrue);
    expect(calls['put_item']!['p_brand'], 'Pampers');
  });

  test('an add the server parsed already goes to put_item as it is', () async {
    final paths = <String>[];
    final repo = SupabaseListRepository(
      SupabaseClient(
        'http://127.0.0.1:1',
        'sb_publishable_test',
        httpClient: MockClient((request) async {
          paths.add(request.url.pathSegments.last);
          return http.Response('[]', 200, request: request);
        }),
      ),
      'household',
    );
    await repo.send(add);
    expect(paths, ['put_item']);
  });

  test('a voice function without the split still adds the items', () async {
    final repo = answering(200, {
      'speech': 'Verstanden: Milch.',
      'items': [
        {'name': 'Milch', 'quantity': null},
      ],
      'truncated': false,
    });
    final (:entries, truncated: _, destination: _) = await repo.splitSpoken(
      'Milch',
      SpokenLanguage.de,
    );
    expect(entries.map((e) => (e.name, e.brand)), [('Milch', null)]);
  });

  test('a rename of an add typed offline is split by parse_item too '
      '(job 111)', () async {
    final calls = <String, Object?>{};
    final repo = SupabaseListRepository(
      SupabaseClient(
        'http://127.0.0.1:1',
        'sb_publishable_test',
        httpClient: MockClient((request) async {
          final body = jsonDecode(request.body);
          calls[request.url.pathSegments.last] = body;
          final answer = request.url.pathSegments.last == 'parse_item'
              ? [
                  {
                    'name': 'Windeln',
                    'brand': 'Pampers',
                    'properties': 'Größe 4',
                    'quantity': null,
                  },
                ]
              : [
                  {
                    'id': 'item-3',
                    'name': 'Windeln',
                    'brand': 'Pampers',
                    'properties': 'Größe 4',
                    'status': 'active',
                    'created_at': '2026-11-05T00:00:00Z',
                    'updated_at': '2026-11-05T00:00:00Z',
                  },
                ];
          return http.Response(
            jsonEncode(answer),
            200,
            headers: {'content-type': 'application/json; charset=utf-8'},
            request: request,
          );
        }),
      ),
      'household',
    );

    await repo.send(
      const EditItem(
        'item-3',
        ItemChanges(name: 'Windeln Pampers Größe 4'),
        deviceParsed: true,
      ),
    );

    expect(calls['parse_item'], {
      'p_household': 'household',
      'p_text': 'Windeln Pampers Größe 4',
    });
    expect(calls['items'], {
      'name': 'Windeln',
      'brand': 'Pampers',
      'properties': 'Größe 4',
    });
  });

  group('what each call asks the server and how it reads the answer', () {
    late List<http.Request> sent;

    /// A repository whose server answers each request with [answer]'s
    /// (status, body); the requests land in [sent].
    SupabaseListRepository server(
      (int, Object?) Function(http.Request request) answer, {
      bool Function()? independent,
      bool Function()? categoryStore,
      String Function()? language,
    }) {
      sent = [];
      return SupabaseListRepository(
        SupabaseClient(
          'http://127.0.0.1:1',
          'sb_publishable_test',
          httpClient: MockClient((request) async {
            sent.add(request);
            final (status, body) = answer(request);
            return http.Response(
              jsonEncode(body),
              status,
              headers: {'content-type': 'application/json'},
              request: request,
            );
          }),
        ),
        'household',
        independent: independent ?? () => false,
        categoryStore: categoryStore ?? () => false,
        language: language ?? () => 'de',
      );
    }

    String route(http.Request r) => '${r.method} ${r.url.path}';
    Object? params(http.Request r) => jsonDecode(r.body);

    Map<String, Object?> row(String id, {String status = 'active'}) => {
      'id': id,
      'name': 'Brot',
      'status': status,
      'created_at': '2026-10-28T00:00:00Z',
      'updated_at': '2026-10-28T00:00:00Z',
    };

    test('an adopted list no longer reads category or layout data', () async {
      var independent = false;
      final repo = server(
        (_) => (200, <Object?>[]),
        independent: () => independent,
      );
      await repo.fetchCatalog();
      expect(
        sent.map((r) => r.url.pathSegments.last),
        containsAll(['categories', 'store_category_order']),
      );
      independent = true;
      sent.clear();
      final catalog = await repo.fetchCatalog();
      expect(catalog.categories, isEmpty);
      expect(catalog.layout, isEmpty);
      expect(
        sent.map((r) => r.url.pathSegments.last),
        unorderedEquals([
          'stores',
          'lists',
          'households',
          'household_members_of',
        ]),
      );
    });

    test(
      'the catalog is the household’s, members only with their role',
      () async {
        final repo = server(
          (r) => switch (r.url.pathSegments.last) {
            'categories' => (
              200,
              [
                {
                  'id': 'c1',
                  'name': 'Obst',
                  'sort_order': 1,
                  'seed_key': 'fruit',
                },
              ],
            ),
            'stores' => (
              200,
              [
                {'id': 's1', 'name': 'Lidl', 'sort_order': 1, 'seed_key': null},
              ],
            ),
            'store_category_order' => (
              200,
              [
                {
                  'store_id': 's1',
                  'category_id': 'c1',
                  'sort_order': 3,
                  'hidden': true,
                },
              ],
            ),
            'household_members_of' => (
              200,
              [
                {'user_id': 'peter', 'display_name': 'Peter', 'role': 'owner'},
                {'user_id': 'lea', 'display_name': 'Lea', 'role': 'member'},
              ],
            ),
            'lists' => (
              200,
              [
                {
                  'id': 'l1',
                  'name': 'Einkaufsliste',
                  'position': 0,
                  'seed_key': 'main',
                },
                {'id': 'l2', 'name': 'Baumarkt', 'position': 1},
              ],
            ),
            'households' => (
              200,
              [
                {'currency': 'CHF'},
              ],
            ),
            _ => (404, null),
          },
        );
        final catalog = await repo.fetchCatalog();
        expect(catalog.currency, 'CHF');
        final household = sent.singleWhere(
          (r) => r.url.pathSegments.last == 'households',
        );
        expect(household.url.queryParameters['id'], 'eq.household');
        expect(household.url.queryParameters['select'], 'currency');
        expect(catalog.lists.map((l) => l.name), ['Einkaufsliste', 'Baumarkt']);
        expect(catalog.lists.map((l) => l.seedKey), ['main', null]);
        expect(
          sent
              .singleWhere((r) => r.url.pathSegments.last == 'lists')
              .url
              .queryParameters['select'],
          contains('seed_key'),
          reason: 'the app names the first list in the UI language',
        );
        expect(
          sent
              .singleWhere((r) => r.url.pathSegments.last == 'lists')
              .url
              .queryParametersAll['order'],
          ['position.asc.nullslast,created_at.asc.nullslast'],
          reason: 'the first list is the first by position, then age',
        );
        expect(catalog.categories.single.seedKey, 'fruit');
        expect(catalog.stores.single.name, 'Lidl');
        expect(catalog.layout.single.hidden, isTrue);
        expect(
          [for (final m in catalog.members) '${m.displayName}:${m.role}'],
          ['Peter:owner', 'Lea:member'],
        );
        expect(
          jsonDecode(
            sent
                .singleWhere(
                  (r) => r.url.pathSegments.last == 'household_members_of',
                )
                .body,
          ),
          {'p_household': 'household'},
        );
        for (final table in [
          'categories',
          'stores',
          'store_category_order',
          'lists',
        ]) {
          final request = sent.singleWhere(
            (r) => r.url.pathSegments.last == table,
          );
          expect(
            request.url.queryParameters['household_id'],
            'eq.household',
            reason: table,
          );
        }
        for (final table in ['categories', 'stores']) {
          expect(
            sent
                .singleWhere((r) => r.url.pathSegments.last == table)
                .url
                .queryParameters['order'],
            'sort_order.asc.nullslast',
            reason: table,
          );
        }
      },
    );

    test(
      'the list is the active items, then the 50 newest bought ones',
      () async {
        final repo = server(
          (r) => r.url.queryParameters['status'] == 'eq.active'
              ? (200, [row('a')])
              : (200, [row('b', status: 'bought')]),
        );
        final items = await repo.fetchItems();
        expect([for (final i in items) i.id], ['a', 'b']);
        final bought = sent.singleWhere(
          (r) => r.url.queryParameters['status'] == 'eq.bought',
        );
        expect(bought.url.queryParameters['household_id'], 'eq.household');
        expect(bought.url.queryParameters['order'], 'bought_at.desc.nullslast');
        expect(bought.url.queryParameters['limit'], '50');
      },
    );

    test(
      'the usuals are every suggestion, with when they were last used',
      () async {
        final repo = server(
          (_) => (
            200,
            [
              {
                'name': 'Milch',
                'quantity': '2 l',
                'due': true,
                'last_used': '2026-10-01T08:00:00Z',
              },
              {
                'name': 'Salz',
                'quantity': null,
                'due': false,
                'last_used': null,
              },
            ],
          ),
        );
        final usuals = await repo.fetchUsuals();
        expect(route(sent.single), 'POST /rest/v1/rpc/suggest_items');
        expect(params(sent.single), {
          'p_household': 'household',
          'p_prefix': '',
          'p_limit': 200,
        });
        expect(usuals.first.due, isTrue);
        expect(usuals.first.lastUsed, DateTime.utc(2026, 10, 1, 8));
        expect(usuals.last.lastUsed, isNull);
      },
    );

    test("the household's index is suggest_index's answer", () async {
      final answer = {
        'history': [
          ['Milch', null, null, '2', 'milch', '2026-11-15T08:00:00+00:00'],
        ],
        'brands': [
          ['Lillydoo', 'lillydoo'],
        ],
        'unserved': ['paint'],
        'known': ['kerzen'],
      };
      final repo = server((_) => (200, answer));
      final index = await repo.fetchSuggestIndex();
      expect(route(sent.single), 'POST /rest/v1/rpc/suggest_index');
      expect(params(sent.single), {'p_household': 'household'});
      expect(index?.history.single.name, 'Milch');
      expect(index?.history.single.at, DateTime.utc(2026, 11, 15, 8));
      expect(index?.brands.single.key, 'lillydoo');
      expect(index?.unserved, ['paint']);
      expect(index?.known, ['kerzen']);
      expect(
        await server((_) => (200, {'history': 1})).fetchSuggestIndex(),
        isNull,
        reason: 'a malformed answer',
      );
    });

    test('catalog edits call their function with the household', () async {
      final repo = server((_) => (200, null));
      final calls = <(Future<void> Function(), String, Object?)>[
        (
          () => repo.createCategory('Tiefkühl'),
          'create_category',
          {'p_household': 'household', 'p_name': 'Tiefkühl'},
        ),
        (
          () => repo.reorderCategories(['c2', 'c1']),
          'reorder_categories',
          {
            'p_household': 'household',
            'p_ids': ['c2', 'c1'],
          },
        ),
        (
          () => repo.reorderStores(['s2', 's1']),
          'reorder_stores',
          {
            'p_household': 'household',
            'p_ids': ['s2', 's1'],
          },
        ),
        (
          () => repo.renameStore('s1', 'Aldi'),
          'rename_store',
          {'p_store': 's1', 'p_name': 'Aldi'},
        ),
        (() => repo.deleteStore('s1'), 'delete_store', {'p_store': 's1'}),
        (
          () => repo.deleteCategory('c1'),
          'delete_category',
          {'p_category': 'c1', 'p_reassign_to': null},
        ),
        (
          () => repo.deleteCategory('c1', reassignTo: 'c2'),
          'delete_category',
          {'p_category': 'c1', 'p_reassign_to': 'c2'},
        ),
        (
          () => repo.createList('l3', 'Grillen'),
          'create_list',
          {'p_household': 'household', 'p_name': 'Grillen', 'p_id': 'l3'},
        ),
        (
          () => repo.renameList('l3', 'Grillfest'),
          'rename_list',
          {'p_list': 'l3', 'p_name': 'Grillfest'},
        ),
        (
          () => repo.moveList('l3', 0),
          'move_list',
          {'p_list': 'l3', 'p_position': 0},
        ),
        (() => repo.deleteList('l3'), 'delete_list', {'p_list': 'l3'}),
        (
          () => repo.setStoreLayout('s1', ['c2', 'c1'], {'c2'}),
          'set_store_layout',
          {
            'p_store': 's1',
            'p_categories': ['c2', 'c1'],
            'p_hidden': ['c2'],
          },
        ),
      ];
      for (final (call, function, expected) in calls) {
        await call();
        expect(route(sent.last), 'POST /rest/v1/rpc/$function');
        expect(params(sent.last), expected, reason: function);
      }
    });

    group('chains (job 313)', () {
      const lidlRow = {
        'chain': 'lidl',
        'country': 'DE',
        'name': 'Lidl',
        'apps': [
          {
            'name': 'Lidl Plus',
            'android': 'com.lidl.eci.lidlplus',
            'ios': '1238611143',
            'universalLink': null,
          },
        ],
      };
      const lidl = Retailer(chain: 'lidl', country: 'DE', name: 'Lidl');

      test('stores come with their chain', () async {
        final repo = server(
          (r) => switch (r.url.pathSegments.last) {
            'stores' => (
              200,
              [
                {
                  'id': 's1',
                  'name': 'Lidl am Markt',
                  'sort_order': 1,
                  'seed_key': null,
                  'retailer_app': null,
                  'retailer_answered': true,
                  'retailer': lidlRow,
                },
              ],
            ),
            'household_members_of' || 'households' => (200, <Object?>[]),
            _ => (200, <Object?>[]),
          },
        );
        final store = (await repo.fetchCatalog()).stores.single;
        expect(
          sent
              .singleWhere((r) => r.url.pathSegments.last == 'stores')
              .url
              .queryParameters['select'],
          'id,name,sort_order,seed_key,retailer_app,retailer_answered,'
          'retailer:retailers(chain,country,name,apps)',
        );
        expect(store.retailer?.key, lidl.key);
        expect(store.app?.name, 'Lidl Plus');
        expect(store.retailerAnswered, isTrue);
      });

      test('matching sends the name and the region', () async {
        final repo = server(
          (_) => (
            200,
            [
              {...lidlRow, 'exact': true},
            ],
          ),
        );
        final matches = await repo.matchRetailers('Lidl am Markt', 'DE');
        expect(route(sent.single), 'POST /rest/v1/rpc/match_retailers');
        expect(params(sent.single), {
          'p_name': 'Lidl am Markt',
          'p_country': 'DE',
        });
        expect(matches.single.exact, isTrue);
        expect(matches.single.retailer.key, lidl.key);
      });

      test(
        "the picker reads the registry, a country's only when given",
        () async {
          final repo = server((_) => (200, [lidlRow]));
          await repo.listRetailers();
          await repo.listRetailers(country: 'AT');
          expect(route(sent.first), 'GET /rest/v1/retailers');
          expect(
            sent.first.url.queryParameters['select'],
            'chain,country,name,apps',
          );
          expect(sent.first.url.queryParameters['country'], isNull);
          expect(sent.last.url.queryParameters['country'], 'eq.AT');
          expect(sent.last.url.queryParametersAll['order'], [
            'name.asc.nullslast,country.asc.nullslast',
          ]);
        },
      );

      test(
        'an answer links with the app, or unlinks without a chain',
        () async {
          final repo = server((_) => (200, null));
          await repo.answerStoreRetailer(
            's1',
            lidl,
            app: 'com.lidl.eci.lidlplus',
          );
          await repo.answerStoreRetailer('s1', null, app: 'ignored');
          expect([
            for (final r in sent) route(r),
          ], List.filled(2, 'POST /rest/v1/rpc/answer_store_retailer'));
          expect(
            [for (final r in sent) params(r)],
            [
              {
                'p_store': 's1',
                'p_chain': 'lidl',
                'p_country': 'DE',
                'p_app': 'com.lidl.eci.lidlplus',
              },
              {
                'p_store': 's1',
                'p_chain': null,
                'p_country': null,
                'p_app': null,
              },
            ],
          );
        },
      );

      test('questions are asked for the household, one per store', () async {
        final repo = server(
          (_) => (
            200,
            [
              {...lidlRow, 'store_id': 's1'},
              {...lidlRow, 'chain': 'aldi-nord', 'store_id': 's2'},
              {...lidlRow, 'chain': 'aldi-sued', 'store_id': 's2'},
            ],
          ),
        );
        final questions = await repo.retailerQuestions('DE');
        expect(params(sent.single), {
          'p_household': 'household',
          'p_country': 'DE',
        });
        expect(
          [
            for (final q in questions)
              '${q.storeId}: ${q.chains.map((c) => c.chain).join(', ')}',
          ],
          ['s1: lidl', 's2: aldi-nord, aldi-sued'],
        );
      });
    });

    test('renaming a category writes its name', () async {
      final repo = server((_) => (204, null));
      await repo.renameCategory('c1', 'Backwaren');
      expect(route(sent.single), 'PATCH /rest/v1/categories');
      expect(sent.single.url.queryParameters['id'], 'eq.c1');
      expect(params(sent.single), {'name': 'Backwaren'});
    });

    test('a store name the household has is refused as taken', () async {
      final repo = server(
        (_) => (409, {'code': '23505', 'message': 'duplicate key'}),
      );
      await expectLater(
        repo.renameStore('s1', 'Lidl'),
        throwsA(
          isA<RejectedOp>().having((e) => e.nameTaken, 'nameTaken', true),
        ),
      );
      await expectLater(
        repo.createCategory('Obst'),
        throwsA(
          isA<RejectedOp>().having((e) => e.nameTaken, 'nameTaken', true),
        ),
      );
    });

    test('a refusal other than a taken name is no name clash', () async {
      final repo = server(
        (_) => (403, {'code': '42501', 'message': 'row-level security'}),
      );
      await expectLater(
        repo.reorderStores(['s1']),
        throwsA(
          isA<RejectedOp>()
              .having((e) => e.nameTaken, 'nameTaken', false)
              .having((e) => e.message, 'message', 'row-level security'),
        ),
      );
    });

    test('adding a store answers with its id', () async {
      final repo = server((_) => (200, 'store-9'));
      expect(await repo.addStore('Edeka'), 'store-9');
      expect(params(sent.single), {
        'p_household': 'household',
        'p_name': 'Edeka',
      });
    });

    test('the parser’s row reads the same as one object or a set', () async {
      final parsed = {
        'name': 'Milch',
        'quantity': '2 l',
        'brand': 'Weihenstephan',
        'store_id': 's1',
        'category_id': 'c1',
      };
      for (final answer in <Object>[
        parsed,
        [parsed],
      ]) {
        final entry = await server((_) => (200, answer)).parse('2 l Milch');
        expect(entry.name, 'Milch');
        expect(entry.quantity, '2 l');
        expect(entry.brand, 'Weihenstephan');
        expect(entry.storeId, 's1');
        expect(entry.categoryId, 'c1');
        expect(params(sent.single), {
          'p_household': 'household',
          'p_text': '2 l Milch',
        });
      }
    });

    test('suggestions keep the server’s order and source', () async {
      final repo = server(
        (_) => (
          200,
          [
            {'source': 'typed', 'name': 'Milch'},
            {'source': 'history', 'name': 'Milch', 'brand': 'Weihenstephan'},
          ],
        ),
      );
      final rows = await repo.suggest('Milch');
      expect(route(sent.single), 'POST /rest/v1/rpc/suggest_entries');
      expect(rows.map((s) => s.source), [
        SuggestionSource.typed,
        SuggestionSource.history,
      ]);
      expect(rows.last.entry.brand, 'Weihenstephan');
    });

    test(
      "the flag input-stable-rows asks for the category's usual store "
      'on suggestions, parses and adds; off, no call names it (job 272)',
      () async {
        var on = false;
        var independent = false;
        final repo = server(
          (r) => (
            200,
            switch (r.url.pathSegments.last) {
              'put_item' => [row('i1')],
              'parse_item' => [
                {'name': 'Brot'},
              ],
              _ => [],
            },
          ),
          categoryStore: () => on,
          independent: () => independent,
        );
        final add = AddItem(
          Item(
            id: 'i1',
            name: 'Brot',
            status: ItemStatus.active,
            createdAt: DateTime.utc(2026, 11, 15),
            updatedAt: DateTime.utc(2026, 11, 15),
          ),
        );
        Map<String, Object?> asked() =>
            params(sent.last)! as Map<String, Object?>;

        await repo.suggest('Brot');
        expect(asked(), {'p_household': 'household', 'p_text': 'Brot'});
        await repo.send(add);
        expect(asked().containsKey('p_category_store'), isFalse);
        await repo.parse('Brot');
        expect(asked(), {'p_household': 'household', 'p_text': 'Brot'});

        on = true;
        await repo.suggest('Brot');
        expect(asked(), {
          'p_household': 'household',
          'p_text': 'Brot',
          'p_category_store': true,
        });
        await repo.send(add);
        expect(route(sent.last), 'POST /rest/v1/rpc/put_item');
        expect(asked()['p_category_store'], isTrue);
        await repo.parse('Brot');
        expect(route(sent.last), 'POST /rest/v1/rpc/parse_item');
        expect(asked(), {
          'p_household': 'household',
          'p_text': 'Brot',
          'p_category_store': true,
        });

        independent = true;
        await repo.suggest('Brot');
        expect(asked().containsKey('p_category_store'), isFalse);
        await repo.parse('Brot');
        expect(asked().containsKey('p_category_store'), isFalse);
        await repo.send(add);
        expect(asked().containsKey('p_category_store'), isFalse);
      },
    );

    test(
      'suggestions ask for the catalog words of the app language, German '
      'by default; an automatic add sends the device guess (job 470)',
      () async {
        var language = 'de';
        final repo = server(
          (r) => (
            200,
            switch (r.url.pathSegments.last) {
              'put_item' => [row('i1')],
              _ => [],
            },
          ),
          language: () => language,
        );
        Map<String, Object?> asked() =>
            params(sent.last)! as Map<String, Object?>;

        await repo.suggest('mil');
        expect(asked(), {'p_household': 'household', 'p_text': 'mil'});
        language = 'en';
        await repo.suggest('mil');
        expect(asked(), {
          'p_household': 'household',
          'p_text': 'mil',
          'p_lang': 'en',
        });

        AddItem adding(String? categoryId, {required bool auto}) => AddItem(
          Item(
            id: 'i1',
            name: 'Zwurbelquix',
            categoryId: categoryId,
            status: ItemStatus.active,
            createdAt: DateTime.utc(2026, 11, 26),
            updatedAt: DateTime.utc(2026, 11, 26),
          ),
          autoCategory: auto,
        );
        await repo.send(adding('produce', auto: true));
        expect(asked()['p_category'], isNull);
        expect(asked()['p_category_guess'], 'produce');
        await repo.send(adding(null, auto: true));
        expect(asked().containsKey('p_category_guess'), isFalse);
        await repo.send(adding('produce', auto: false));
        expect(asked()['p_category'], 'produce');
        expect(asked().containsKey('p_category_guess'), isFalse);
      },
    );

    test('a server without p_category_guess (PGRST202) gets the add '
        'again without it (job 470)', () async {
      final repo = server(
        (r) =>
            (jsonDecode(r.body) as Map<String, Object?>).containsKey(
              'p_category_guess',
            )
            ? (
                404,
                {
                  'code': 'PGRST202',
                  'message': 'Could not find the function public.put_item',
                },
              )
            : (200, [row('i1')]),
      );
      final acked = await repo.send(
        AddItem(
          Item(
            id: 'i1',
            name: 'Zwurbelquix',
            categoryId: 'produce',
            status: ItemStatus.active,
            createdAt: DateTime.utc(2026, 11, 27),
            updatedAt: DateTime.utc(2026, 11, 27),
          ),
          autoCategory: true,
        ),
      );
      expect(acked.keys, ['i1']);
      expect(sent, hasLength(2));
      expect(
        (params(sent.last)! as Map<String, Object?>).containsKey(
          'p_category_guess',
        ),
        isFalse,
      );
    });

    group('item ops', () {
      final at = DateTime.utc(2026, 10, 28, 9);

      test('a tick at a store sets the store first, then ticks with '
          'set_item_status at the tap time (job 352)', () async {
        final repo = server((_) => (200, [row('i1', status: 'bought')]));
        final rows = await repo.send(
          SetStatus('i1', ItemStatus.bought, at, storeId: 's1'),
        );
        expect(sent.map(route), [
          'PATCH /rest/v1/items',
          'POST /rest/v1/rpc/set_item_status',
        ]);
        expect(sent.first.url.queryParameters['id'], 'eq.i1');
        expect(params(sent.first), {'store_id': 's1'});
        expect(params(sent.last), {
          'p_item': 'i1',
          'p_status': 'bought',
          'p_ticked_at': '2026-10-28T09:00:00.000Z',
        });
        expect(rows['i1']!.status, ItemStatus.bought);
      });

      test('a tick or untick without a store is set_item_status alone, the '
          'tap time in UTC', () async {
        final repo = server((_) => (200, [row('i1')]));
        final tapped = DateTime(2026, 10, 28, 9, 30);
        await repo.send(SetStatus('i1', ItemStatus.active, tapped));
        expect(route(sent.single), 'POST /rest/v1/rpc/set_item_status');
        expect(params(sent.single), {
          'p_item': 'i1',
          'p_status': 'active',
          'p_ticked_at': tapped.toUtc().toIso8601String(),
        });
      });

      test(
        'an update that hits no row asks for the item: still there',
        () async {
          final repo = server(
            (r) => r.method == 'PATCH' ? (200, <Object>[]) : (200, [row('i1')]),
          );
          final rows = await repo.send(
            const EditItem('i1', ItemChanges(name: 'Vollkornbrot')),
          );
          expect(params(sent.first), {'name': 'Vollkornbrot'});
          expect(route(sent.last), 'GET /rest/v1/items');
          expect(sent.last.url.queryParameters['id'], 'eq.i1');
          expect(rows, {'i1': isNotNull});
        },
      );

      test('on a backend without set_item_status (PGRST202) a tick is the '
          'old PATCH of its status and store (job 352)', () async {
        final repo = server(
          (r) => r.url.path.endsWith('/set_item_status')
              ? (404, {'code': 'PGRST202', 'message': 'Could not find'})
              : (200, [row('i1', status: 'bought')]),
        );
        final rows = await repo.send(
          SetStatus('i1', ItemStatus.bought, at, storeId: 's1'),
        );
        expect(sent.map(route), [
          'PATCH /rest/v1/items',
          'POST /rest/v1/rpc/set_item_status',
          'PATCH /rest/v1/items',
        ]);
        expect(sent.last.url.queryParameters['id'], 'eq.i1');
        expect(params(sent.last), {'status': 'bought', 'store_id': 's1'});
        expect(rows['i1']!.status, ItemStatus.bought);
      });

      test('a tick of a gone item asks for the item: gone', () async {
        final repo = server((r) => (200, <Object>[]));
        expect(await repo.send(SetStatus('i1', ItemStatus.active, at)), {
          'i1': null,
        });
        expect(sent.map(route), [
          'POST /rest/v1/rpc/set_item_status',
          'GET /rest/v1/items',
        ]);
      });

      test('set_order_mode names the household and mode, and reads the mode '
          'in force (job 352)', () async {
        final repo = server((_) => (200, 'categories'));
        expect(
          await repo.setOrderMode(OrderMode.learned),
          OrderMode.categories,
        );
        expect(route(sent.single), 'POST /rest/v1/rpc/set_order_mode');
        expect(params(sent.single), {
          'p_household': 'household',
          'p_mode': 'learned',
        });
      });

      test('a delete answers that the item is gone', () async {
        final repo = server(
          (_) => (
            200,
            [
              {'id': 'i1'},
            ],
          ),
        );
        expect(await repo.send(const DeleteItem('i1')), {'i1': null});
        expect(route(sent.single), 'DELETE /rest/v1/items');
        expect(sent.single.url.queryParameters['id'], 'eq.i1');
      });

      test('an add names its list; one queued before lists names none, so '
          'the server takes the first (job 169b K)', () async {
        final repo = server((_) => (200, [row('item-1')]));
        await repo.send(AddItem(add.item.copyWith(listId: 'l2')));
        expect((params(sent.single)! as Map)['p_list'], 'l2');
        await repo.send(add);
        expect((params(sent.last)! as Map).containsKey('p_list'), isFalse);
      });

      test('a move to another list writes its list (job 169b K)', () async {
        final repo = server((_) => (200, [row('i1')..['list_id'] = 'l2']));
        final rows = await repo.send(const MoveToList('i1', listId: 'l2'));
        expect(route(sent.single), 'PATCH /rest/v1/items');
        expect(sent.single.url.queryParameters['id'], 'eq.i1');
        expect(params(sent.single), {'list_id': 'l2'});
        expect(rows['i1']!.listId, 'l2');
      });

      test('a price writes all five columns and the quantity, never the '
          'status (job 190)', () async {
        final price = Price(
          unitMicros: 1985815,
          basis: PriceBasis.line,
          per: PricePer.kg,
          currency: 'EUR',
          pricedAt: DateTime.utc(2026, 11, 13, 17),
        );
        final repo = server(
          (_) => (200, [row('i1')..addAll(price.toColumns())]),
        );
        final rows = await repo.send(
          SetPrice('i1', price: price, quantity: const SetTo('846 g')),
        );
        expect(route(sent.single), 'PATCH /rest/v1/items');
        expect(sent.single.url.queryParameters['id'], 'eq.i1');
        expect(params(sent.single), {
          'price_unit_micros': 1985815,
          'price_basis': 'line',
          'price_per': 'kg',
          'price_currency': 'EUR',
          'priced_at': '2026-11-13T17:00:00.000Z',
          'quantity': '846 g',
        });
        expect(
          sent.single.url.queryParameters['select'],
          contains('price_unit_micros'),
        );
        expect(rows['i1']!.price, price);

        await repo.send(const SetPrice('i1', price: null));
        expect(params(sent.last), Price.noColumns);
      });

      test('a claim and its undo call their function, then read the item '
          '(job 169b L)', () async {
        final repo = server(
          (r) => r.method == 'GET' ? (200, row('i1')) : (200, null),
        );
        final claimed = await repo.send(
          ClaimItem('i1', userId: 'peter', quantity: '2', at: at),
        );
        expect(sent.map(route), [
          'POST /rest/v1/rpc/claim_item',
          'GET /rest/v1/items',
        ]);
        expect(params(sent.first), {'p_item': 'i1', 'p_quantity': '2'});
        expect(claimed['i1']!.id, 'i1');

        await repo.send(const UnclaimItem('i1', userId: 'peter'));
        expect(route(sent[2]), 'POST /rest/v1/rpc/unclaim_item');
        expect(params(sent[2]), {'p_item': 'i1'});
      });

      test('TD-Q5: a declined shop calls decline_shop with the item and the '
          'time in UTC, and changes no row (job 352)', () async {
        final repo = server((_) => (204, null));
        final rows = await repo.send(
          DeclineShop('i1', DateTime.utc(2026, 11, 22, 9, 30)),
        );
        expect(sent.map(route), ['POST /rest/v1/rpc/decline_shop']);
        expect(params(sent.single), {
          'p_item': 'i1',
          'p_at': '2026-11-22T09:30:00.000Z',
        });
        expect(rows, isEmpty);
      });

      test('TD-Q5: a refused decline (item gone, a backend without '
          'decline_shop) is done; trouble is asked again', () async {
        for (final code in ['P0002', 'PGRST202', '42501']) {
          final repo = server((_) => (404, {'code': code, 'message': 'no'}));
          expect(await repo.send(DeclineShop('i1', at)), isEmpty);
        }
        final down = server(
          (_) => (503, {'code': 'PGRST002', 'message': 'schema cache'}),
        );
        await expectLater(
          down.send(DeclineShop('i1', at)),
          throwsA(isA<ServerTrouble>()),
        );
      });

      test('the claims are the household’s', () async {
        final repo = server(
          (_) => (
            200,
            [
              {
                'id': 'c1',
                'item_id': 'i1',
                'user_id': 'lea',
                'quantity': '2 Kuchen',
                'created_at': '2026-10-28T00:00:00Z',
              },
            ],
          ),
        );
        final claims = await repo.fetchClaims();
        expect(route(sent.single), 'GET /rest/v1/item_claims');
        expect(sent.single.url.queryParameters['household_id'], 'eq.household');
        expect(
          sent.single.url.queryParameters['select']?.split(','),
          contains('id'),
          reason: 'the id a realtime delete names',
        );
        expect(claims.single.id, 'c1');
        expect(claims.single.key, ('i1', 'lea'));
        expect(claims.single.quantity, '2 Kuchen');
      });

      test('a move goes to the end of its new group', () async {
        final repo = server((_) => (200, row('i1')));
        final rows = await repo.send(
          const MoveItem('i1', categoryId: 'c2', storeId: null),
        );
        expect(route(sent.single), 'POST /rest/v1/rpc/move_item');
        expect(params(sent.single), {
          'p_item': 'i1',
          'p_store': null,
          'p_category': 'c2',
        });
        expect(rows['i1']!.id, 'i1');
      });

      test('a place names its anchor and side', () async {
        final repo = server((_) => (200, [row('i1')]));
        await repo.send(
          const PlaceItem(
            'i1',
            anchorId: 'i2',
            edge: Edge.after,
            categoryId: 'c1',
            storeId: 's1',
            sortKey: 2.5,
          ),
        );
        expect(route(sent.single), 'POST /rest/v1/rpc/place_item');
        expect(params(sent.single), {
          'p_item': 'i1',
          'p_anchor': 'i2',
          'p_edge': 'after',
        });
      });

      test(
        'a move whose item is gone (P0002) answers its current row',
        () async {
          final repo = server(
            (r) => r.method == 'POST'
                ? (404, {'code': 'P0002', 'message': 'item not found'})
                : (200, <Object>[]),
          );
          expect(
            await repo.send(
              const MoveItem('i1', categoryId: 'c1', storeId: 's1'),
            ),
            {'i1': null},
          );
          expect(route(sent.last), 'GET /rest/v1/items');
        },
      );

      test('a move without a row back asks for the item', () async {
        final repo = server(
          (r) => r.method == 'POST' ? (200, null) : (200, [row('i1')]),
        );
        final rows = await repo.send(
          const MoveItem('i1', categoryId: 'c1', storeId: 's1'),
        );
        expect(rows['i1']!.id, 'i1');
        expect(route(sent.last), 'GET /rest/v1/items');
      });

      test('a move the database refuses otherwise is a rejection', () async {
        final repo = server(
          (_) => (400, {'code': '23503', 'message': 'no such category'}),
        );
        await expectLater(
          repo.send(const MoveItem('i1', categoryId: 'x', storeId: null)),
          throwsA(isA<RejectedOp>()),
        );
        expect(sent, hasLength(1));
      });

      const merge = MergeItems(
        'keep',
        mergeId: 'merge-1',
        otherId: 'other',
        quantity: '2',
        brand: null,
        properties: null,
      );

      test('a merge answers both rows', () async {
        final repo = server(
          (_) => (200, {'kept': row('keep'), 'merged': null}),
        );
        final rows = await repo.send(merge);
        expect(route(sent.single), 'POST /rest/v1/rpc/merge_items');
        expect(params(sent.single), {
          'p_merge': 'merge-1',
          'p_keep': 'keep',
          'p_other': 'other',
        });
        expect(rows.keys, unorderedEquals(['keep', 'other']));
        expect(rows['keep']!.id, 'keep');
        expect(rows['other'], isNull);
      });

      test(
        'a merge with an item gone (P0002) answers both current rows',
        () async {
          final repo = server(
            (r) => r.method == 'POST'
                ? (404, {'code': 'P0002', 'message': 'gone'})
                : r.url.queryParameters['id'] == 'eq.keep'
                ? (200, [row('keep')])
                : (200, <Object>[]),
          );
          final rows = await repo.send(merge);
          expect(rows['keep']!.id, 'keep');
          expect(rows['other'], isNull);
          expect(rows.keys, unorderedEquals(['keep', 'other']));
        },
      );

      test('a merge with an item gone whose rows the server cannot give '
          '(503) is trouble, asked again (job 222)', () async {
        final repo = server(
          (r) => r.method == 'POST'
              ? (404, {'code': 'P0002', 'message': 'gone'})
              : r.url.queryParameters['id'] == 'eq.keep'
              ? (200, [row('keep')])
              : (503, {'code': 'PGRST002', 'message': 'schema cache'}),
        );
        await expectLater(repo.send(merge), throwsA(isA<ServerTrouble>()));
      });

      test('a merge answer of another shape is a rejection', () async {
        final repo = server((_) => (200, {'unexpected': true}));
        await expectLater(
          repo.send(merge),
          throwsA(
            isA<RejectedOp>().having((e) => e.nameTaken, 'nameTaken', false),
          ),
        );
      });

      test('a merge the database refuses otherwise is a rejection', () async {
        final repo = server(
          (_) => (400, {'code': '22023', 'message': 'not open'}),
        );
        await expectLater(repo.send(merge), throwsA(isA<RejectedOp>()));
        expect(sent, hasLength(1));
      });

      test('an undone merge brings both rows back', () async {
        final kept = Item.fromJson(row('keep'));
        final merged = Item.fromJson(row('other'));
        final repo = server(
          (_) => (200, {'kept': row('keep'), 'merged': row('other')}),
        );
        final rows = await repo.send(
          UnmergeItems('keep', mergeId: 'merge-1', kept: kept, merged: merged),
        );
        expect(route(sent.single), 'POST /rest/v1/rpc/unmerge_items');
        expect(params(sent.single), {'p_merge': 'merge-1'});
        expect(rows.keys, unorderedEquals(['keep', 'other']));
        expect(rows['other']!.id, 'other');
      });

      test('an add sends every field of the item', () async {
        final repo = server((_) => (200, [row('i1')]));
        await repo.send(
          AddItem(
            Item(
              id: 'i1',
              name: 'Brot',
              quantity: '1',
              brand: 'Harry',
              properties: 'Vollkorn',
              categoryId: 'c1',
              storeId: 's1',
              sortKey: 1.5,
              status: ItemStatus.active,
              createdAt: at,
              updatedAt: at,
            ),
            noStore: true,
          ),
        );
        expect(route(sent.single), 'POST /rest/v1/rpc/put_item');
        expect(params(sent.single), {
          'p_id': 'i1',
          'p_household': 'household',
          'p_name': 'Brot',
          'p_quantity': '1',
          'p_brand': 'Harry',
          'p_properties': 'Vollkorn',
          'p_category': 'c1',
          'p_store': 's1',
          'p_sort_key': 1.5,
          'p_status': 'active',
          'p_no_store': true,
        });
      });
    });

    group('a dictated sentence', () {
      test(
        'a named list has its own entries and an exact destination',
        () async {
          final repo = server(
            (_) => (
              200,
              {
                'items': <Object?>[],
                'destination': {
                  'scope': 'trip-scope',
                  'id': 'trip-list',
                  'items': [
                    {'name': 'Kohle', 'quantity': null, 'storeId': 'shop'},
                  ],
                },
              },
            ),
          );
          final split = await repo.splitSpoken(
            'Kohle zur Hütte',
            SpokenLanguage.de,
          );
          expect(split.destination, (scope: 'trip-scope', id: 'trip-list'));
          expect(split.entries.single.name, 'Kohle');
          expect(split.entries.single.storeId, 'shop');
        },
      );

      test(
        'an unresolved or malformed destination cannot add to the open list',
        () async {
          for (final result in <Map<String, Object?>>[
            {'outcome': 'needs_list'},
            {
              'destination': {'id': 'missing-scope'},
            },
          ]) {
            final repo = server(
              (_) => (
                200,
                {
                  ...result,
                  'items': [
                    {'name': 'Parfüm', 'quantity': null},
                  ],
                },
              ),
            );
            await expectLater(
              repo.splitSpoken('Parfüm zu Geschenke', SpokenLanguage.de),
              throwsA(isA<SpokenListUnavailable>()),
            );
          }
        },
      );

      test('splits into the entries the voice endpoint found', () async {
        final repo = server(
          (_) => (
            200,
            {
              'items': [
                {'name': 'Milch', 'quantity': '2 l'},
                {'name': 'Brot', 'quantity': null},
                {'quantity': '3'},
              ],
            },
          ),
        );
        final (:entries, :truncated, destination: _) = await repo.splitSpoken(
          'zwei Liter Milch und Brot',
          SpokenLanguage.de,
        );
        expect(route(sent.single), 'POST /functions/v1/voice');
        expect(params(sent.single), {
          'text': 'zwei Liter Milch und Brot',
          'mode': 'parse',
          'split': true,
          'household': 'household',
          'lang': 'de',
        });
        expect(
          [for (final e in entries) (e.name, e.quantity)],
          [('Milch', '2 l'), ('Brot', null)],
        );
        expect(truncated, isFalse);
      });

      test('with nothing to add is empty', () async {
        for (final (status, body) in <(int, Object)>[
          (200, {'items': null}),
          (422, {'error': 'nothing'}),
        ]) {
          final (:entries, :truncated, destination: _) = await server(
            (_) => (status, body),
          ).splitSpoken('ähm', SpokenLanguage.de);
          expect(entries, isEmpty, reason: '$status');
          expect(truncated, isFalse, reason: '$status');
        }
      });

      test('fails when the endpoint does', () async {
        await expectLater(
          server((_) => (500, {'error': 'boom'}))
              .splitSpoken('Milch', SpokenLanguage.de),
          throwsA(isA<ServerTrouble>()),
        );
        await expectLater(
          server((_) => (400, {'error': 'bad'}))
              .splitSpoken('Milch', SpokenLanguage.de),
          throwsA(isA<FunctionException>()),
        );
      });
    });
  });
}
