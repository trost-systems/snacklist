import 'dart:convert';
import 'dart:math';

import 'package:family_groceries/list/list_cache.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/list/pricing.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fake_repository.dart';
import 'memory_cache.dart';

const _id = 'item-1';
const _other = 'item-2';
const _actor = 'user-a';
final _at = DateTime.utc(2026);
Item _row(String id) => Item(
  id: id,
  name: id,
  status: ItemStatus.active,
  createdAt: _at,
  updatedAt: _at,
  quantity: '2',
  listId: 'list-1',
  categoryId: 'other',
  sortKey: id == _other ? 2048 : 1024,
);

final itemOps = <ItemOp>[
  AddItem(_row(_id), separate: true, noStore: true, autoCategory: true),
  SetStatus(_id, ItemStatus.bought, _at, storeId: 'store-1'),
  const EditItem(
    _id,
    ItemChanges(quantity: SetTo('7'), brand: SetTo(null)),
    keyBefore: 'key-1',
  ),
  const MoveItem(_id, categoryId: 'produce', storeId: 'store-1'),
  const PlaceItem(
    _id,
    anchorId: _other,
    edge: Edge.after,
    categoryId: 'other',
    storeId: null,
    sortKey: 3072,
  ),
  const DeleteItem(_id),
  const MoveToList(_id, listId: 'list-2'),
  ClaimItem(_id, userId: _actor, at: _at, quantity: '1'),
  const UnclaimItem(_id, userId: _actor),
  DeclineShop(_id, _at),
  SetPrice(
    _id,
    price: Price(
      unitMicros: 1250000,
      basis: PriceBasis.unit,
      per: PricePer.kg,
      currency: 'EUR',
      pricedAt: _at,
    ),
    quantity: const SetTo('5'),
    restored: true,
  ),
  const MergeItems(
    _id,
    mergeId: 'merge-1',
    otherId: _other,
    quantity: '4',
    brand: null,
    properties: null,
  ),
  UnmergeItems(_id, mergeId: 'merge-1', kept: _row(_id), merged: _row(_other)),
];

enum Replay() {
  duplicate,
  restart,
  rejection,
  concurrent,
}

// Every consumer checks the actual operations it exercises. The sealed
// switch below also makes a new production subtype a compile-time error.
enum _Kind() {
  add,
  status,
  edit,
  move,
  place,
  delete,
  list,
  claim,
  unclaim,
  decline,
  price,
  merge,
  unmerge,
}

_Kind _kind(ItemOp op) => switch (op) {
  AddItem() => _Kind.add,
  SetStatus() => _Kind.status,
  EditItem() => _Kind.edit,
  MoveItem() => _Kind.move,
  PlaceItem() => _Kind.place,
  DeleteItem() => _Kind.delete,
  MoveToList() => _Kind.list,
  ClaimItem() => _Kind.claim,
  UnclaimItem() => _Kind.unclaim,
  DeclineShop() => _Kind.decline,
  SetPrice() => _Kind.price,
  MergeItems() => _Kind.merge,
  UnmergeItems() => _Kind.unmerge,
};

void checkCoverage(Iterable<ItemOp> ops, String dimension) {
  final missing = _Kind.values.toSet().difference(ops.map(_kind).toSet());
  if (missing.isNotEmpty) {
    fail('Missing ItemOp coverage for $dimension: $missing');
  }
}

// Legacy writes like DeclineShop have no UI entry point. Append them at
// the same state boundary as _enqueue, letting onChange save the outbox.
class _Session(FakeRepository super._repo, MemoryListCache super._cache)
    extends ListCubit {
  this : super(userId: _actor, grace: Duration.zero, clock: () => _at);
  void queue(ItemOp op) =>
      emit(state.copyWith(pending: [...state.pending, op]));
}

// Inspect the decoded fields independently of ItemOp.toJson. Comparing
// only the wire maps would miss a field silently dropped by the writer.
List<Object?> _fields(ItemOp op) => [
  _kind(op),
  op.itemId,
  ...switch (op) {
    AddItem() => [
      op.item.toJson(),
      op.restored,
      op.noStore,
      op.deviceParsed,
      op.autoCategory,
      op.separate,
    ],
    SetStatus() => [op.status, op.at, op.storeId],
    EditItem() => [op.changes, op.keyBefore, op.deviceParsed],
    MoveItem() => [op.categoryId, op.storeId],
    PlaceItem() => [
      op.anchorId,
      op.edge,
      op.categoryId,
      op.storeId,
      op.sortKey,
    ],
    DeleteItem() => const <Object?>[],
    MoveToList() => [op.listId],
    ClaimItem() => [op.userId, op.quantity, op.at],
    UnclaimItem() => [op.userId],
    DeclineShop() => [op.at],
    SetPrice() => [
      op.price?.toColumns(),
      op.quantity?.value,
      op.quantity != null,
      op.restored,
    ],
    MergeItems() => [
      op.mergeId,
      op.otherId,
      op.quantity,
      op.brand,
      op.properties,
    ],
    UnmergeItems() => [op.mergeId, op.kept.toJson(), op.merged.toJson()],
  },
];

Map<String, Map<String, Object?>> _rows(Map<String, Item> rows) =>
    rows.map((id, row) => MapEntry(id, row.toJson()));

void _expectIntent(ListState state, ItemOp op) {
  final rows = state.allItems;
  final row = rows[_id];
  final claims = state.claims[_id];
  final applied = switch (op) {
    AddItem() => row?.quantity == '2',
    SetStatus() =>
      row?.status == ItemStatus.bought && row?.storeId == 'store-1',
    EditItem() => row?.quantity == '7',
    MoveItem() => row?.categoryId == 'produce' && row?.storeId == 'store-1',
    PlaceItem() => row?.sortKey == 3072,
    DeleteItem() => row == null,
    MoveToList() => row?.listId == 'list-2',
    ClaimItem() =>
      claims?.single.userId == _actor && claims?.single.quantity == '1',
    UnclaimItem() => claims == null,
    DeclineShop() => row?.quantity == '2', // No item mutation.
    SetPrice() => row?.quantity == '5',
    MergeItems() => row?.quantity == '4' && !rows.containsKey(_other),
    UnmergeItems() => row?.quantity == '2' && rows[_other]?.quantity == '2',
  };
  expect(applied, isTrue, reason: '${op.runtimeType} on ${_rows(rows)}');
}

Future<ItemOp> exercise(ItemOp op, Replay mode, {Random? random}) async {
  final repo = FakeRepository()
    ..me = _actor
    ..members = const [
      Member(id: _actor, displayName: _actor),
      Member(id: 'user-b', displayName: 'user-b'),
    ]
    ..lists = const [
      HouseholdList(id: 'list-1', name: 'list-1', position: 1),
      HouseholdList(id: 'list-2', name: 'list-2', position: 2),
    ];
  for (final id in [_id, _other, 'item-3']) {
    if (id != _id || op is! AddItem) {
      repo.rows[id] = _row(id);
    }
  }
  if (op is UnclaimItem) {
    repo.remoteClaim(_id, userId: _actor, quantity: '1');
  }
  if (op is UnmergeItems) {
    await repo.send(itemOps.whereType<MergeItems>().single);
    repo.sent.clear();
  }
  final claimsBefore = Map.of(repo.claims);
  var cache = MemoryListCache();
  var session = _Session(repo, cache)..start();
  addTearDown(() => session.close());
  await pumpEventQueue();
  repo.online = false;
  session.queue(op);
  _expectIntent(session.state, op);
  // A later independent write must still drain after a refusal.
  final extra = random?.nextInt(4);
  final tail = <EditItem>[
    if (mode == Replay.rejection)
      const EditItem('item-3', ItemChanges(quantity: SetTo('8'))),
    if (random != null && extra != null)
      for (var i = 0; i <= extra; i++)
        EditItem(
          'item-3',
          ItemChanges(quantity: SetTo('${10 + random.nextInt(90)}')),
        ),
  ]..forEach(session.queue);
  await session.retry();
  final queue = [op, ...tail];
  final expected = queue.map(_fields).toList();
  final optimistic = _rows(session.state.allItems);
  final restarts = random != null
      ? 1 + random.nextInt(3)
      : mode == Replay.restart
      ? 1
      : 0;
  for (var i = 0; i < restarts; i++) {
    await session.close();
    final bytes = cache.saved!.encode();
    cache = MemoryListCache(
      ListSnapshot.fromJson(jsonDecode(bytes) as Map<String, Object?>),
    );
    session = _Session(repo, cache)..start();
    await pumpEventQueue();
    expect(session.state.pending.map(_fields), expected);
    expect(_rows(session.state.allItems), optimistic);
    _expectIntent(session.state, op);
  }
  repo.online = true;
  final race = mode == Replay.concurrent || (random?.nextBool() ?? false);
  if (race) {
    repo.me = 'user-b';
    if (op is AddItem) {
      await repo.send(AddItem(_row(_id)));
    }
    await repo.send(const EditItem(_id, ItemChanges(name: 'item-remote')));
    repo.me = _actor;
    repo.sent.clear();
    repo.emitItem!(repo.rows[_id]!);
    await pumpEventQueue();
    expect(session.state.pending, isNotEmpty);
    if (op is! DeleteItem) {
      expect(session.state.allItems[_id]?.name, 'item-remote');
    }
    _expectIntent(session.state, op);
  }
  final before = _rows(repo.rows);
  final refused = mode == Replay.rejection;
  final errors = <Rejected>[];
  session.rejections.listen(errors.add);
  final attempts = <ItemOp>[];
  repo
    ..beforeSend = attempts.add
    ..reject = refused;
  final duplicate =
      mode == Replay.duplicate || (!refused && (random?.nextBool() ?? false));
  if (duplicate) {
    // Commit without delivering the answer. Reconnect sees the server
    // echo while the same operation is still at the head of the queue.
    await repo.send(op);
    expect(session.state.pending.map(_fields), queue.map(_fields));
    expect(attempts, hasLength(1));
  }
  final once = _rows(repo.rows);
  final claimsOnce = repo.claims.map(
    (key, claim) => MapEntry(key, claim.toJson()),
  );
  await session.retry();
  await pumpEventQueue();
  expect(attempts.map(_fields), [if (duplicate) _fields(op), ...expected]);
  expect(errors, hasLength(refused ? 1 : 0));
  expect(session.state.pending, isEmpty);
  expect(cache.saved!.pending, isEmpty);
  expect(session.state.trouble, isNull);
  expect(_rows(session.state.allItems), _rows(repo.rows));
  if (tail.isNotEmpty) {
    expect(repo.rows['item-3']?.quantity, tail.last.changes.quantity?.value);
  }
  if (refused) {
    expect(_rows(repo.rows)..remove('item-3'), before..remove('item-3'));
    expect(session.state.claimRows, claimsBefore);
  } else {
    _expectIntent(session.state, op);
    if (race && op is! DeleteItem) {
      expect(repo.rows[_id]?.name, 'item-remote');
    }
    if (duplicate) {
      // The fake stamps updates even when a PATCH writes the same values.
      Map<String, Object?> content(Map<String, Map<String, Object?>> rows) => {
        for (final entry in rows.entries)
          if (entry.key != 'item-3')
            entry.key: Map.of(entry.value)..remove('updated_at'),
      };
      expect(content(_rows(repo.rows)), content(once));
      expect(
        repo.claims.map((key, claim) => MapEntry(key, claim.toJson())),
        claimsOnce,
      );
    }
  }
  if (tail.isEmpty) {
    expect(repo.rows['item-3']?.toJson(), before['item-3']);
  }
  await session.resync();
  expect(session.state.claimRows, repo.claims);
  expect(_rows(session.state.allItems), _rows(repo.rows));
  return attempts.first;
}
