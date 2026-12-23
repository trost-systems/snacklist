import 'dart:async';

import 'package:family_groceries/list/add_sheet/suggestion.dart';
import 'package:family_groceries/list/catalog/household_index.dart';
import 'package:family_groceries/list/dictation.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/list/retailer.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

enum ConnectionStatus() {
  connecting,
  online,
  offline,
}

/// The list's only door to the backend. Errors from [send] other than a
/// [RejectedOp] are treated as transient and retried: a [ServerTrouble]
/// when the server answered, anything else when it could not be reached.
abstract interface class ListRepository() {
  Future<Catalog> fetchCatalog();

  /// Active items plus the most recently bought ones ("Zuletzt verwendet"),
  /// of every list of the household.
  Future<List<Item>> fetchItems();

  /// The household's "Ich bringe" claims (job 169b L).
  Future<List<Claim>> fetchClaims();

  /// Adds the list [id] after the others; the same id again is the same
  /// list (`create_list`).
  Future<void> createList(String id, String name);

  Future<void> renameList(String id, String name);

  /// Its items go with it. Refused for the household's last list.
  Future<void> deleteList(String id);

  /// Moves the list to [position], 0 for the first.
  Future<void> moveList(String id, int position);

  /// What the household buys again and again, best first, without what is
  /// on the list now.
  Future<List<Usual>> fetchUsuals();

  /// What public.suggest_entries reads of the household, for the add
  /// sheet's rows ranked on the device (job 274); null when the answer is
  /// malformed.
  Future<HouseholdIndex?> fetchSuggestIndex();

  /// Switches the household's order to [mode] (`set_order_mode`, job 352)
  /// and answers the mode now in force.
  Future<OrderMode> setOrderMode(OrderMode mode);

  /// Applies [op] on the server and returns the rows it touched, by id: the
  /// resulting row, or null when the item no longer exists. One row for most
  /// ops; a merge and its undo answer for both items.
  Future<Map<String, Item?>> send(ItemOp op);

  Future<void> renameCategory(String id, String name);

  /// Appends the category to the route and to every store layout.
  Future<void> createCategory(String name);

  /// [ids] is every category, in the new route order.
  Future<void> reorderCategories(List<String> ids);

  /// [ids] is every store, in the new order.
  Future<void> reorderStores(List<String> ids);

  /// The household's currency, an ISO 4217 code (job 190).
  Future<void> setCurrency(String code);

  /// The id of the household's store named [name] (any case or spacing),
  /// created after the others when there is none.
  Future<String> addStore(String name);

  Future<void> renameStore(String id, String name);

  /// Its items fall back to no store.
  Future<void> deleteStore(String id);

  /// The chains whose name or alias matches the store name [name], those
  /// of [country] first (`public.match_retailers`, job 313): at most five,
  /// exact matches before prefixes. Throws when the server can't be
  /// reached.
  Future<List<RetailerMatch>> matchRetailers(String name, String country);

  /// The registry's chains by name, of [country] only when given (the
  /// chain picker). Throws when the server can't be reached.
  Future<List<Retailer>> listRetailers({String? country});

  /// Links the store to [retailer] with its [app] (an android package of
  /// the chain's apps, none for the default), or with none unlinks it; the
  /// store counts as answered either way (`public.answer_store_retailer`).
  Future<void> answerStoreRetailer(
    String storeId,
    Retailer? retailer, {
    String? app,
  });

  /// The household's stores to ask „Ist das …?“ about once, each with the
  /// chains with an app its name matches exactly, those of [country]
  /// first (`public.retailer_questions`). Throws when the server can't be
  /// reached.
  Future<List<StoreQuestion>> retailerQuestions(String country);

  /// Splits one typed entry into its fields with the server's parser.
  /// Throws when the server can't be reached.
  Future<ParsedEntry> parse(String text);

  /// The add sheet's rows for one typed entry, the parsed entry first
  /// (`public.suggest_entries`). Throws when the server can't be reached.
  Future<List<Suggestion>> suggest(String text);

  /// Moves the category's items to [reassignTo], by default the fallback.
  Future<void> deleteCategory(String id, {String? reassignTo});

  /// [orderedIds] is every category in the store's walking order.
  Future<void> setStoreLayout(
    String storeId,
    List<String> orderedIds,
    Set<String> hiddenIds,
  );

  /// Splits a sentence dictated in [language] into entries with the server's
  /// splitter for it (the voice endpoint Siri uses), brand and details split
  /// off as for a typed add; empty when it found nothing. `truncated`: it heard
  /// more than the 30 items one sentence takes, and only those came back.
  Future<SpokenSplit> splitSpoken(String text, SpokenLanguage language);

  /// Live changes for the household; returns a function that unsubscribes.
  /// [onItemDeleted] gets the delete's commit time. A new or changed list of
  /// the household comes as [onCatalogChanged]; a list's delete as
  /// [onListDeleted] with its id, any household's (deletes can't be
  /// filtered).
  Future<void> Function() watch({
    required void Function(Item item) onItem,
    required void Function(String id, DateTime at) onItemDeleted,
    required void Function(Claim claim) onClaim,
    required void Function(String id) onClaimDeleted,
    required void Function() onCatalogChanged,
    required void Function(String id) onListDeleted,
    required void Function(ConnectionStatus status) onStatus,
  });

  /// The device's network was down: the realtime socket may have died with
  /// it, unnoticed until a heartbeat goes unanswered (25 to 50 s). Closes it
  /// as a missed heartbeat does; the client opens a new one and every
  /// channel joins again, which [watch]'s `onStatus` tells.
  void renewRealtime();
}

/// An explicitly named list. The id can differ from its storage scope.
typedef SpokenDestination = ({String scope, String id});

/// Keep a refused or unresolved destination out of the open list's queue.
final class const SpokenListUnavailable() implements Exception;

typedef SpokenSplit = ({
  List<ParsedEntry> entries,
  bool truncated,
  SpokenDestination? destination,
});

/// The server refused a write (constraint, policy); retrying will not help.
final class const RejectedOp(
  final String message, {

  /// A category, store or (renamed) open item with that name already
  /// exists.
  final bool nameTaken = false,
}) implements Exception {
  @override
  String toString() => 'RejectedOp($message)';
}

/// The server answered, but with an error a retry may fix: it is
/// overloaded, restarting or lost its database, or the token lapsed in
/// flight. The app is not offline then, and the change is not refused.
final class const ServerTrouble(final String message) implements Exception {
  @override
  String toString() => 'ServerTrouble($message)';
}

/// Whether [e] is the server's trouble rather than a refusal of this
/// request: a JWT (PGRST3xx) or database connection (PGRST0xx) error, a
/// status (the code when the body is no PostgREST error) of 5xx or of a
/// gateway that did not look at the request (401 for the session or key,
/// 408, 429), or a transient SQLSTATE: connection (08), serialization
/// (40001), deadlock (40P01), resources (53), operator intervention such as
/// a statement timeout (57), system (58) or internal (XX).
bool _isTrouble(PostgrestException e) {
  final code = e.code ?? '';
  if (code.length == 3) {
    return code.startsWith('5') || const ['401', '408', '429'].contains(code);
  }
  return code.startsWith('PGRST0') ||
      code.startsWith('PGRST3') ||
      (code.length == 5 &&
          (const ['08', '53', '57', '58', 'XX'].any(code.startsWith) ||
              code == '40001' ||
              code == '40P01'));
}

/// Runs a read; the server's trouble comes out as a [ServerTrouble].
Future<T> _answered<T>(Future<T> Function() read) async {
  try {
    return await read();
  } on PostgrestException catch (e) {
    if (_isTrouble(e)) {
      throw ServerTrouble(e.message);
    }
    rethrow;
  }
}

/// Sends [request] once: a PostgREST builder sends it again on every await.
Future<T> _sent<T>(Future<T> request) async => await request;

/// Runs a write; a PostgREST answer means the database refused it, unless it
/// is the server's trouble (a [ServerTrouble]), which a retry may get past.
Future<T> _refusable<T>(Future<T> Function() write) async {
  try {
    return await write();
  } on PostgrestException catch (e) {
    if (_isTrouble(e)) {
      throw ServerTrouble(e.message);
    }
    throw RejectedOp(e.message, nameTaken: e.code == '23505');
  }
}

/// `categoryStore`, the flag `input-stable-rows` (job 272, ST1): a grocery
/// without a remembered store gets the household's usual store for its
/// category, in the suggested rows, the parse of an add typed on the device
/// and on the add. Off: the parameter is not
/// sent, and the server answers as before. `language`: the app's, whose
/// catalog words `suggest_entries` offers (job 470); German is the
/// server's default and not sent.
class SupabaseListRepository(
  final SupabaseClient _client,
  final String householdId, {
  bool Function() independent = _off,
  bool Function() categoryStore = _off,
  String Function() language = _german,
}) implements ListRepository {
  static bool _off() => false;

  static String _german() => 'de';

  final _independent = independent;
  final _categoryStore = categoryStore;
  final _language = language;

  static const _itemColumns =
      'id, name, quantity, brand, properties, category_id, store_id, '
      'sort_key, status, created_at, updated_at, bought_at, bought_by, '
      'added_by, categorized_via, canonical_key, list_id, '
      'price_unit_micros, price_basis, price_per, price_currency, priced_at';

  static const _storeColumns =
      'id, name, sort_order, seed_key, retailer_app, retailer_answered, '
      'retailer:retailers(chain, country, name, apps)';

  @override
  Future<Catalog> fetchCatalog() => _answered(() async {
    // Independent lists have a single walking order per store. There is
    // no category picker or layout to populate, even on a cold start.
    final independent = _independent();
    final categories = independent
        ? Future.value(const <Map<String, dynamic>>[])
        : _sent(
            _client.rest
                .from('categories')
                .select('id, name, sort_order, seed_key')
                .eq('household_id', householdId)
                .order('sort_order', ascending: true),
          );
    final stores = _sent(
      _client.rest
          .from('stores')
          .select(_storeColumns)
          .eq('household_id', householdId)
          .order('sort_order', ascending: true),
    );
    final layout = independent
        ? Future.value(const <Map<String, dynamic>>[])
        : _sent(
            _client.rest
                .from('store_category_order')
                .select('store_id, category_id, sort_order, hidden')
                .eq('household_id', householdId),
          );
    // Names and roles of this household's members only (job 169b): a
    // user in a club next to their family loads the family's members.
    final members = _sent(
      _client
          .rpc<List<dynamic>>(
            'household_members_of',
            params: {'p_household': householdId},
          )
          .then((rows) => rows.whereType<Map<String, dynamic>>().toList()),
    );
    final lists = _sent(
      _client.rest
          .from('lists')
          .select('id, name, position, seed_key')
          .eq('household_id', householdId)
          .order('position', ascending: true)
          .order('created_at', ascending: true),
    );
    // Not a record `.wait`: its ParallelWaitError would hide whether the
    // server answered. Future.wait throws the first error once all settled.
    final household = _sent(
      _client.rest.from('households').select('currency').eq('id', householdId),
    );
    await Future.wait([categories, stores, layout, members, lists, household]);
    return Catalog(
      categories: (await categories).map(Category.fromJson).toList(),
      stores: (await stores).map(Store.fromJson).toList(),
      layout: (await layout).map(StoreCategory.fromJson).toList(),
      members: [
        for (final row in await members)
          if (row case {'user_id': final String id})
            Member(
              id: id,
              displayName: switch (row['display_name']) {
                final String name => name,
                _ => '',
              },
              role: row['role'] as String?,
            ),
      ],
      lists: (await lists).map(HouseholdList.fromJson).toList(),
      currency: switch ((await household).firstOrNull?['currency']) {
        final String code => code,
        _ => defaultCurrency,
      },
    );
  });

  @override
  Future<List<Claim>> fetchClaims() => _answered(() async {
    final rows = await _client.rest
        .from('item_claims')
        .select('id, item_id, user_id, quantity, created_at')
        .eq('household_id', householdId);
    return rows.map(Claim.fromJson).toList();
  });

  @override
  Future<void> createList(String id, String name) => _refusable(
    () => _client.rpc<void>(
      'create_list',
      params: {'p_household': householdId, 'p_name': name, 'p_id': id},
    ),
  );

  @override
  Future<void> renameList(String id, String name) => _refusable(
    () => _client.rpc<void>(
      'rename_list',
      params: {'p_list': id, 'p_name': name},
    ),
  );

  @override
  Future<void> deleteList(String id) => _refusable(
    () => _client.rpc<void>('delete_list', params: {'p_list': id}),
  );

  @override
  Future<void> moveList(String id, int position) => _refusable(
    () => _client.rpc<void>(
      'move_list',
      params: {'p_list': id, 'p_position': position},
    ),
  );

  @override
  Future<void> renameCategory(String id, String name) => _refusable(
    () => _client.rest.from('categories').update({'name': name}).eq('id', id),
  );

  @override
  Future<void> createCategory(String name) => _refusable(
    () => _client.rpc<void>(
      'create_category',
      params: {'p_household': householdId, 'p_name': name},
    ),
  );

  @override
  Future<void> reorderCategories(List<String> ids) => _refusable(
    () => _client.rpc<void>(
      'reorder_categories',
      params: {'p_household': householdId, 'p_ids': ids},
    ),
  );

  @override
  Future<void> setCurrency(String code) => _refusable(
    () => _client.rest
        .from('households')
        .update({'currency': code})
        .eq('id', householdId),
  );

  @override
  Future<void> reorderStores(List<String> ids) => _refusable(
    () => _client.rpc<void>(
      'reorder_stores',
      params: {'p_household': householdId, 'p_ids': ids},
    ),
  );

  @override
  Future<String> addStore(String name) => _refusable(
    () => _client.rpc<String>(
      'add_store',
      params: {'p_household': householdId, 'p_name': name},
    ),
  );

  @override
  Future<void> renameStore(String id, String name) => _refusable(
    () => _client.rpc<void>(
      'rename_store',
      params: {'p_store': id, 'p_name': name},
    ),
  );

  @override
  Future<void> deleteStore(String id) => _refusable(
    () => _client.rpc<void>('delete_store', params: {'p_store': id}),
  );

  @override
  Future<List<RetailerMatch>> matchRetailers(String name, String country) =>
      _answered(() async {
        final rows = await _client.rpc<List<dynamic>>(
          'match_retailers',
          params: {'p_name': name, 'p_country': country},
        );
        return [
          for (final row in rows.whereType<Map<String, dynamic>>())
            RetailerMatch.fromJson(row),
        ];
      });

  @override
  Future<List<Retailer>> listRetailers({String? country}) =>
      _answered(() async {
        var query = _client.rest
            .from('retailers')
            .select('chain, country, name, apps');
        if (country != null) {
          query = query.eq('country', country);
        }
        final rows = await query
            .order('name', ascending: true)
            .order('country', ascending: true);
        return rows.map(Retailer.fromJson).toList();
      });

  @override
  Future<void> answerStoreRetailer(
    String storeId,
    Retailer? retailer, {
    String? app,
  }) => _refusable(
    () => _client.rpc<void>(
      'answer_store_retailer',
      params: {
        'p_store': storeId,
        'p_chain': retailer?.chain,
        'p_country': retailer?.country,
        'p_app': retailer == null ? null : app,
      },
    ),
  );

  @override
  Future<List<StoreQuestion>> retailerQuestions(String country) =>
      _answered(() async {
        final rows = await _client.rpc<List<dynamic>>(
          'retailer_questions',
          params: {'p_household': householdId, 'p_country': country},
        );
        return StoreQuestion.group(
          rows.whereType<Map<String, dynamic>>().toList(),
        );
      });

  @override
  Future<ParsedEntry> parse(String text) => _answered(() async {
    final Object? result = await _client.rpc<dynamic>(
      'parse_item',
      params: {
        'p_household': householdId,
        'p_text': text,
        if (!_independent() && _categoryStore()) 'p_category_store': true,
      },
    );
    return ParsedEntry.fromJson(_singleRow(result)!);
  });

  @override
  Future<List<Suggestion>> suggest(String text) async {
    final rows = await _client.rpc<List<dynamic>>(
      'suggest_entries',
      params: {
        'p_household': householdId,
        'p_text': text,
        if (!_independent() && _categoryStore()) 'p_category_store': true,
        if (_language() case final language when language != 'de')
          'p_lang': language,
      },
    );
    return [
      for (final row in rows) Suggestion.fromJson(row as Map<String, Object?>),
    ];
  }

  @override
  Future<void> deleteCategory(String id, {String? reassignTo}) => _refusable(
    () => _client.rpc<void>(
      'delete_category',
      params: {'p_category': id, 'p_reassign_to': reassignTo},
    ),
  );

  @override
  Future<void> setStoreLayout(
    String storeId,
    List<String> orderedIds,
    Set<String> hiddenIds,
  ) => _refusable(
    () => _client.rpc<void>(
      'set_store_layout',
      params: {
        'p_store': storeId,
        'p_categories': orderedIds,
        'p_hidden': hiddenIds.toList(),
      },
    ),
  );

  @override
  Future<List<Item>> fetchItems() => _answered(() async {
    final results = await Future.wait([
      _client.rest
          .from('items')
          .select(_itemColumns)
          .eq('household_id', householdId)
          .eq('status', 'active'),
      _client.rest
          .from('items')
          .select(_itemColumns)
          .eq('household_id', householdId)
          .eq('status', 'bought')
          .order('bought_at', ascending: false)
          .limit(50),
    ]);
    return [for (final rows in results) ...rows.map(Item.fromJson)];
  });

  @override
  Future<List<Usual>> fetchUsuals() async {
    final rows = await _client.rpc<List<dynamic>>(
      'suggest_items',
      params: {'p_household': householdId, 'p_prefix': '', 'p_limit': 200},
    );
    return [
      for (final row in rows) Usual.fromJson(row as Map<String, Object?>),
    ];
  }

  @override
  Future<HouseholdIndex?> fetchSuggestIndex() async => HouseholdIndex.fromJson(
    await _client.rpc<Object?>(
      'suggest_index',
      params: {'p_household': householdId},
    ),
  );

  @override
  Future<OrderMode> setOrderMode(OrderMode mode) async {
    final answer = await _client.rpc<Object?>(
      'set_order_mode',
      params: {'p_household': householdId, 'p_mode': mode.name},
    );
    return switch (OrderMode.values.asNameMap()[answer]) {
      final mode? => mode,
      null => throw FormatException(
        'set_order_mode: unexpected answer',
        answer,
      ),
    };
  }

  @override
  Future<Map<String, Item?>> send(ItemOp op) async => switch (op) {
    MergeItems(:final mergeId, :final otherId) => await _merge(
      'merge_items',
      {'p_merge': mergeId, 'p_keep': op.itemId, 'p_other': otherId},
      kept: op.itemId,
      merged: otherId,
    ),
    UnmergeItems(:final mergeId, :final merged) => await _merge(
      'unmerge_items',
      {'p_merge': mergeId},
      kept: op.itemId,
      merged: merged.id,
    ),
    AddItem() => await _add(op),
    DeclineShop() => await _decline(op),
    _ => {op.itemId: await _sendOne(op)},
  };

  /// `decline_shop` changes no row. A refusal (the item gone, a backend
  /// without the function) leaves nothing the user could do: done too.
  Future<Map<String, Item?>> _decline(DeclineShop op) async {
    try {
      await _client.rpc<void>(
        'decline_shop',
        params: {'p_item': op.itemId, 'p_at': op.at.toUtc().toIso8601String()},
      );
    } on PostgrestException catch (e) {
      if (_isTrouble(e)) {
        throw ServerTrouble(e.message);
      }
    }
    return const {};
  }

  /// `put_item` answers with the row the add is: its own, or the open item
  /// that was already on the list (then this id is gone, answered as null).
  /// No row: the id is taken by a row this user cannot see.
  Future<Map<String, Item?>> _add(AddItem op) => _refusable(() async {
    final AddItem(:noStore, :deviceParsed, :autoCategory, :separate) = op;
    final item = deviceParsed
        ? (await parse(op.item.name)).onto(op.item, noStore: noStore)
        : op.item;
    final params = <String, Object?>{
      'p_id': item.id,
      'p_household': householdId,
      'p_name': item.name,
      'p_quantity': item.quantity,
      'p_brand': item.brand,
      'p_properties': item.properties,
      // None given: the server classifies the item.
      'p_category': autoCategory ? null : item.categoryId,
      // Job 470: the device's guess, which the server keeps for a word
      // it does not know instead of filing it under Sonstiges.
      if (autoCategory) 'p_category_guess': ?item.categoryId,
      // None given: the server fills in the remembered store.
      'p_store': item.storeId,
      // A restored item keeps its place.
      'p_sort_key': item.sortKey,
      'p_status': item.status.name,
      'p_no_store': noStore,
      if (!_independent() && _categoryStore()) 'p_category_store': true,
      // Job 324: next to the same open item.
      if (separate) 'p_separate': true,
      // None (an add queued before lists): the household's first list.
      'p_list': ?item.listId,
    };
    Object? answer;
    try {
      answer = await _client.rpc<dynamic>('put_item', params: params);
    } on PostgrestException catch (e) {
      // A server without job 470's put_item knows no p_category_guess
      // (PGRST202): the add goes without it, as before.
      if (e.code != 'PGRST202' || !params.containsKey('p_category_guess')) {
        rethrow;
      }
      answer = await _client.rpc<dynamic>(
        'put_item',
        params: {...params}..remove('p_category_guess'),
      );
    }
    final row = _singleRow(answer);
    return switch (row == null ? null : Item.fromJson(row)) {
      null => {op.itemId: null},
      final own when own.id == op.itemId => {own.id: own},
      final kept => {op.itemId: null, kept.id: kept},
    };
  });

  /// `merge_items` and `unmerge_items` answer `{kept, merged}`, each the row
  /// or null. `P0002`: an item (or the merge, when it never landed) is gone;
  /// both items' current rows acknowledge the op.
  Future<Map<String, Item?>> _merge(
    String function,
    Map<String, Object?> params, {
    required String kept,
    required String merged,
  }) => _refusable(() async {
    try {
      final Object? result = await _client.rpc<dynamic>(
        function,
        params: params,
      );
      Item? row(Object? json) =>
          json is Map<String, Object?> ? Item.fromJson(json) : null;
      return switch (result) {
        {'kept': final k, 'merged': final m} => {kept: row(k), merged: row(m)},
        _ => throw const RejectedOp('unexpected answer'),
      };
    } on PostgrestException catch (e) {
      if (e.code == 'P0002') {
        // Not a record `.wait`: its ParallelWaitError would hide the
        // server's trouble, and the list would call itself offline.
        final rows = await Future.wait([_fetchItem(kept), _fetchItem(merged)]);
        return {kept: rows[0], merged: rows[1]};
      }
      rethrow;
    }
  });

  Future<Item?> _sendOne(ItemOp op) => _refusable(() async {
    final items = _client.rest.from('items');
    final List<Map<String, dynamic>> rows;
    switch (op) {
      case SetStatus(:final status, :final at, :final storeId):
        // set_item_status takes no store: the store goes first, so the
        // tick's event records the store it was ticked at.
        if (storeId != null) {
          await items.update({'store_id': storeId}).eq('id', op.itemId);
        }
        try {
          return await _rpcItem(op, 'set_item_status', {
            'p_item': op.itemId,
            'p_status': status.name,
            'p_ticked_at': at.toUtc().toIso8601String(),
          });
        } on PostgrestException catch (e) {
          // A store build can reach a backend whose deploy has not yet
          // added set_item_status: tick as builds before it did.
          if (e.code != 'PGRST202') {
            rethrow;
          }
        }
        rows = await items
            .update({'status': status.name, 'store_id': ?storeId})
            .eq('id', op.itemId)
            .select(_itemColumns);
      case EditItem(:final changes, :final deviceParsed):
        final sent = deviceParsed
            ? (await parse(changes.name!)).ontoRename(changes)
            : changes;
        rows = await items
            .update(sent.toColumns())
            .eq('id', op.itemId)
            .select(_itemColumns);
      case MoveItem(:final categoryId, :final storeId):
        return await _rpcItem(op, 'move_item', {
          'p_item': op.itemId,
          'p_store': storeId,
          'p_category': categoryId,
        });
      case PlaceItem(:final anchorId, :final edge):
        return await _rpcItem(op, 'place_item', {
          'p_item': op.itemId,
          'p_anchor': anchorId,
          'p_edge': edge.name,
        });
      case SetPrice():
        rows = await items
            .update(op.toColumns())
            .eq('id', op.itemId)
            .select(_itemColumns);
      case MoveToList(:final listId):
        rows = await items
            .update({'list_id': listId})
            .eq('id', op.itemId)
            .select(_itemColumns);
      case ClaimItem(:final quantity):
        await _client.rpc<void>(
          'claim_item',
          params: {'p_item': op.itemId, 'p_quantity': quantity},
        );
        return await _fetchItem(op.itemId);
      case UnclaimItem():
        await _client.rpc<void>('unclaim_item', params: {'p_item': op.itemId});
        return await _fetchItem(op.itemId);
      case DeleteItem():
        await items.delete().eq('id', op.itemId).select('id');
        return null;
      case AddItem() || MergeItems() || UnmergeItems() || DeclineShop():
        throw StateError('$op goes through send');
    }
    // No row back: the item is gone.
    return rows.isEmpty
        ? await _fetchItem(op.itemId)
        : Item.fromJson(rows.single);
  });

  /// An RPC that returns the item's row. `P0002`: the item or the anchor is
  /// gone; the item's current row (or null) acknowledges the op.
  Future<Item?> _rpcItem(
    ItemOp op,
    String function,
    Map<String, Object?> params,
  ) async {
    try {
      final Object? result = await _client.rpc<dynamic>(
        function,
        params: params,
      );
      final row = _singleRow(result);
      return row == null ? await _fetchItem(op.itemId) : Item.fromJson(row);
    } on PostgrestException catch (e) {
      if (e.code == 'P0002') {
        return await _fetchItem(op.itemId);
      }
      rethrow;
    }
  }

  /// A function returning one row answers with an object, a set-returning
  /// one with a list.
  static Map<String, Object?>? _singleRow(Object? result) => switch (result) {
    final Map<String, Object?> row => row,
    [final Map<String, Object?> row, ...] => row,
    _ => null,
  };

  @override
  Future<SpokenSplit> splitSpoken(String text, SpokenLanguage language) async {
    try {
      final response = await _client.functions.invoke(
        'voice',
        // The shown household, so stores and categories are this list's
        // (job 169b); without it the server parses for the default.
        body: {
          'text': text,
          'mode': 'parse',
          'split': true,
          'household': householdId,
          'lang': language.code,
        },
      );
      final SpokenDestination? destination;
      final List<Object?> items;
      switch (response.data) {
        case {'outcome': 'needs_list'}:
          throw const SpokenListUnavailable();
        case {
          'destination': {
            'scope': final String scope,
            'id': final String id,
            'items': final List<Object?> directed,
          },
        }:
          destination = (scope: scope, id: id);
          items = directed;
        case {'destination': _}:
          throw const SpokenListUnavailable();
        case {'items': final List<Object?> plain}:
          destination = null;
          items = plain;
        default:
          destination = null;
          items = const [];
      }
      final entries = [
        for (final item in items)
          if (item case {
            'name': final String name,
            'quantity': final String? quantity,
          })
            ParsedEntry(
              name: name,
              // A voice function from before job 111 answers without them.
              brand: item['brand'] as String?,
              properties: item['properties'] as String?,
              quantity: quantity,
              storeId: item['storeId'] as String?,
              // The server's category, so the row lands in it before the
              // insert trigger confirms (job 150); older functions omit it.
              categoryId: item['categoryId'] as String?,
            ),
      ];
      return (
        entries: entries,
        destination: destination,
        truncated: switch (response.data) {
          {'truncated': true} => true,
          _ => false,
        },
      );
    } on FunctionException catch (e) {
      if (e.status == 422) {
        return (
          entries: const <ParsedEntry>[],
          truncated: false,
          destination: null,
        );
      }
      if (e.status >= 500) {
        throw ServerTrouble('${e.status}');
      }
      rethrow;
    }
  }

  Future<Item?> _fetchItem(String id) async {
    final row = await _client.rest
        .from('items')
        .select(_itemColumns)
        .eq('id', id)
        .maybeSingle();
    return row == null ? null : Item.fromJson(row);
  }

  @override
  Future<void> Function() watch({
    required void Function(Item item) onItem,
    required void Function(String id, DateTime at) onItemDeleted,
    required void Function(Claim claim) onClaim,
    required void Function(String id) onClaimDeleted,
    required void Function() onCatalogChanged,
    required void Function(String id) onListDeleted,
    required void Function(ConnectionStatus status) onStatus,
  }) {
    final mine = PostgresChangeFilter(
      type: PostgresChangeFilterType.eq,
      column: 'household_id',
      value: householdId,
    );
    final channel = _client.channel('household:$householdId');
    final independent = _independent();
    for (final table in [
      if (!independent) 'categories',
      'stores',
      if (!independent) 'store_category_order',
      'lists',
    ]) {
      for (final event in [
        PostgresChangeEvent.insert,
        PostgresChangeEvent.update,
      ]) {
        channel.onPostgresChanges(
          event: event,
          schema: 'public',
          table: table,
          filter: mine,
          callback: (_) => onCatalogChanged(),
        );
      }
      // Delete events cannot be filtered; another household's only costs a
      // reload. A list's names its id, so the list reloads for its own only.
      channel.onPostgresChanges(
        event: PostgresChangeEvent.delete,
        schema: 'public',
        table: table,
        callback: table == 'lists'
            ? (p) => switch (p.oldRecord['id']) {
                final String id => onListDeleted(id),
                _ => null,
              }
            : (_) => onCatalogChanged(),
      );
    }
    // The household's currency (job 190).
    channel
        .onPostgresChanges(
          event: PostgresChangeEvent.update,
          schema: 'public',
          table: 'households',
          filter: PostgresChangeFilter(
            type: PostgresChangeFilterType.eq,
            column: 'id',
            value: householdId,
          ),
          callback: (_) => onCatalogChanged(),
        )
        .onPostgresChanges(
          event: PostgresChangeEvent.insert,
          schema: 'public',
          table: 'items',
          filter: mine,
          callback: (p) => onItem(Item.fromJson(p.newRecord)),
        )
        .onPostgresChanges(
          event: PostgresChangeEvent.update,
          schema: 'public',
          table: 'items',
          filter: mine,
          callback: (p) => onItem(Item.fromJson(p.newRecord)),
        )
        // Delete events cannot be filtered; unknown ids are ignored.
        .onPostgresChanges(
          event: PostgresChangeEvent.delete,
          schema: 'public',
          table: 'items',
          callback: (p) => switch (p.oldRecord['id']) {
            final String id => onItemDeleted(id, p.commitTimestamp),
            _ => null,
          },
        )
        .onPostgresChanges(
          event: PostgresChangeEvent.insert,
          schema: 'public',
          table: 'item_claims',
          filter: mine,
          callback: (p) => onClaim(Claim.fromJson(p.newRecord)),
        )
        .onPostgresChanges(
          event: PostgresChangeEvent.update,
          schema: 'public',
          table: 'item_claims',
          filter: mine,
          callback: (p) => onClaim(Claim.fromJson(p.newRecord)),
        )
        // Unfiltered like the items' deletes: the old record is the claim's
        // random id only; unknown ids are ignored.
        .onPostgresChanges(
          event: PostgresChangeEvent.delete,
          schema: 'public',
          table: 'item_claims',
          callback: (p) => switch (p.oldRecord['id']) {
            final String id => onClaimDeleted(id),
            _ => null,
          },
        )
        // The join is confirmed before the server's Postgres listener runs;
        // "Subscribed to PostgreSQL" says it does, and a resync then picks up
        // what changed in between. Errors arrive as channelError below.
        .onSystemEvents((payload) {
          final Object? system = payload;
          if (system case {'extension': 'postgres_changes', 'status': 'ok'}) {
            onStatus(ConnectionStatus.online);
          }
        })
        .subscribe(
          (status, _) => onStatus(switch (status) {
            RealtimeSubscribeStatus.subscribed => ConnectionStatus.online,
            RealtimeSubscribeStatus.channelError ||
            RealtimeSubscribeStatus.timedOut ||
            RealtimeSubscribeStatus.closed => ConnectionStatus.offline,
          }),
        );
    return () async {
      await _client.removeChannel(channel);
    };
  }

  @override
  void renewRealtime() {
    final socket = _client.realtime;
    if (socket.isConnected) {
      unawaited(socket.conn?.sink.close(1000, 'network changed'));
    }
  }
}
