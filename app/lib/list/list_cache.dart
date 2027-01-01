import 'dart:convert';

import 'package:family_groceries/list/catalog/household_index.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/list/store_done.dart';
import 'package:flutter/foundation.dart' show immutable;

typedef _Json = Map<String, Object?>;

/// What the list shows without the network: the server state as last
/// confirmed and the ops it has not acknowledged yet.
@immutable
class const ListSnapshot({
  required final Catalog catalog,
  required final List<Item> server,

  /// Oldest first, as queued.
  required final List<ItemOp> pending,
  final List<Usual> usuals = const [],

  /// The "Ich bringe" claims on the household's open items (job 169b L).
  final List<Claim> claims = const [],

  /// What the add sheet ranks with (job 274). Optional in the JSON, so a
  /// copy from before and an older app reading this one both work.
  final HouseholdIndex householdIndex = HouseholdIndex.empty,
}) {
  /// Upgrades an older snapshot first, so its queued ops survive an app
  /// update. Throws on a version newer than [version] (the app was
  /// downgraded) or one that cannot be upgraded.
  factory fromJson(Map<String, Object?> json) {
    final from = json['version'];
    if (from is! int || (from != version && !_upgrades.containsKey(from))) {
      throw FormatException('snapshot version', from);
    }
    var current = json;
    for (var v = from; v < version; v++) {
      current = _upgrades[v]!(current);
    }
    return ListSnapshot(
      catalog: Catalog.fromJson(current['catalog']! as _Json),
      server: [
        for (final row in current['server']! as List<Object?>)
          Item.fromJson(row! as _Json),
      ],
      pending: [
        for (final op in current['pending']! as List<Object?>)
          ItemOp.fromJson(op! as _Json),
      ],
      usuals: [
        for (final row in current['usuals']! as List<Object?>)
          Usual.fromJson(row! as _Json),
      ],
      claims: [
        for (final row in current['claims']! as List<Object?>)
          Claim.fromJson(row! as _Json),
      ],
      householdIndex:
          HouseholdIndex.fromJson(current['household_index']) ??
          HouseholdIndex.empty,
    );
  }

  static const version = 4;

  /// Version n to n + 1, for every n below [version].
  static const _upgrades = <int, _Json Function(_Json)>{
    1: _v1ToV2,
    2: _v2ToV3,
    3: _v3ToV4,
  };

  /// Job 169b: lists and claims. A copy from before knows no lists: its
  /// items have no list id, which reads as the household's first list once
  /// the server names the lists.
  static _Json _v3ToV4(_Json json) => {
    ...json,
    'version': 4,
    'catalog': {...json['catalog']! as _Json, 'lists': const <Object?>[]},
    'claims': const <Object?>[],
  };

  static _Json _v1ToV2(_Json json) => {
    ...json,
    'version': 2,
    'usuals': const <Object?>[],
    'catalog': {...json['catalog']! as _Json, 'members': const <Object?>[]},
  };

  /// Edits carry only their changed columns now. A v2 edit wrote all four,
  /// and a v2 move was a category-only edit. Items without brand,
  /// properties or sort key read them as null.
  static _Json _v2ToV3(_Json json) => {
    ...json,
    'version': 3,
    'pending': [
      for (final op in json['pending']! as List<Object?>)
        _v2ToV3Op(op! as _Json),
    ],
  };

  static _Json _v2ToV3Op(_Json op) => switch (op['op']) {
    'edit' => {
      'item_id': op['item_id'],
      'op': 'edit',
      'changes': {
        'name': op['name'],
        'quantity': op['quantity'],
        'category_id': op['category_id'],
        'store_id': op['store_id'],
      },
    },
    'move' => {
      'item_id': op['item_id'],
      'op': 'edit',
      'changes': {'category_id': op['category_id']},
    },
    _ => op,
  };

  Map<String, Object?> toJson() => {
    'version': version,
    'catalog': catalog.toJson(),
    'server': [for (final item in server) item.toJson()],
    'pending': [for (final op in pending) op.toJson()],
    'usuals': [for (final u in usuals) u.toJson()],
    'claims': [for (final c in claims) c.toJson()],
    'household_index': householdIndex.toJson(),
  };

  /// [toJson] as JSON text, character for character what `jsonEncode` makes
  /// of it. An item's text stays with the [Item], whose fields never change,
  /// so the save after a tick encodes the changed row and not every row
  /// again (job 221). The catalog's lists could change in place, so it is
  /// encoded each time.
  String encode() =>
      '{"version":$version'
      ',"catalog":${jsonEncode(catalog.toJson())}'
      ',"server":[${_serverTexts[server] ??= server.map(_itemText).join(',')}]'
      ',"pending":${jsonEncode([for (final op in pending) op.toJson()])}'
      ',"usuals":${jsonEncode([for (final u in usuals) u.toJson()])}'
      ',"claims":${jsonEncode([for (final c in claims) c.toJson()])}'
      ',"household_index":${_indexText(householdIndex)}}';

  static final _itemTexts = Expando<String>();

  /// The rows' text per [server] list: the list saves pass one list while
  /// the server's rows stay the same, so a save after a tick or its undo
  /// joins no row again.
  static final _serverTexts = Expando<String>();

  /// Encoded once per index: it changes only with a resync, and its history
  /// can be a few hundred KB.
  static final _indexTexts = Expando<String>();

  static String _indexText(HouseholdIndex index) =>
      _indexTexts[index] ??= jsonEncode(index.toJson());

  static String _itemText(Item item) =>
      _itemTexts[item] ??= jsonEncode(item.toJson());
}

/// The device's copy of one household's list for one user. [load] and
/// [loadSeen] return null when there is none or it cannot be read.
abstract interface class ListCache() {
  Future<ListSnapshot?> load();

  Future<void> save(ListSnapshot snapshot);

  /// Kept apart from the snapshot: it is the user's, not the server's.
  Future<SeenMark?> loadSeen();

  Future<void> saveSeen(SeenMark mark);

  /// The user's view of the list on this device.
  Future<ListPrefs?> loadPrefs();

  Future<void> savePrefs(ListPrefs prefs);
}

/// The key of the section for items without a store, in
/// [ListPrefs.folded] next to store ids.
const noStoreKey = 'none';

/// The key of „Zuletzt verwendet“ in [ListPrefs.folded] while the flag
/// `recently-used-open` is on: the section starts open, so the key means the
/// user closed it.
const recentlyUsedFoldKey = 'recently-used';

/// How the user left the list on this device: which sections are folded
/// (store ids and [noStoreKey]; ids of deleted stores are ignored), whether
/// the explainer card was dismissed, and which of the household's lists
/// shows (job 169b K; null or a deleted list: the first).
@immutable
class const ListPrefs({
  final Set<String> folded = const {},

  /// Non-null when starting collapsed. Never written to disk.
  final Set<String>? expandedThisSession,
  final bool hintDismissed = false,
  final String? shownList,

  /// The tip under the first store's app key was closed or the key used
  /// (job 313).
  final bool storeAppTipClosed = false,

  /// `set_order_mode` last answered learned for the household (job 352):
  /// the list starts in that order before the server answers again.
  final bool learnedOrder = false,

  /// The „… ist erledigt“ cards closed (job 399): store id to its bought
  /// items then, so a new item ticked off shows a card again.
  final Map<String, StoreDoneDismissal> storeDoneDismissed = const {},
}) {
  factory fromJson(Map<String, Object?> json) => ListPrefs(
    folded: {...(json['folded'] as List<Object?>? ?? const []).cast<String>()},
    hintDismissed: json['hint_dismissed'] as bool? ?? false,
    shownList: json['shown_list'] as String?,
    storeAppTipClosed: json['store_app_tip_closed'] as bool? ?? false,
    learnedOrder: json['learned_order'] as bool? ?? false,
    storeDoneDismissed: {
      for (final MapEntry(:key, :value)
          in (json['store_done_dismissed'] as Map<String, Object?>? ?? const {})
              .entries)
        if (value case {
          'at': final String at,
          'items': final List<Object?> items,
        })
          key: StoreDoneDismissal(DateTime.parse(at), {
            ...items.whereType<String>(),
          }),
    },
  );

  bool storeFolded(String key) => switch (expandedThisSession) {
    final expanded? => !expanded.contains(key),
    null => folded.contains(key),
  };

  Map<String, Object?> toJson() => {
    'folded': [...folded],
    'hint_dismissed': hintDismissed,
    'shown_list': ?shownList,
    if (storeAppTipClosed) 'store_app_tip_closed': true,
    if (learnedOrder) 'learned_order': true,
    if (storeDoneDismissed.isNotEmpty)
      'store_done_dismissed': {
        for (final MapEntry(:key, :value) in storeDoneDismissed.entries)
          key: {
            'at': value.at.toIso8601String(),
            'items': [...value.items],
          },
      },
  };

  ListPrefs copyWith({
    Set<String>? folded,
    Set<String>? expandedThisSession,
    bool? hintDismissed,
    String? shownList,
    bool? storeAppTipClosed,
    bool? learnedOrder,
    Map<String, StoreDoneDismissal>? storeDoneDismissed,
  }) => ListPrefs(
    folded: folded ?? this.folded,
    expandedThisSession: expandedThisSession ?? this.expandedThisSession,
    hintDismissed: hintDismissed ?? this.hintDismissed,
    shownList: shownList ?? this.shownList,
    storeAppTipClosed: storeAppTipClosed ?? this.storeAppTipClosed,
    learnedOrder: learnedOrder ?? this.learnedOrder,
    storeDoneDismissed: storeDoneDismissed ?? this.storeDoneDismissed,
  );
}
