import 'dart:async';
import 'dart:math';

import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/analytics/events.dart';
import 'package:family_groceries/core/network.dart';
import 'package:family_groceries/list/add_sheet/suggestion.dart';
import 'package:family_groceries/list/catalog/household_index.dart';
import 'package:family_groceries/list/dictation.dart';
import 'package:family_groceries/list/entry.dart';
import 'package:family_groceries/list/list_cache.dart';
import 'package:family_groceries/list/list_repository.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/list/pricing.dart';
import 'package:family_groceries/list/quantity.dart';
import 'package:family_groceries/list/retailer.dart';
import 'package:family_groceries/list/store_done.dart';
import 'package:family_groceries/list/subtotals.dart';
import 'package:flutter/foundation.dart' show immutable, listEquals, setEquals;
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:uuid/uuid.dart';

@immutable
class const ListState({
  final Catalog catalog = const Catalog(),

  /// Rows as last confirmed by the server.
  final Map<String, Item> server = const {},

  /// Ops not yet acknowledged, oldest first.
  final List<ItemOp> pending = const [],
  final bool loaded = false,

  /// A resync since the list started is over, answered or not; before,
  /// [server] is the device's copy and the server may know more.
  final bool resynced = false,
  final ConnectionStatus connection = ConnectionStatus.connecting,

  /// The server answers, but a send or fetch failed with a [ServerTrouble]
  /// and so did one started after the 3 s retry.
  final bool failing = false,

  /// What the household buys again and again, best first.
  final List<Usual> usuals = const [],

  /// Null until loaded from the device or, on a first start, set by the
  /// first resync.
  final SeenMark? seen,

  /// Folded stores, the dismissed explainer and the shown list, from the
  /// device.
  final ListPrefs prefs = const ListPrefs(),

  /// The "Ich bringe" claims as last confirmed by the server (job 169b L).
  final Map<ClaimKey, Claim> claimRows = const {},

  /// What the add sheet ranks with on the device (job 274), as of the last
  /// resync while the flag `on-device-catalog` was on; [allItems] count on
  /// top of it.
  final HouseholdIndex householdIndex = HouseholdIndex.empty,

  /// Own items just added by voice or by an AI assistant (MCP) that the
  /// Market list still highlights; cleared with [ListCubit.markSeen].
  final Set<String> spotlight = const {},
}) {
  /// Every list's items, pending ops folded in.
  Map<String, Item> get allItems => visibleItems(server, pending);

  /// The list the screen shows: the one picked on this device, else the
  /// household's first. Null while the household's lists are not known
  /// (a server or device copy without them): then every item shows.
  HouseholdList? get shownList =>
      catalog.list(prefs.shownList) ?? catalog.lists.firstOrNull;

  /// The shown list's items, pending ops folded in.
  Map<String, Item> get items => onList(allItems, shownList?.id);

  /// [items] on the list [listId]; all of them for none. An item without a
  /// list id is on the first list.
  Map<String, Item> onList(Map<String, Item> items, String? listId) {
    if (listId == null) {
      return items;
    }
    final first = catalog.lists.firstOrNull?.id;
    return {
      for (final MapEntry(:key, :value) in items.entries)
        if (value.listOn(first) == listId) key: value,
    };
  }

  /// The claims on open items, by item id, oldest first.
  Map<String, List<Claim>> get claims =>
      visibleClaims(claimRows, pending, allItems);

  /// What keeps the list from syncing, if anything; offline wins.
  SyncTrouble? get trouble => connection == ConnectionStatus.offline
      ? SyncTrouble.offline
      : failing
      ? SyncTrouble.failing
      : null;

  ListState copyWith({
    Catalog? catalog,
    Map<String, Item>? server,
    List<ItemOp>? pending,
    bool? loaded,
    bool? resynced,
    ConnectionStatus? connection,
    bool? failing,
    List<Usual>? usuals,
    SeenMark? seen,
    ListPrefs? prefs,
    Map<ClaimKey, Claim>? claimRows,
    HouseholdIndex? householdIndex,
    Set<String>? spotlight,
  }) => ListState(
    catalog: catalog ?? this.catalog,
    server: server ?? this.server,
    pending: pending ?? this.pending,
    loaded: loaded ?? this.loaded,
    resynced: resynced ?? this.resynced,
    connection: connection ?? this.connection,
    failing: failing ?? this.failing,
    usuals: usuals ?? this.usuals,
    seen: seen ?? this.seen,
    prefs: prefs ?? this.prefs,
    claimRows: claimRows ?? this.claimRows,
    householdIndex: householdIndex ?? this.householdIndex,
    spotlight: spotlight ?? this.spotlight,
  );
}

enum SyncTrouble() {
  /// The device has no connection to the server.
  offline,

  /// The server answers with errors (5xx, a database timeout).
  failing,
}

sealed class const AddResult();

final class const Added(final Item item) extends AddResult;

final class const AlreadyOnList(final Item item) extends AddResult;

final class const NothingToAdd() extends AddResult;

/// A write the server refused; the UI tells the user.
sealed class const Rejected();

final class const ItemRejected(final String itemName) extends Rejected;

final class const NameTaken(final String name) extends Rejected;

final class const StoreNameTaken(final String name) extends Rejected;

/// A duplicate-hint merge could not be done: an item is gone or no longer
/// open, or the merged quantity would be too long. Both items stay.
final class const MergeRefused(final String name) extends Rejected;

/// A rename onto [name], which is open already, could not be merged into it
/// (the merged quantity would be too long, or the server found the copy
/// first). The item keeps its old name.
final class const RenameTaken(final String name) extends Rejected;

/// A category or layout change did not save; the catalog was reloaded.
final class const CatalogRejected() extends Rejected;

/// A list could not be added: the household has the most lists it may.
final class const TooManyLists() extends Rejected;

/// A store or category order change made offline; nothing changed.
final class const NeedsConnection() extends Rejected;

/// A store added, renamed or deleted offline; nothing changed.
final class const StoreNeedsConnection() extends Rejected;

/// A list added, renamed, moved or deleted offline; nothing changed.
final class const ListsNeedConnection() extends Rejected;

/// [name] is open on [list] already: an item does not move there a second
/// time (open items are unique per list).
final class const OnListAlready(final String name, final HouseholdList list)
    extends Rejected;

/// Job 32b: [added] just landed, and [onList] (open, another spelling or a
/// synonym of it) was on the list already. The UI offers to merge them.
final class const DedupeHint(final Item added, final Item onList);

/// A merge the UI can undo: both items as they were before it, and the kept
/// item as the merge shows it.
final class const Merge(
  final String id, {
  required final Item kept,
  required final Item merged,
  required final Item result,
});

/// What the user did on the list, for the store rating prompt (job 155)
/// and the hints (job 168b). Never a retry, a realtime echo or a restore.
sealed class const ListActivity();

/// The user added an item (`item_added`) from [source], with an amount or
/// without.
final class const OwnItemAdded(
  final AddSource source, {
  required final bool withAmount,
}) extends ListActivity;

/// The user saved a change in an item's edit sheet.
final class const ItemEdited() extends ListActivity;

/// The edit sheet opened by name, right click, F2 or the screen
/// reader's edit. Cancelling still counts. A saved change is [ItemEdited].
final class const EditOpened() extends ListActivity;

/// A category order the user changed reached the server
/// (`category_reordered`).
final class const CategoriesReordered() extends ListActivity;

/// The user's tick left no item on the list; [ticked] is how many items
/// they ticked since it last had none.
final class const TripCompleted(final int ticked) extends ListActivity;

/// The user ticked [item] off (active to bought), as it was before the tick.
/// [inAddSheet]: from the add sheet's match row (job 324), which no trip
/// question may cover.
final class const OwnItemTicked(
  final Item item, {
  final bool inAddSheet = false,
}) extends ListActivity;

/// A re-add put an item back on the still empty list within
/// [ListCubit.undoWindow] of the tick that emptied it (job 326, SA2): told
/// once per emptying.
final class const TripReopened() extends ListActivity;

const _maxResubscribe = Duration(seconds: 30);

/// How long the OS's network stays up before the list reconnects: a
/// network that flaps reconnects once, after the last change.
const networkSettle = Duration(milliseconds: 1500);

/// How long after a start or a resume the list may stay unanswered before
/// it says offline: a slow network takes a few seconds.
/// As long as the realtime join's timeout, so a join that times out at the
/// start does not race it.
const startGrace = Duration(seconds: 10);

class ListCubit(
  final ListRepository _repo,
  final ListCache _cache, {

  /// The signed-in user: their own adds are never news to them.
  required final String userId,
  DateTime Function()? clock,
  Duration resubscribeAfter = const Duration(seconds: 3),

  /// [startGrace]; zero says offline at the first failure.
  Duration grace = startGrace,

  /// Told once per user action (add, tick, re-add, reorder); never by an
  /// op's retry, a realtime echo or an undo (docs/ANALYTICS.md).
  final Analytics? analytics,

  /// The OS's network: down shows the list offline at once, back up for
  /// [networkSettle] retries at once. Without it, or when it says up while
  /// the server is out of reach, the list's own requests tell.
  Stream<Network>? network,

  /// Whether the flag `on-device-catalog` is on (job 274): a resync then
  /// fetches the household's index too.
  bool Function() householdIndex = _off,

  /// Independent lists already use the walking order on the server.
  bool Function() independent = _off,

  /// Whether the flag `learned-order` is on (job 352): the list switches
  /// the household to the learned order once ([learnOrder]).
  bool Function() learnedOrder = _off,

  /// The country whose chains a store name matches first (job 313).
  String Function() region = phoneRegion,
}) extends Cubit<ListState> {
  this : super(const ListState());

  static bool _off() => false;

  final _householdIndex = householdIndex;
  final _learnedOrder = learnedOrder;
  final _independent = independent;
  bool get independent => _independent();

  /// `set_order_mode` in flight or answered: asked once per list; a failed
  /// ask is tried again with the next resync.
  Future<void>? _ordering;
  final _region = region;

  final DateTime Function() _clock = clock ?? DateTime.now;
  final _graceLength = grace;

  /// Runs for [startGrace] after a start or a resume, until a request
  /// answers. Meanwhile a failed request or a dropped channel is retried
  /// unseen; the OS's network down still shows offline at the first
  /// failure.
  Timer? _grace;

  /// The app is hidden, and on a phone its realtime socket closed on
  /// purpose: what fails meanwhile is asked again on resume.
  var _away = false;

  /// The realtime socket was renewed: its channel errors once on the way to
  /// joining again.
  var _renewing = false;

  /// Whether a failure now is retried unseen.
  bool get _holding => (_grace != null || _away) && !_downConfirmed;
  final _networkChanges = network;
  StreamSubscription<Network>? _network;
  Timer? _networkBack;

  /// Outside the grace, the OS's down shows offline when the request it
  /// started has not answered within [networkSettle].
  Timer? _networkAsked;

  /// Whether the OS's network went down and has not been back for
  /// [networkSettle] since, nor answered a request sent after.
  var _networkDown = false;

  /// The resyncs started when the OS said down: an answer to a later one
  /// shows the network works, whatever the OS said.
  var _downAtResync = 0;

  /// Whether a request sent after the OS said down failed, and in a grace no
  /// up came within [networkSettle] after and the request sent then failed
  /// too ([_downAsk]). Until then the down is a report,
  /// and iOS reports none for a network that works (job 325): the grace
  /// still holds.
  var _downConfirmed = false;

  /// In a grace, the [networkSettle] a failed request's confirmation waits
  /// for an up: a cellular start reports none and fails its first requests
  /// while the radio wakes (job 325 review 1).
  Timer? _downConfirming;

  /// The resync sent when [_downConfirming] ran out with no up: the OS's
  /// silence proves nothing either (job 325 review 2), so only its failure
  /// confirms the down.
  int? _downAsk;

  /// The channel's join has not told its first status yet and began in a
  /// grace, or replaced a join that did: its first failure is not shown.
  var _joinHeld = false;

  /// Ends [_joinHeld] for a join that never told a status, so a much later
  /// rejoin does not inherit it.
  Timer? _joinHoldEnds;

  /// Whether the channel said up when the network went down and has said
  /// nothing since: its socket may have died with the network, unnoticed
  /// until a heartbeat goes unanswered (25 to 50 s).
  var _channelSuspect = false;
  final _rejections = StreamController<Rejected>.broadcast();
  final _hints = StreamController<DedupeHint>.broadcast();
  final _renameMerges = StreamController<Merge>.broadcast();
  final _activity = StreamController<ListActivity>.broadcast();

  /// The items this user ticked since the list last had no open item; an
  /// untick and a tick again count the item once.
  final _tripTicked = <String>{};

  /// When this user's tick last completed a trip.
  DateTime? _tripDoneAt;

  /// The [_tripDoneAt] a [TripReopened] was told for.
  DateTime? _reopenedTrip;

  /// Renames sent again after a refusal; a second refusal is final.
  final _resentRenames = Set<EditItem>.identity();

  /// The rename each rename fold stands for, sent alone if the merge is
  /// refused (the copy was ticked or deleted meanwhile).
  final _foldedRenames = Map<MergeItems, EditItem>.identity();

  /// Folds of refused renames, announced once the server merged them: the
  /// fold happens long after the edit, and its merge may still be refused
  /// (then the rename goes alone and there is nothing to undo).
  final _unannounced = Map<MergeItems, Merge>.identity();
  Future<void> Function()? _unwatch;
  Timer? _retry;

  /// Retry rounds: one per firing of [_retry] and per [retry]. Job 165
  /// (Z104): one transient [ServerTrouble] (a 503, a token refreshed mid
  /// request) is no failing server; failing shows only once a request
  /// started after the retry fails too. Requests of one round fail together
  /// (a resync's two fetches, a write sent before the retry), so a counter
  /// of failures would escalate on one outage.
  var _round = 0;

  /// The round of the first [ServerTrouble] not shown yet.
  int? _troubleRound;
  Timer? _catalogReload;
  Timer? _save;
  Timer? _usualsReload;

  /// After a server row went (deletes are hard) or changed its store or
  /// status, own or another member's: the index's history and store memory
  /// read them, so it is fetched again once the changes settle.
  Timer? _indexReload;

  /// Bumped per household index fetch: only the latest one's answer counts.
  var _indexRound = 0;

  /// The send loop in flight: a second flush joins it.
  Future<void>? _flushRun;

  /// What each resync in flight heard since it started; it beats the
  /// snapshot, which may have been read before. Resyncs overlap (the opening
  /// one and the channel's first subscribe).
  final _resyncsHeard = <_Heard>{};

  /// Resyncs started, and the latest one the list shows: one that started
  /// earlier and answers after it would put older rows back.
  var _resyncsStarted = 0;
  var _resyncShown = 0;

  /// Items heard deleted over realtime: the delete's commit time, or the
  /// newest row known then when that is later (a payload without a commit
  /// time reads as 1970). A row no newer than that is from before the
  /// delete: its `updated_at` is its transaction's start.
  final _gone = <String, DateTime>{};

  /// Ids heard over realtime while the op being sent is in flight; its
  /// answer may have read the row before them.
  Set<String>? _heardInFlight;

  /// The ids of the last snapshot shown while that op was in flight. A row
  /// its answer brings that the snapshot lacked may be from before a delete
  /// realtime missed: the row shows, and another resync settles it.
  Set<String>? _shownInFlight;

  /// Whether the realtime channel is subscribed. A resync that answers
  /// shows the list online also while it is not (job 212).
  var _channelUp = false;

  /// A channel the server closed is never rejoined by the client library,
  /// so the list subscribes again itself: after `resubscribeAfter`, doubling
  /// up to 30 s while it stays down.
  final _firstResubscribe = resubscribeAfter;
  late var _resubscribeDelay = _firstResubscribe;
  Timer? _resubscribe;

  /// Bumped on every subscribe, so a replaced channel's late callbacks are
  /// ignored.
  var _watchGeneration = 0;

  /// Open items per lowercased name in [_countedServer], so a server write
  /// that names the rows it changed ([_serverWrite]) tells whether the open
  /// names changed without reading the whole list.
  var _nameCounts = <String, int>{};
  Map<String, Item>? _countedServer;
  ({Map<String, Item> server, Iterable<String> ids})? _serverWrite;

  /// Set as [close] starts: `isClosed` turns true only once it has
  /// awaited the channel and the network, and a cache read or a rewatch may
  /// resume in between.
  var _closing = false;

  /// Whether the device cache was read: a resync sets the first seen mark
  /// only then, and only then may a save before the first load replace it.
  var _cacheRead = false;
  Future<void>? _opening;

  /// The ticks whose rows still close, by item: saved with the queue from
  /// the tap on ([willTick]), enqueued when the row has closed ([tick]).
  final _promised = <String, SetStatus>{};

  /// The ticks whose tap saved them ([willTick]): the device holds them.
  final _savedPromises = <String>{};

  /// The op being emitted is on the device already, at its place in the
  /// queue: its emit saves nothing ([_enqueue]).
  var _savedAhead = false;

  /// The stores the user ticked in during this foreground session: only
  /// theirs may show the „… ist erledigt“ card (never restored from items).
  /// Any tick adds its store; [storeDoneCard] still wants a last item and
  /// the tick window.
  final _tickedStores = <String>{};

  Stream<Rejected> get rejections => _rejections.stream;

  /// A new add of something already open under another spelling, once its
  /// add is acknowledged (the server sets the canonical key). Never for a
  /// restore, a retry or a partner's add.
  Stream<DedupeHint> get hints => _hints.stream;

  /// Job 104: an edit renamed an item to another open item (the same name,
  /// brand and details, in any case or spacing), so it was folded into that
  /// one. The UI says so, with an undo.
  Stream<Merge> get renameMerges => _renameMerges.stream;

  Stream<ListActivity> get activity => _activity.stream;

  /// Shows the cached list, if any, then connects. Ops queued before the
  /// cache answers go after the cached ones.
  void start() => unawaited(_opening ??= _start());

  Future<void> _start() async {
    final (cached, seen, prefs) = await (
      _cache.load(),
      _cache.loadSeen(),
      _cache.loadPrefs(),
    ).wait;
    if (prefs != null) {
      emit(state.copyWith(prefs: prefs));
    }
    if (cached != null) {
      emit(
        state.copyWith(
          catalog: cached.catalog,
          server: {for (final item in cached.server) item.id: item},
          pending: [...cached.pending, ...state.pending],
          loaded: true,
          usuals: cached.usuals,
          claimRows: {for (final c in cached.claims) c.key: c},
          householdIndex: cached.householdIndex,
        ),
      );
    }
    if (seen != null) {
      emit(state.copyWith(seen: seen));
    }
    _cacheRead = true;
    if (_closing) {
      return;
    }
    _beginGrace();
    _network = _networkChanges?.listen(_onNetwork);
    _watch();
    unawaited(resync());
  }

  /// The app is hidden: in the background, or on the web another tab.
  void hidden() => _away = true;

  /// The app is in front again: the connection it knew may have died while
  /// it was hidden, so it is asked again, with the same grace as a start.
  /// An offline the user saw before stays until an answer. A web window
  /// that only got the focus back was never hidden: no grace.
  Future<bool> resumed() {
    final away = _away;
    _away = false;
    if (away && state.connection != ConnectionStatus.offline) {
      emit(state.copyWith(connection: ConnectionStatus.connecting));
      _beginGrace();
    }
    // A channel that dropped in the background subscribes now, not when its
    // backoff (up to 30 s) comes due.
    if (away && !_channelUp && _resubscribe != null) {
      _resubscribe?.cancel();
      _resubscribeDelay = _firstResubscribe;
      unawaited(_rewatch());
    }
    return resync();
  }

  void _beginGrace() {
    _grace?.cancel();
    _grace = _graceLength > Duration.zero
        ? Timer(_graceLength, _graceOver)
        : null;
  }

  /// A request answered: what fails from now on shows. The channel coming
  /// up is no answer: a first fetch may still fail after it.
  void _endGrace() {
    _grace?.cancel();
    _grace = null;
  }

  /// Nothing answered in the grace: the list is online only if its channel
  /// is up now. A channel that joined and dropped in the grace left the
  /// state online, with nothing live.
  void _graceOver() {
    _grace = null;
    if (isClosed || state.connection == ConnectionStatus.offline) {
      return;
    }
    if (_channelUp) {
      if (state.connection != ConnectionStatus.online) {
        emit(state.copyWith(connection: ConnectionStatus.online));
      }
    } else {
      _goOffline();
    }
  }

  void _watch() {
    final generation = ++_watchGeneration;
    bool current() => generation == _watchGeneration && !isClosed;
    // A join begun in the grace gets its whole timeout, even past it, and so
    // does one that replaces it before its first status (job 325 review 0).
    if (!_joinHeld && _grace != null) {
      _joinHeld = true;
      // Twice the join's own timeout: it has told a status by then.
      _joinHoldEnds = Timer(startGrace * 2, () => _joinHeld = false);
    }
    _unwatch = _repo.watch(
      onItem: (row) {
        if (current()) {
          final spotlightOwn = _spotlightRemoteOwn(row);
          _noteDuringResyncs({row.id: row}, answered: false);
          _heardInFlight?.add(row.id);
          _setServer(mergeServerRow(state.server, row), [row.id]);
          if (spotlightOwn) {
            _spotlight({row.id});
          }
          // A new member or list: reload so the list can name them.
          if ((row.addedBy != null &&
                  state.catalog.member(row.addedBy) == null) ||
              (row.listId != null &&
                  state.catalog.lists.isNotEmpty &&
                  state.catalog.list(row.listId) == null)) {
            _scheduleCatalogReload();
          }
        }
      },
      onClaim: (claim) {
        if (current()) {
          _noteClaims({claim.key: claim});
          _setClaims({...state.claimRows, claim.key: claim});
          // A member who joined after the catalog loaded: read their name,
          // or the row says "Jemand bringt".
          if (state.catalog.member(claim.userId) == null) {
            _scheduleCatalogReload();
          }
        }
      },
      onClaimDeleted: (id) {
        if (current()) {
          for (final heard in _resyncsHeard) {
            heard.goneClaims.add(id);
          }
          if (state.claimRows.values.any((c) => c.id == id)) {
            _setClaims({...state.claimRows}..removeWhere((_, c) => c.id == id));
          }
        }
      },
      onItemDeleted: (id, at) {
        if (current()) {
          _noteDuringResyncs({id: null}, answered: false);
          final known = state.server[id];
          // Another household's deletes come too; only ours can be late.
          if (known != null || state.pending.any((op) => op.itemId == id)) {
            _gone[id] = known != null && known.updatedAt.isAfter(at)
                ? known.updatedAt
                : at;
          }
          if (known != null) {
            _setServer({...state.server}..remove(id), [id]);
          }
        }
      },
      onCatalogChanged: () {
        if (current()) {
          _scheduleCatalogReload();
        }
      },
      onListDeleted: (id) {
        if (current() && state.catalog.list(id) != null) {
          _scheduleCatalogReload();
        }
      },
      onStatus: (status) {
        if (current()) {
          final joiningInGrace = _joinHeld;
          _joinHeld = false;
          _joinHoldEnds?.cancel();
          _onChannelStatus(status, joiningInGrace: joiningInGrace);
        }
      },
    );
  }

  void _onChannelStatus(
    ConnectionStatus status, {
    required bool joiningInGrace,
  }) {
    _channelUp = status == ConnectionStatus.online;
    _channelSuspect = false;
    final renewing = _renewing;
    _renewing = false;
    final held =
        status == ConnectionStatus.offline &&
        (_holding || joiningInGrace || renewing) &&
        !_downConfirmed;
    if (status == ConnectionStatus.offline && !held) {
      _troubleRound = null;
    }
    // Offline says nothing of the server: back online, the next send or
    // fetch tells again, so the failing card never flashes up in between.
    if (!held) {
      emit(
        state.copyWith(
          connection: status,
          failing: status == ConnectionStatus.offline ? false : null,
        ),
      );
    }
    if (_channelUp) {
      _resubscribe?.cancel();
      _resubscribe = null;
      _resubscribeDelay = _firstResubscribe;
      // Covers the first subscribe and every reconnect.
      unawaited(resync());
    } else {
      _resubscribe ??= Timer(_resubscribeDelay, () => unawaited(_rewatch()));
    }
  }

  void _onNetwork(Network network) {
    _networkBack?.cancel();
    _networkBack = null;
    _networkAsked?.cancel();
    _networkAsked = null;
    _downConfirming?.cancel();
    _downConfirming = null;
    _downAsk = null;
    switch (network) {
      case Network.down:
        _networkDown = true;
        _downAtResync = _resyncsStarted;
        if (_channelUp) {
          // Not trusted until it joins again.
          _channelUp = false;
          _channelSuspect = true;
        }
        // iOS says none for a network that works: on a new path monitor,
        // and with an update dropped in the background (job 325). A request
        // tells: with no network it fails at once and shows offline.
        if (_grace == null) {
          _networkAsked = Timer(networkSettle, () {
            _networkAsked = null;
            if (_networkDown) {
              _downConfirmed = true;
              _goOffline();
            }
          });
        }
        unawaited(resync());
      case Network.up when _networkDown:
        _networkBack = Timer(networkSettle, _reconnect);
      case Network.up:
        break;
    }
  }

  /// The network is back: subscribe and fetch now, not when the backoff and
  /// the 3 s retry come due.
  void _reconnect() {
    _networkWorks();
    unawaited(retry());
  }

  /// The OS's down is over: a suspect channel gets a new socket, a down one
  /// subscribes now, not when its backoff comes due.
  void _networkWorks() {
    _networkBack?.cancel();
    _networkBack = null;
    _networkAsked?.cancel();
    _networkAsked = null;
    _downConfirming?.cancel();
    _downConfirming = null;
    _downAsk = null;
    _networkDown = false;
    _downConfirmed = false;
    if (_channelSuspect) {
      _channelSuspect = false;
      _renewing = true;
      _repo.renewRealtime();
    } else if (!_channelUp) {
      _resubscribe?.cancel();
      _resubscribeDelay = _firstResubscribe;
      unawaited(_rewatch());
    }
  }

  Future<void> _rewatch() async {
    _resubscribe = null;
    if (_closing || _channelUp) {
      return;
    }
    final doubled = _resubscribeDelay * 2;
    _resubscribeDelay = doubled < _maxResubscribe ? doubled : _maxResubscribe;
    final previous = _unwatch;
    _unwatch = null;
    // A reconnect may start another rewatch while this one waits; the
    // later one subscribes.
    final generation = ++_watchGeneration;
    await previous?.call();
    if (!_closing && !_channelUp && generation == _watchGeneration) {
      _watch();
    }
  }

  /// A reorder fires one event per row; reload once they settle.
  void _scheduleCatalogReload() {
    _catalogReload?.cancel();
    _catalogReload = Timer(
      const Duration(milliseconds: 200),
      () => unawaited(_reloadCatalog()),
    );
  }

  /// Ids of partner items on the shown list the user has not looked at
  /// yet.
  Set<String> get fresh {
    final seen = state.seen;
    if (seen == null) {
      return const {};
    }
    final shown = state.items;
    return {
      for (final id in seen.fresh(state.allItems.values, userId))
        if (shown.containsKey(id)) id,
    };
  }

  /// Own voice or MCP adds still highlighted on the shown list.
  Set<String> get spotlight {
    final shown = state.items;
    return {
      for (final id in state.spotlight)
        if (shown.containsKey(id)) id,
    };
  }

  /// Marks [ids] as looked at; ids that are not fresh are ignored. Every
  /// list counts: an unseen item on another list stays news. Also clears
  /// those ids from [spotlight].
  void markSeen(Set<String> ids) {
    final nextSpotlight = state.spotlight.difference(ids);
    final seen = state.seen;
    if (seen != null) {
      final marked = seen.marking(ids, state.allItems.values, userId);
      emit(state.copyWith(seen: marked, spotlight: nextSpotlight));
      unawaited(_cache.saveSeen(marked));
      return;
    }
    if (!setEquals(nextSpotlight, state.spotlight)) {
      emit(state.copyWith(spotlight: nextSpotlight));
    }
  }

  /// Highlights [ids] on the Market list until [markSeen].
  void spotlightItems(Set<String> ids) => _spotlight(ids);

  void _spotlight(Set<String> ids) {
    if (ids.isEmpty) {
      return;
    }
    emit(state.copyWith(spotlight: {...state.spotlight, ...ids}));
  }

  /// An AI assistant (MCP) or another of the user's own clients added a row
  /// the local queue never held: highlight it once, like a partner's fresh
  /// add. Partners still use [SeenMark]; own typed adds stay unhighlighted.
  bool _spotlightRemoteOwn(Item row) {
    if (!state.loaded || !state.resynced || _resyncsHeard.isNotEmpty) {
      return false;
    }
    if (row.status != ItemStatus.active || row.addedBy != userId) {
      return false;
    }
    if (state.server.containsKey(row.id) ||
        state.pending.any((op) => op.itemId == row.id)) {
      return false;
    }
    // Baseline set (also on an empty first list, with [until] null).
    if (state.seen == null) {
      return false;
    }
    final until = state.seen!.until;
    return until == null || row.createdAt.isAfter(until);
  }

  void _setSeen(SeenMark seen) {
    emit(state.copyWith(seen: seen));
    unawaited(_cache.saveSeen(seen));
  }

  /// Usuals for what is typed: at most 5, none already on the list.
  List<Usual> suggestionsFor(String text) =>
      suggestUsuals(state.usuals, state.items.values, text);

  /// The add sheet's rows for a typed entry, from the server.
  Future<List<Suggestion>> suggest(String text) => _repo.suggest(text);

  /// Usuals that are due and not on the list, at most 10.
  List<Usual> get dueUsuals => dueUsualsOf(state.usuals, state.items.values);

  /// Usuals used in the last 30 days, not due and not on the list, the
  /// latest first: after the due ones, up to 10 rows in all.
  List<Usual> get recentUsuals => recentUsualsOf(
    state.usuals,
    state.items.values,
    _clock(),
    limit: max(0, 10 - dueUsuals.length),
  );

  AddResult addUsual(Usual usual) =>
      addEntry(Entry(usual.name, usual.quantity), source: AddSource.suggestion);

  /// Splits a sentence dictated in [language] on the server and adds each
  /// entry.
  /// Throws when the server can't be reached; nothing is added then.
  /// `truncated`: the sentence held more items than the server takes at
  /// once; only the first ones were added.
  Future<({List<AddResult> results, bool truncated})> addSpoken(
    String text,
    SpokenLanguage language, {
    ListCubit? Function(SpokenDestination)? resolve,
  }) async {
    final (:entries, :truncated, :destination) = await _repo.splitSpoken(
      text,
      language,
    );
    if (_closing || isClosed) {
      throw const SpokenListUnavailable();
    }
    final list = destination == null ? this : resolve?.call(destination);
    if (list == null || list.userId != userId) {
      throw const SpokenListUnavailable();
    }
    // A named list can be opening in the background. Let the device read
    // its existing queue before saving or sending anything new.
    if (destination != null && !list._cacheRead) {
      await list._opening;
    }
    if (_closing ||
        list._closing ||
        (destination != null && !list._cacheRead)) {
      throw const SpokenListUnavailable();
    }
    return (
      results: [
        for (final entry in entries)
          list.addParsed(
            entry,
            autoCategory: true,
            source: AddSource.spoken,
            spokenListId: destination?.id,
          ),
      ],
      truncated: truncated,
    );
  }

  AddResult addEntry(Entry entry, {AddSource source = AddSource.typed}) =>
      addParsed(
        ParsedEntry(name: entry.name, quantity: entry.quantity),
        source: source,
      );

  /// Adds [entry] with every field it has. A null store lets the server
  /// pick the remembered one, unless [noStore]: the user chose "Ohne
  /// Laden", so the store is cleared after the add. An item with the same
  /// name, brand and details already on the list is not added twice.
  /// [source] is how the user picked it, for analytics. [autoCategory]: the
  /// entry's category is the server's guess, not the user's pick.
  /// [separate] (job 324): the user saw the same item on the list and adds
  /// this one next to it.
  AddResult addParsed(
    ParsedEntry entry, {
    bool noStore = false,
    bool autoCategory = false,
    bool separate = false,
    AddSource source = AddSource.typed,
    // A named destination may still be loading its catalog on this phone.
    String? spokenListId,
  }) {
    final name = entry.name.trim();
    if (name.isEmpty) {
      return const NothingToAdd();
    }
    final key = _sameItem(name, entry.brand, entry.properties);
    for (final item in state.items.values) {
      if (!separate &&
          item.status == ItemStatus.active &&
          _sameItem(item.name, item.brand, item.properties) == key) {
        return AlreadyOnList(item);
      }
    }
    final now = _clock();
    final item = Item(
      id: const Uuid().v4(),
      name: name,
      quantity: entry.quantity,
      brand: entry.brand,
      properties: entry.properties,
      categoryId: entry.categoryId,
      storeId: noStore ? null : entry.storeId,
      status: ItemStatus.active,
      createdAt: now,
      updatedAt: now,
      listId: spokenListId ?? state.shownList?.id,
    );
    _enqueue(
      AddItem(
        item,
        noStore: noStore,
        deviceParsed: entry.deviceParsed,
        autoCategory: autoCategory,
        separate: separate,
      ),
    );
    _track('item_added', {
      'source': source.name,
      'input_method': ?inputMethodFor(source),
      ..._actor(),
    });
    _tell(OwnItemAdded(source, withAmount: entry.quantity != null));
    return Added(item);
  }

  /// Details in any order: "Größe 3, sensitiv" is "sensitiv, Größe 3".
  static String _sameItem(String name, String? brand, String? properties) => [
    foldName(name),
    foldName(brand ?? ''),
    ((properties ?? '')
            .split(',')
            .map(foldName)
            .where((p) => p.isNotEmpty)
            .toList()
          ..sort())
        .join(','),
  ].join('|');

  /// The tap that ticks [id], while its row still closes: [tick] follows
  /// when it has closed. The tick is saved with the queue here already,
  /// since the page may be gone before the row is (a closing Firefox tab
  /// ends the running script and runs no `await` after it, job 222).
  void willTick(String id) {
    _promised[id] = SetStatus(id, ItemStatus.bought, _clock());
    if (state.loaded || _cacheRead) {
      _save?.cancel();
      _saveNow(state);
      _savedPromises.add(id);
    }
  }

  /// [inAddSheet]: the add sheet's match row ticked it (job 324).
  void tick(String id, {bool inAddSheet = false}) {
    final before = state.allItems[id];
    final active = before?.status == ItemStatus.active;
    // Counted before the enqueue, whose emptied list resets the count.
    if (active) {
      _tripTicked.add(id);
    }
    final ticked = _tripTicked.length;
    if (before?.storeId case final store?) {
      _tickedStores.add(store);
    }
    // The last save holds the queue, then the promised ticks in order:
    // with the first of them enqueued and no save due since, it already
    // holds what this save would.
    final tapSaved = _savedPromises.remove(id);
    final saved =
        tapSaved &&
        _promised.keys.firstOrNull == id &&
        !(_save?.isActive ?? false);
    _enqueue(
      _promised.remove(id) ?? SetStatus(id, ItemStatus.bought, _clock()),
      saved: saved,
    );
    if (before != null && active) {
      _track('item_ticked', _actor());
      _tell(OwnItemTicked(before, inAddSheet: inAddSheet));
      final now = _clock();
      // Emptied again within the undo window (a re-add from "recently used"
      // ticked off again): the same trip, not a second one.
      final again = switch (_tripDoneAt) {
        final done? => now.difference(done) <= undoWindow,
        null => false,
      };
      if (!_hasOpenItem(state.items) && !again) {
        _tripDoneAt = now;
        _tell(TripCompleted(ticked));
      }
    }
  }

  /// Puts [id] at [place] in its store's learned order (job 352): next to
  /// the anchor with `place_item`, the midpoint of the gap as its key until
  /// the server answers, so the row moves at once.
  void place(String id, Placement place) {
    final items = state.allItems;
    final item = items[id];
    if (item == null) {
      return;
    }
    final run = [
      for (final other in items.values)
        if (other.status == ItemStatus.active &&
            other.id != id &&
            other.storeId == item.storeId)
          other,
    ]..sort(compareWalk);
    final (anchor, edge) = switch (place) {
      PlaceFirst() => (run.firstOrNull, Edge.before),
      PlaceAfter(:final anchorId) => (
        run.where((i) => i.id == anchorId).firstOrNull,
        Edge.after,
      ),
    };
    if (anchor == null) {
      return;
    }
    final at = run.indexOf(anchor) + (edge == Edge.after ? 1 : -1);
    final neighbour = at >= 0 && at < run.length ? run[at] : null;
    _enqueue(
      PlaceItem(
        id,
        anchorId: anchor.id,
        edge: edge,
        categoryId: item.categoryId ?? anchor.categoryId,
        storeId: item.storeId,
        sortKey: switch ((anchor.sortKey, neighbour?.sortKey)) {
          (null, _) => null,
          (final a?, final b?) => (a + b) / 2,
          (final a?, null) => edge == Edge.after ? a + 1024 : a - 1024,
        },
      ),
    );
  }

  /// Puts a ticked item back at its place: no analytics event. The tick
  /// snackbar's Rückgängig (job 471) and [readd] both come here, so either
  /// reopens the trip of a list the tick emptied.
  void untick(String id) {
    final bought = state.allItems[id]?.status == ItemStatus.bought;
    final now = _clock();
    final emptied = !_hasOpenItem(state.items);
    _enqueue(SetStatus(id, ItemStatus.active, now));
    if (_tripDoneAt case final done?
        when bought &&
            emptied &&
            done != _reopenedTrip &&
            now.difference(done) <= undoWindow) {
      _reopenedTrip = done;
      _tell(const TripReopened());
    }
  }

  /// Puts a bought item from "recently used" back on the list: an add, or,
  /// within [undoWindow] of the tick, the tick's undo once its snackbar is
  /// gone, which sends nothing, as `suggest_items` does not count it as a
  /// purchase.
  void readd(String id) {
    final item = state.allItems[id];
    final bought = item?.status == ItemStatus.bought;
    final boughtAt = item?.boughtAt;
    final undo =
        boughtAt != null && _clock().difference(boughtAt) <= undoWindow;
    untick(id);
    if (bought && !undo) {
      _track('item_added', {'source': AddSource.suggestion.name, ..._actor()});
      _tell(
        OwnItemAdded(AddSource.suggestion, withAmount: item?.quantity != null),
      );
    }
  }

  /// How long after a tick a re-add counts as its undo.
  static const undoWindow = Duration(minutes: 10);

  /// The edit sheet opened on an item. The edit tip retires here, whether
  /// the edit is saved or cancelled.
  void editOpened() => _tell(const EditOpened());

  /// Writes only what [changes] holds; nothing when it holds nothing.
  /// A rename to an item that is open already merges into that item, as the
  /// duplicate hint's Zusammenführen does: it keeps its name, store and
  /// category, and the quantities add up. False when the edit did not stay
  /// an edit of [id]: merged so, or refused because the merged quantity
  /// would not fit; a snackbar says which.
  bool edit(String id, ItemChanges changes) {
    if (changes.isEmpty) {
      return true;
    }
    final item = state.allItems[id];
    _tell(const ItemEdited());
    // The add's line is parsed when it syncs; so is its new name.
    final deviceParsed =
        changes.name != null &&
        state.pending.any(
          (op) => op is AddItem && op.itemId == id && op.deviceParsed,
        );
    if (item != null) {
      if (_openCopy(item, changes, state.allItems) case final onList?) {
        final rename = EditItem(
          id,
          changes,
          keyBefore: item.canonicalKey,
          deviceParsed: deviceParsed,
        );
        if (_renameOnto(item, rename, onList) case final ops?) {
          emit(state.copyWith(pending: [...state.pending, ...ops]));
          unawaited(_flush());
        }
        return false;
      }
    }
    _enqueue(
      EditItem(
        id,
        changes,
        keyBefore: changes.name == null ? null : item?.canonicalKey,
        deviceParsed: deviceParsed,
      ),
    );
    return true;
  }

  /// The other open item of [items] on [item]'s list that [item] would be
  /// once [changes] rename it.
  Item? _openCopy(Item item, ItemChanges changes, Map<String, Item> items) {
    if (item.status != ItemStatus.active || !changes.renames) {
      return null;
    }
    final edited = changes.apply(item);
    final key = _sameItem(edited.name, edited.brand, edited.properties);
    final first = state.catalog.lists.firstOrNull?.id;
    return state
        .onList(items, item.listOn(first))
        .values
        .where(
          (other) =>
              other.id != item.id &&
              other.status == ItemStatus.active &&
              _sameItem(other.name, other.brand, other.properties) == key,
        )
        .firstOrNull;
  }

  /// The server refused [refused] for an open copy the list did not show
  /// yet (another phone's rename or add, or a rename made offline). Once a
  /// resync shows the copy, the item folds into it as [edit] would have, and
  /// what was queued after the rename goes to the copy, as for an add that
  /// turned out to be an open item. A delete queued after it wins: the
  /// rename is dropped and the delete removes this item, so the copy keeps
  /// its quantity. A rename queued after it wins too: the item keeps the
  /// other changes (brand and details included) and takes that name. The
  /// rename stays shown until then. A name typed offline is compared as the
  /// server parsed it. False, with [refused] still queued, when the resync
  /// or the parse failed.
  Future<bool> _foldRefusedRename(EditItem refused) async {
    if (!await resync()) {
      return false;
    }
    final EditItem op;
    if (refused.deviceParsed) {
      final round = _round;
      try {
        final parsed = await _repo.parse(refused.changes.name!);
        op = EditItem(
          refused.itemId,
          parsed.ontoRename(refused.changes),
          keyBefore: refused.keyBefore,
        );
      } on ServerTrouble {
        _goFailing(round);
        return false;
      } on Object {
        _goOffline();
        return false;
      }
    } else {
      op = refused;
    }
    _drop(refused);
    final server = state.server;
    final item = server[op.itemId];
    if (item == null) {
      return true;
    }
    if (state.pending.any((p) => p is DeleteItem && p.itemId == op.itemId)) {
      return true;
    }
    final later = state.pending
        .whereType<EditItem>()
        .where((p) => p.itemId == op.itemId && p.changes.renames)
        .firstOrNull;
    if (later != null) {
      // Brand and details ride with the later rename, which may set its own
      // (a name typed offline always does, once parsed); sent with the old
      // name they could be refused again.
      final renamed = EditItem(
        op.itemId,
        ItemChanges.fromColumns({
          if (!later.deviceParsed) ...{
            if (op.changes.brand case SetTo(:final value)) 'brand': value,
            if (op.changes.properties case SetTo(:final value))
              'properties': value,
          },
          ...later.changes.toColumns(),
        }),
        keyBefore: later.keyBefore,
        deviceParsed: later.deviceParsed,
      );
      final rest = ItemChanges(
        quantity: op.changes.quantity,
        categoryId: op.changes.categoryId,
        storeId: op.changes.storeId,
      );
      emit(
        state.copyWith(
          pending: [
            if (!rest.isEmpty) EditItem(op.itemId, rest),
            for (final p in state.pending)
              if (identical(p, later)) renamed else p,
          ],
        ),
      );
      return true;
    }
    final onList = _openCopy(item, op.changes, server);
    if (onList == null) {
      // Ticked, or the copy went, since the refusal: the rename fits now.
      // Sent once more only: the server's folding can differ from
      // [foldName] (Postgres lowercases letters Dart leaves alone).
      _resend(op);
      return true;
    }
    if (_renameOnto(item, op, onList, announce: false) case final ops?) {
      emit(
        state.copyWith(
          pending: [
            ...ops,
            for (final p in state.pending) ?p.ontoKept(item.id, onList.id),
          ],
        ),
      );
    }
    return true;
  }

  void _resend(EditItem rename) {
    _resentRenames.add(rename);
    emit(state.copyWith(pending: [rename, ...state.pending]));
  }

  /// The ops that fold [item], edited by [rename], into [onList]. The
  /// amount typed in the same edit goes first, so the merge adds it up.
  /// Brand and details are [onList]'s already; sent on their own, they would
  /// be the refused rename again. Null, with a [RenameTaken], when the
  /// merged quantity would not fit.
  List<ItemOp>? _renameOnto(
    Item item,
    EditItem rename,
    Item onList, {
    bool announce = true,
  }) {
    final details = ItemChanges(quantity: rename.changes.quantity);
    final ({MergeItems op, Merge merge}) fold;
    try {
      fold = _fold(onList, details.apply(item));
    } on QuantityTooLong {
      _report(RenameTaken(onList.name));
      return null;
    }
    if (announce) {
      _renameMerges.add(fold.merge);
    } else {
      _unannounced[fold.op] = fold.merge;
    }
    _foldedRenames[fold.op] = rename;
    return [if (!details.isEmpty) EditItem(item.id, details), fold.op];
  }

  void delete(String id) => _enqueue(DeleteItem(id));

  /// The device's clock, which decides whose prices count today.
  DateTime get now => _clock();

  /// Sets or clears an item's price (job 190), and its quantity with it
  /// when [quantity] is set. Never ticks it.
  void setPrice(String id, {required Price? price, SetTo<String?>? quantity}) {
    _enqueue(SetPrice(id, price: price, quantity: quantity));
    if (price != null) {
      _track('price_entered', {'confirmed': false});
    }
  }

  /// The shown list's running total in the household's currency.
  TripTotal get trip => tripTotal(
    state.items.values,
    currency: state.catalog.currency,
    now: _clock(),
    stores: {for (final s in state.catalog.stores) s.id},
  );

  /// The lists whose total this cubit reported shown.
  final _totalsViewed = <String?>{};

  /// The total bar showed a total with a price in it: told once per list.
  void totalViewed() {
    if (_totalsViewed.add(state.shownList?.id)) {
      _track('trip_total_viewed', {'final': false});
    }
  }

  /// The household's currency for everyone in it (job 190). Whether the
  /// server took it.
  Future<bool> setCurrency(String code) => _changeCatalog(
    state.catalog.withCurrency(code),
    () => _repo.setCurrency(code),
  );

  /// The UI showed [DedupeHint]s once.
  void hintShown() => _track('dedupe_hint_shown', _actor());

  /// The hint went away without a merge.
  void hintIgnored() => _track('dedupe_hint_ignored', _actor());

  /// Folds the hint's new item into the open one: the open item keeps its
  /// text, the quantities merge (`public.merge_quantities`), the new item
  /// goes. Null, with a [MergeRefused], when an item is gone or ticked by now
  /// or the merged quantity would not fit.
  Merge? merge(DedupeHint hint) {
    final items = state.allItems;
    final kept = items[hint.onList.id];
    final other = items[hint.added.id];
    if (kept == null ||
        other == null ||
        kept.status != ItemStatus.active ||
        other.status != ItemStatus.active) {
      _report(MergeRefused(hint.onList.name));
      return null;
    }
    final ({MergeItems op, Merge merge}) fold;
    try {
      fold = _fold(kept, other);
    } on QuantityTooLong {
      _report(MergeRefused(kept.name));
      return null;
    }
    _enqueue(fold.op);
    _track('dedupe_hint_merged', _actor());
    return fold.merge;
  }

  /// Job 324: folds a typed [entry] into the open item [id] in one edit:
  /// the Menge merges (`public.merge_quantities`), a brand or details the
  /// item has none of come from [entry]. The item as it is then; null, with
  /// a [MergeRefused], when it is gone or ticked by now or the merged
  /// quantity would not fit.
  Item? mergeTyped(String id, ParsedEntry entry) {
    final item = state.items[id];
    if (item == null || item.status != ItemStatus.active) {
      _report(MergeRefused(item?.name ?? entry.name));
      return null;
    }
    final String quantity;
    try {
      quantity = mergeQuantities(item.quantity, entry.quantity);
    } on QuantityTooLong {
      _report(MergeRefused(item.name));
      return null;
    }
    final changes = ItemChanges(
      quantity: SetTo(quantity),
      brand: item.brand == null && entry.brand != null
          ? SetTo(entry.brand)
          : null,
      properties: item.properties == null && entry.properties != null
          ? SetTo(entry.properties)
          : null,
    );
    edit(id, changes);
    return changes.apply(item);
  }

  /// Job 324: the add sheet showed match rows for a text.
  void matchShown() => _track('add_match_shown');

  /// Job 324: what a match row or the add sheet's + row did.
  void matchTaken(MatchOutcome outcome) =>
      _track('add_match_outcome', {'outcome': outcome.name});

  /// The op that folds [other] into [kept] and the merge the UI can undo.
  /// Throws [QuantityTooLong] when the merged quantity would not fit.
  ({MergeItems op, Merge merge}) _fold(Item kept, Item other) {
    final op = MergeItems(
      kept.id,
      mergeId: const Uuid().v4(),
      otherId: other.id,
      quantity: mergeQuantities(kept.quantity, other.quantity),
      brand: kept.brand ?? other.brand,
      properties: kept.properties ?? other.properties,
    );
    return (
      op: op,
      merge: Merge(
        op.mergeId,
        kept: kept,
        merged: other,
        result: op.apply(kept)!,
      ),
    );
  }

  /// Puts both items back as they were before [merge].
  void unmerge(Merge merge) => _enqueue(
    UnmergeItems(
      merge.kept.id,
      mergeId: merge.id,
      kept: merge.kept,
      merged: merge.merged,
    ),
  );

  /// Puts a deleted item back, keeping its id, category and place.
  void restore(Item item) {
    _enqueue(
      AddItem(
        item.copyWith(status: ItemStatus.active, boughtAt: () => null),
        restored: true,
        noStore: item.storeId == null,
      ),
    );
    // `put_item` takes no price; the undo puts it back as its own write.
    if (item.price case final price?) {
      _enqueue(SetPrice(item.id, price: price, restored: true));
    }
  }

  /// Moves the item to the household's list [listId] (job 169b K). An item
  /// open there already under the same name, brand and details does not
  /// move: the user hears that it is there ([OnListAlready]).
  void moveToList(String itemId, String listId) {
    final items = state.allItems;
    final item = items[itemId];
    final target = state.catalog.list(listId);
    if (item == null ||
        target == null ||
        item.listOn(state.catalog.lists.firstOrNull?.id) == listId) {
      return;
    }
    final key = _sameItem(item.name, item.brand, item.properties);
    final twin =
        item.status == ItemStatus.active &&
        state
            .onList(items, listId)
            .values
            .any(
              (other) =>
                  other.status == ItemStatus.active &&
                  _sameItem(other.name, other.brand, other.properties) == key,
            );
    if (twin) {
      _report(OnListAlready(item.name, target));
      return;
    }
    _enqueue(MoveToList(itemId, listId: listId));
  }

  /// The user's "Ich bringe das" on the item (job 169b L), with the amount
  /// they bring or none; said again, it replaces the amount.
  void claim(String itemId, {String? quantity}) {
    final amount = quantity?.trim();
    final had = state.claims[itemId]?.any((c) => c.userId == userId) ?? false;
    _enqueue(
      ClaimItem(
        itemId,
        userId: userId,
        quantity: amount == null || amount.isEmpty ? null : amount,
        at: _clock(),
      ),
    );
    if (!had) {
      _track('item_claimed', _actor());
    }
  }

  /// Takes the user's claim on the item back.
  void unclaim(String itemId) => _enqueue(UnclaimItem(itemId, userId: userId));

  /// The trip question after the user's tick of [itemId] was answered
  /// „Nein“ or dismissed (job 352, TD-Q5): that shop is not detected.
  void declineShop(String itemId) => _enqueue(DeclineShop(itemId, _clock()));

  /// Shows the list [listId] on this device (job 169b K).
  void showList(String listId) {
    if (state.catalog.list(listId) == null || state.shownList?.id == listId) {
      return;
    }
    _setPrefs(state.prefs.copyWith(shownList: listId));
    _track('list_switched');
  }

  /// Adds a list after the others and shows it. Null when there is no name
  /// or it could not be saved; the user is told why. Not queued like item
  /// writes: offline it is refused, as for stores.
  Future<HouseholdList?> createList(String name) async {
    final clean = name.trim().replaceAll(RegExp(r'\s+'), ' ');
    if (clean.isEmpty) {
      return null;
    }
    final lists = state.catalog.lists;
    final list = HouseholdList(
      id: const Uuid().v4(),
      name: clean,
      position: lists.isEmpty
          ? 0
          : lists.map((l) => l.position).reduce(max) + 1,
    );
    if (!await _changeLists(
      state.catalog.withList(list),
      () => _repo.createList(list.id, clean),
    )) {
      return null;
    }
    _track('list_created');
    _setPrefs(state.prefs.copyWith(shownList: list.id));
    return list;
  }

  /// Whether the server took it.
  Future<bool> renameList(String id, String name) {
    final clean = name.trim().replaceAll(RegExp(r'\s+'), ' ');
    return _changeLists(
      state.catalog.withListName(id, clean),
      () => _repo.renameList(id, clean),
    );
  }

  /// Moves the list [id] to [position] (0: first). Whether the server took
  /// it.
  Future<bool> moveList(String id, int position) {
    // Until a list is picked the first one shows: moving another one first
    // must not change the list on screen (job 229).
    if (state.catalog.list(state.prefs.shownList) == null &&
        state.shownList != null) {
      _setPrefs(state.prefs.copyWith(shownList: state.shownList?.id));
    }
    final ids = [
      for (final l in state.catalog.lists)
        if (l.id != id) l.id,
    ];
    if (ids.length == state.catalog.lists.length) {
      return Future.value(false);
    }
    ids.insert(position.clamp(0, ids.length), id);
    return _changeLists(
      state.catalog.withListOrder(ids),
      () => _repo.moveList(id, ids.indexOf(id)),
    );
  }

  /// Deletes the list [id] and its items on the server; a resync brings
  /// that. The household's last list stays.
  Future<bool> deleteList(String id) async {
    if (state.catalog.lists.length <= 1) {
      return false;
    }
    final saved = await _changeLists(
      state.catalog.withoutList(id),
      () => _repo.deleteList(id),
    );
    if (saved) {
      await resync();
    }
    return saved;
  }

  Future<bool> _changeLists(
    Catalog optimistic,
    Future<void> Function() write,
  ) async {
    if (state.connection == ConnectionStatus.offline) {
      _report(const ListsNeedConnection());
      return false;
    }
    return await _changeCatalog(optimistic, write);
  }

  /// Folds or unfolds the section [key] (a store id, or [noStoreKey]).
  void toggleFold(String key) {
    final folded = {...state.prefs.folded};
    if (!folded.remove(key)) {
      folded.add(key);
    }
    _setPrefs(state.prefs.copyWith(folded: folded));
  }

  /// Sets the section [key] folded or not, whatever it was.
  void setFold(String key, {required bool folded}) {
    final now = {...state.prefs.folded};
    if (folded ? !now.add(key) : !now.remove(key)) {
      return;
    }
    _setPrefs(state.prefs.copyWith(folded: now));
  }

  void dismissHint() => _setPrefs(state.prefs.copyWith(hintDismissed: true));

  void closeStoreAppTip() {
    if (!state.prefs.storeAppTipClosed) {
      _setPrefs(state.prefs.copyWith(storeAppTipClosed: true));
    }
  }

  /// The „… ist erledigt“ card to show now ([storeDoneCard]).
  StoreDone? storeDone() => storeDoneCard(
    items: [
      for (final i in state.items.values)
        if (_tickedStores.contains(i.storeId)) i,
    ],
    catalog: state.catalog,
    userId: userId,
    tickedHere: {
      for (final op in state.pending)
        if (op is SetStatus && op.status == ItemStatus.bought) op.itemId,
    },
    dismissed: state.prefs.storeDoneDismissed,
    now: _clock(),
  );

  /// The app left the screen: the card is gone until the next tick.
  void endStoreDoneSession() => _tickedStores.clear();

  /// Closes [done]'s card until the store is finished again; closings
  /// whose card has run out anyway are forgotten.
  void dismissStoreDone(StoreDone done) {
    final now = _clock();
    _setPrefs(
      state.prefs.copyWith(
        storeDoneDismissed: {
          for (final MapEntry(:key, :value)
              in state.prefs.storeDoneDismissed.entries)
            if (now.difference(value.at) < storeDoneShowFor) key: value,
          done.store.id: StoreDoneDismissal(done.at, done.bought),
        },
      ),
    );
  }

  void _setPrefs(ListPrefs prefs) {
    emit(state.copyWith(prefs: prefs));
    unawaited(_cache.savePrefs(prefs));
  }

  /// Whether the server took it: another category's name, in any case or
  /// spacing, is refused.
  Future<bool> renameCategory(String id, String name) async {
    final clean = name.trim().replaceAll(RegExp(r'\s+'), ' ');
    return await _changeCatalog(
      state.catalog.withName(id, clean),
      () => _repo.renameCategory(id, clean),
      taken: NameTaken(clean),
    );
  }

  /// Whether the server took it. A name the household has already, in any
  /// case or spacing, creates nothing there.
  Future<bool> createCategory(String name) async {
    final clean = name.trim().replaceAll(RegExp(r'\s+'), ' ');
    return await _changeCatalog(
      null,
      () => _repo.createCategory(clean),
      taken: NameTaken(clean),
    );
  }

  /// The household's store named [name] (any case or spacing), created after
  /// the others when there is none, so that creating and picking a store is
  /// one step. Null when there is no name or it could not be saved; the user
  /// is told why. Not queued like item writes: offline it is refused.
  ///
  /// With [retailer] (a picked chain, job 313) the store is linked to it
  /// too; the store comes back even when only the link failed (reported).
  Future<Store?> addStore(String name, {Retailer? retailer}) async {
    final store = await _addStore(name);
    if (store == null ||
        retailer == null ||
        store.retailer?.key == retailer.key) {
      return store;
    }
    await linkStore(store.id, retailer);
    return state.catalog.store(store.id) ?? store;
  }

  Future<Store?> _addStore(String name) async {
    final clean = name.trim().replaceAll(RegExp(r'\s+'), ' ');
    if (clean.isEmpty) {
      return null;
    }
    if (state.catalog.storeNamed(clean) case final existing?) {
      return existing;
    }
    if (state.connection == ConnectionStatus.offline) {
      _report(const StoreNeedsConnection());
      return null;
    }
    final String id;
    try {
      id = await _repo.addStore(clean);
    } on Object {
      _report(const CatalogRejected());
      await _reloadCatalog();
      return null;
    }
    // Someone else may have made it a moment ago, under another spelling.
    final store =
        state.catalog.store(id) ??
        Store(
          id: id,
          name: clean,
          sortOrder: (state.catalog.stores.lastOrNull?.sortOrder ?? 0) + 10,
        );
    if (state.catalog.store(id) == null) {
      emit(state.copyWith(catalog: state.catalog.withStore(store)));
    }
    unawaited(_reloadCatalog());
    return store;
  }

  /// The chains a store named [name] may be, those of the phone's region
  /// first (job 313): exact matches before prefixes, at most five. Empty
  /// for fewer than two letters, and when the server can't be reached.
  Future<List<RetailerMatch>> matchRetailers(String name) async {
    final clean = name.trim();
    if (clean.length < 2) {
      return const [];
    }
    try {
      return await _repo.matchRetailers(clean, _region());
    } on Object {
      return const [];
    }
  }

  /// Every chain of the registry for the chain picker, the phone region's
  /// first, each part by name; with [country], that country's only. Empty
  /// when the server can't be reached.
  Future<List<Retailer>> listRetailers({String? country}) async {
    final List<Retailer> all;
    try {
      all = await _repo.listRetailers(country: country);
    } on Object {
      return const [];
    }
    final region = _region();
    return [
      ...all.where((r) => r.country == region),
      ...all.where((r) => r.country != region),
    ];
  }

  /// The household's stores to ask „Ist das …?“ about, one question per
  /// store not linked or answered yet, also on this device. Empty when the
  /// server can't be reached.
  Future<List<StoreQuestion>> retailerQuestions() async {
    final List<StoreQuestion> questions;
    try {
      questions = await _repo.retailerQuestions(_region());
    } on Object {
      return const [];
    }
    return [
      for (final q in questions)
        if (state.catalog.store(q.storeId) case final store?
            when store.retailer == null && !store.retailerAnswered)
          q,
    ];
  }

  /// Links the store to [retailer] with its [app] (an android package of
  /// the chain's apps, none for the default). Not queued: offline it is
  /// refused. Whether the server took it.
  Future<bool> linkStore(String storeId, Retailer retailer, {String? app}) =>
      _changeStores(
        state.catalog.withStoreRetailer(storeId, retailer, app: app),
        () => _repo.answerStoreRetailer(storeId, retailer, app: app),
      );

  /// The household's „Nein“ (or „Lösen“): the store is no chain, and is
  /// not asked about again. Whether the server took it.
  Future<bool> declineStore(String storeId) => _changeStores(
    state.catalog.withStoreRetailer(storeId, null),
    () => _repo.answerStoreRetailer(storeId, null),
  );

  /// Picks the linked chain's app with the [android] package for the
  /// store. False for a store without a chain, or when not saved.
  Future<bool> setStoreApp(String storeId, String android) async {
    final retailer = state.catalog.store(storeId)?.retailer;
    if (retailer == null) {
      return false;
    }
    return await linkStore(storeId, retailer, app: android);
  }

  /// Whether the server took it.
  Future<bool> renameStore(String id, String name) {
    final clean = name.trim().replaceAll(RegExp(r'\s+'), ' ');
    return _changeStores(
      state.catalog.withStoreName(id, clean),
      () => _repo.renameStore(id, clean),
      taken: StoreNameTaken(clean),
    );
  }

  /// Its items fall back to no store on the server; a resync brings them.
  Future<bool> deleteStore(String id) async {
    final saved = await _changeStores(
      state.catalog.withoutStore(id),
      () => _repo.deleteStore(id),
    );
    if (saved) {
      await resync();
    }
    return saved;
  }

  Future<bool> _changeStores(
    Catalog optimistic,
    Future<void> Function() write, {
    Rejected? taken,
  }) async {
    if (state.connection == ConnectionStatus.offline) {
      _report(const StoreNeedsConnection());
      return false;
    }
    return await _changeCatalog(optimistic, write, taken: taken);
  }

  Future<void> reorderCategories(List<String> ids) async {
    final before = [
      for (final s in walkingOrder(state.catalog, null)) s.category.id,
    ];
    if (await _changeOrder(
          state.catalog.withRouteOrder(ids),
          () => _repo.reorderCategories(ids),
        ) &&
        !listEquals(before, ids)) {
      _track('category_reordered', {'scope': ReorderScope.route.wire});
      _tell(const CategoriesReordered());
    }
  }

  Future<void> reorderStores(List<String> ids) async {
    final before = [for (final s in state.catalog.stores) s.id];
    if (await _changeOrder(
          state.catalog.withStoreOrder(ids),
          () => _repo.reorderStores(ids),
        ) &&
        !listEquals(before, ids)) {
      _track('store_reordered');
    }
  }

  /// Items move on the server; a resync brings them over.
  Future<void> deleteCategory(String id, {String? reassignTo}) async {
    await _changeCatalog(
      null,
      () => _repo.deleteCategory(id, reassignTo: reassignTo),
    );
    await resync();
  }

  /// Also hides or shows categories; only a changed order counts as a
  /// reorder for analytics.
  Future<void> setStoreLayout(
    String storeId,
    List<String> orderedIds,
    Set<String> hiddenIds,
  ) async {
    final before = [
      for (final s in walkingOrder(state.catalog, storeId)) s.category.id,
    ];
    if (await _changeOrder(
          state.catalog.withStoreLayout(storeId, orderedIds, hiddenIds),
          () => _repo.setStoreLayout(storeId, orderedIds, hiddenIds),
        ) &&
        !listEquals(before, orderedIds)) {
      _track('category_reordered', {'scope': ReorderScope.store.wire});
      _tell(const CategoriesReordered());
    }
  }

  /// Orders are not queued like item writes: offline, the change is refused
  /// with a message instead of showing an order no one else will see.
  /// Whether the server took it.
  Future<bool> _changeOrder(
    Catalog optimistic,
    Future<void> Function() write,
  ) async {
    if (state.connection == ConnectionStatus.offline) {
      _report(const NeedsConnection());
      return false;
    }
    return await _changeCatalog(optimistic, write);
  }

  /// Shows [optimistic] at once, writes, then reloads the catalog. A failed
  /// write is reported and undone, and the reload brings the server's state.
  /// Whether the write went through.
  Future<bool> _changeCatalog(
    Catalog? optimistic,
    Future<void> Function() write, {
    Rejected? taken,
  }) async {
    final before = state.catalog;
    if (optimistic != null) {
      emit(state.copyWith(catalog: optimistic));
    }
    var saved = true;
    try {
      await write();
    } on Object catch (e) {
      saved = false;
      if (optimistic != null && identical(state.catalog, optimistic)) {
        emit(state.copyWith(catalog: before));
      }
      _report(switch (e) {
        RejectedOp(nameTaken: true) when taken != null => taken,
        RejectedOp(message: 'too_many_lists') => const TooManyLists(),
        _ => const CatalogRejected(),
      });
    }
    await _reloadCatalog();
    return saved;
  }

  void _track(String event, [Map<String, Object> properties = const {}]) =>
      analytics?.track(event, properties);

  /// The acting user's role and the household's size, as far as the
  /// catalog knows them.
  Map<String, Object> _actor() {
    final members = state.catalog.members;
    final role = members.where((m) => m.id == userId).firstOrNull?.role;
    return {
      if (role == 'owner' || role == 'admin' || role == 'member')
        'actor_role': role!,
      if (members.isNotEmpty && members.length <= 100)
        'household_size': members.length,
    };
  }

  void _tell(ListActivity activity) {
    if (!_activity.isClosed) {
      _activity.add(activity);
    }
  }

  static bool _hasOpenItem(Map<String, Item> items) =>
      items.values.any((i) => i.status == ItemStatus.active);

  void _report(Rejected rejection) {
    if (!_rejections.isClosed) {
      _rejections.add(rejection);
    }
  }

  /// False when the list could not be fetched.
  Future<bool> resync() async {
    final number = ++_resyncsStarted;
    final heard = _Heard();
    _resyncsHeard.add(heard);
    var fetched = true;
    final round = _round;
    try {
      final catalog = _repo.fetchCatalog();
      final rows = _repo.fetchItems();
      final claims = _repo.fetchClaims();
      // Not a record `.wait`: its ParallelWaitError would hide a
      // ServerTrouble.
      await Future.wait([catalog, rows, claims]);
      if (_networkDown && number > _downAtResync) {
        _networkWorks();
      }
      if (number > _resyncShown) {
        _resyncShown = number;
        _showSnapshot(await catalog, await rows, await claims, heard);
      }
      // With ops queued the next send decides: a server that fails every
      // write would otherwise flicker between failing and not.
      if (state.pending.isEmpty) {
        _clearTrouble();
      }
    } on ServerTrouble {
      fetched = false;
      _goFailing(round);
    } on Object {
      fetched = false;
      if (_networkDown && number > _downAtResync) {
        _confirmDown(number);
      }
      // A resync started later answered meanwhile: the server is reachable,
      // this one's socket died (job 212).
      if (number > _resyncShown) {
        _goOffline();
      } else {
        // The network may have died since: the retry decides, not the
        // stale socket.
        _retryLater();
      }
    } finally {
      _resyncsHeard.remove(heard);
    }
    if (!state.resynced && !isClosed) {
      emit(state.copyWith(resynced: true));
    }
    unawaited(_flush());
    return fetched;
  }

  /// The resync [number], sent after the OS said down, failed: the down is
  /// the answer, in a grace once no up came for [networkSettle] and a request
  /// sent then failed too.
  void _confirmDown(int number) {
    final ask = _downAsk;
    if (ask != null && number >= ask) {
      _downAsk = null;
      _downConfirmed = true;
      return;
    }
    if (_downConfirmed || _downConfirming != null || ask != null) {
      return;
    }
    if (_grace == null && !_away) {
      _downConfirmed = true;
      return;
    }
    _downConfirming = Timer(networkSettle, () {
      _downConfirming = null;
      if (_networkDown && !isClosed) {
        _downAsk = _resyncsStarted + 1;
        unawaited(resync());
      }
    });
  }

  void _showSnapshot(
    Catalog catalog,
    List<Item> rows,
    List<Claim> claimRows,
    _Heard heard,
  ) {
    final snapshot = {for (final row in rows) row.id: row};
    final claims = {for (final c in claimRows) c.key: c, ...heard.claims}
      ..removeWhere((_, c) => heard.goneClaims.contains(c.id));
    // An answered row the snapshot lacks: the snapshot was read before the
    // write, or after a delete realtime has not told (it may be down). The
    // row shows until another resync settles it.
    final unsure = heard.answered.any(
      (id) => heard.rows[id] != null && !snapshot.containsKey(id),
    );
    for (final MapEntry(:key, :value) in heard.rows.entries) {
      if (value == null) {
        snapshot.remove(key);
      } else {
        snapshot[key] = mergeServerRow(snapshot, value)[key]!;
      }
    }
    emit(
      state.copyWith(
        catalog: catalog,
        server: snapshot,
        claimRows: claims,
        loaded: true,
        // Job 212: an answer shows the list online, the channel down or
        // not, unless the OS says there is no network.
        connection: _networkDown ? null : ConnectionStatus.online,
      ),
    );
    _endGrace();
    if (state.seen == null && _cacheRead) {
      // A first start: what is on the list already is not news.
      final created = [for (final row in snapshot.values) row.createdAt]
        ..sort();
      _setSeen(SeenMark(until: created.lastOrNull));
    }
    if (_heardInFlight != null) {
      _shownInFlight = {...snapshot.keys};
    }
    _usualsReload?.cancel();
    unawaited(_refreshUsuals());
    if (_householdIndex()) {
      unawaited(_refreshHouseholdIndex());
    }
    unawaited(learnOrder());
    if (unsure) {
      unawaited(resync());
    }
  }

  /// With the flag `learned-order`, switches the household to the learned
  /// order (job 352), once: the list sorts by it only while the server
  /// answers learned.
  Future<void> learnOrder() async {
    if (!independent && _learnedOrder()) {
      await (_ordering ??= _askOrder());
    }
  }

  Future<void> _askOrder() async {
    try {
      final mode = await _repo.setOrderMode(OrderMode.learned);
      // The switch gave the rows new sort keys: sorted by learned order, the
      // rows held so far would jumble until their updates arrive.
      if (mode == OrderMode.learned &&
          !state.prefs.learnedOrder &&
          !isClosed &&
          !await resync()) {
        _ordering = null;
        return;
      }
      if (!isClosed) {
        _setPrefs(
          state.prefs.copyWith(learnedOrder: mode == OrderMode.learned),
        );
      }
    } on Object {
      _ordering = null;
    }
  }

  /// A failure keeps the usuals there are; it says nothing about the list.
  Future<void> _refreshUsuals() async {
    try {
      final usuals = await _repo.fetchUsuals();
      emit(state.copyWith(usuals: usuals));
    } on Object {
      return;
    }
  }

  /// Like [_refreshUsuals]: a failure or a malformed answer keeps the
  /// index there is.
  Future<void> _refreshHouseholdIndex() async {
    _indexReload?.cancel();
    final round = ++_indexRound;
    try {
      if (await _repo.fetchSuggestIndex() case final index?
          when round == _indexRound) {
        emit(state.copyWith(householdIndex: index));
      }
    } on Object {
      return;
    }
  }

  Future<void> _reloadCatalog() async {
    final round = _round;
    try {
      // Await first: `state` read before the await would be stale by now.
      final catalog = await _repo.fetchCatalog();
      emit(state.copyWith(catalog: catalog));
    } on ServerTrouble {
      _goFailing(round);
    } on Object {
      _goOffline();
    }
  }

  /// [saved]: the device holds the queue with [op] already ([tick]).
  void _enqueue(ItemOp op, {bool saved = false}) {
    _savedAhead = saved;
    try {
      emit(state.copyWith(pending: [...state.pending, op]));
    } finally {
      _savedAhead = false;
    }
    unawaited(_flush());
  }

  /// Retries now what the 3 s timer would retry later: a resync, then the
  /// queue. Whether the list syncs again.
  Future<bool> retry() async {
    _retry?.cancel();
    _retry = null;
    _round++;
    await resync();
    await _flush();
    return state.trouble == null;
  }

  Future<void> _flush() async {
    if (_flushRun case final run?) {
      await run;
      return;
    }
    final done = Completer<void>();
    _flushRun = done.future;
    var answered = false;
    try {
      while (state.pending.isNotEmpty && !isClosed) {
        final op = state.pending.first;
        final heard = _heardInFlight = {};
        _shownInFlight = null;
        final round = _round;
        try {
          _ack(op, await _repo.send(op), heard);
          _forget(op);
        } on RejectedOp catch (e) {
          answered = true;
          final resent = op is EditItem && _resentRenames.remove(op);
          if (op is EditItem && e.nameTaken && !resent) {
            if (await _foldRefusedRename(op)) {
              continue;
            }
            return;
          }
          _drop(op);
          if (op is MergeItems) {
            _unannounced.remove(op);
            if (_foldedRenames.remove(op) case final rename?) {
              _resend(rename);
              continue;
            }
          }
          _report(switch (op) {
            MergeItems() => MergeRefused(_nameOf(op)),
            EditItem() when e.nameTaken => RenameTaken(_nameOf(op)),
            // Another member added the twin there after the check in
            // [moveToList]: items_rename_duplicate refuses the move.
            MoveToList(:final listId) when e.nameTaken => switch (state.catalog
                .list(listId)) {
              final list? => OnListAlready(_nameOf(op), list),
              null => ItemRejected(_nameOf(op)),
            },
            _ => ItemRejected(_nameOf(op)),
          });
          unawaited(resync());
        } on ServerTrouble {
          _goFailing(round);
          return;
        } on Object {
          _goOffline();
          return;
        }
      }
      // A refusal can empty the queue with no write acknowledged (a rename
      // folded into "already on the list").
      if (answered && state.pending.isEmpty) {
        _clearTrouble();
      }
    } finally {
      _flushRun = null;
      done.complete();
      _heardInFlight = null;
      _shownInFlight = null;
    }
  }

  /// [heard]: ids realtime brought while [op] was in flight. An answer that
  /// one of them is gone may predate that row (an undone delete), and a
  /// later delete would come over realtime after it.
  void _ack(ItemOp op, Map<String, Item?> answer, Set<String> heard) {
    final rows = {
      for (final MapEntry(:key, :value) in answer.entries)
        if (value == null ? !heard.contains(key) : !_deletedSince(value))
          key: value,
    };
    _noteDuringResyncs(rows, answered: true);
    final shown = _shownInFlight;
    final unsure =
        shown != null &&
        rows.entries.any((e) => e.value != null && !shown.contains(e.key));
    final row = answer[op.itemId];
    // Job 32a: how the server categorized a new add, once per add (an op is
    // acknowledged once, also after a retry whose first answer was lost).
    if (op case AddItem(restored: false)) {
      if (row?.categorizedVia case final via?
          when categorizedVia.contains(via)) {
        _track('item_categorized', {'via': via});
      }
    }
    var server = state.server;
    for (final MapEntry(:key, :value) in rows.entries) {
      server = value == null
          ? ({...server}..remove(key))
          : mergeServerRow(server, value);
    }
    final claims = _claimsAfter(op, row);
    // Job 64b: the add was on the list already as another item (an undone
    // delete, a replayed add); what is queued for this copy goes to it.
    final kept = op is AddItem && row == null
        ? answer.keys.where((id) => id != op.itemId).firstOrNull
        : null;
    _serverWrite = (server: server, ids: rows.keys);
    emit(
      state.copyWith(
        server: server,
        pending: [
          for (final p in state.pending)
            if (!identical(p, op))
              ?(kept == null ? p : p.ontoKept(op.itemId, kept)),
        ],
        connection: ConnectionStatus.online,
        failing: false,
        claimRows: claims,
      ),
    );
    _troubleRound = null;
    _endGrace();
    // Job 104: a rename to another spelling or a synonym of an open item
    // (known once the server keyed the new name) is offered, as for an add,
    // never merged on its own. Only a new name gives a new key.
    if (op case EditItem(changes: ItemChanges(name: _?), :final keyBefore)) {
      final renamed = state.items[op.itemId];
      final onList =
          renamed == null ||
              renamed.status != ItemStatus.active ||
              renamed.canonicalKey == keyBefore
          ? null
          : similarItems(renamed, state.items.values).firstOrNull;
      if (renamed != null && onList != null && !_hints.isClosed) {
        _hints.add(DedupeHint(renamed, onList));
      }
    }
    if (unsure) {
      unawaited(resync());
    }
    // Job 32b: once the server has keyed a new add, name an open item that
    // is another spelling of it (the add itself went through). Not for a
    // separate add (job 324): the user saw the open one and chose.
    if (op case AddItem(restored: false, separate: false)) {
      final added = state.items[op.itemId];
      if (added != null && added.status == ItemStatus.active) {
        final similar = similarItems(added, state.items.values);
        if (similar.isNotEmpty && !_hints.isClosed) {
          _hints.add(DedupeHint(added, similar.first));
        }
      }
    }
  }

  /// The server's claims once it acknowledged [op], [row] being the item's
  /// row in its answer: `claim_item` and `unclaim_item` did what they say,
  /// and a tick or a delete ended the item's claims (the server's trigger).
  /// Null when [op] changed none.
  Map<ClaimKey, Claim>? _claimsAfter(ItemOp op, Item? row) {
    final rows = state.claimRows;
    Map<ClaimKey, Claim> without(String itemId) =>
        {...rows}..removeWhere((key, _) => key.$1 == itemId);
    return switch (op) {
      ClaimItem(:final userId, :final quantity, :final at)
          when row?.status == ItemStatus.active =>
        {
          ...rows,
          (op.itemId, userId): Claim(
            id: rows[(op.itemId, userId)]?.id,
            itemId: op.itemId,
            userId: userId,
            quantity: quantity,
            createdAt: rows[(op.itemId, userId)]?.createdAt ?? at,
          ),
        },
      UnclaimItem(:final userId) => {...rows}..remove((op.itemId, userId)),
      ClaimItem() || DeleteItem() => without(op.itemId),
      SetStatus(status: ItemStatus.bought) => without(op.itemId),
      _ => null,
    };
  }

  /// Claims heard over realtime while resyncs are in flight; they beat the
  /// snapshot.
  void _noteClaims(Map<ClaimKey, Claim> claims) {
    for (final heard in _resyncsHeard) {
      heard.claims.addAll(claims);
    }
  }

  void _setClaims(Map<ClaimKey, Claim> claims) =>
      emit(state.copyWith(claimRows: claims));

  bool _deletedSince(Item row) => switch (_gone[row.id]) {
    final at? => !row.updatedAt.isAfter(at),
    null => false,
  };

  /// Keeps the newer of two rows heard for one id; a gone item stays gone
  /// until a row comes after it.
  void _noteDuringResyncs(Map<String, Item?> rows, {required bool answered}) {
    for (final heard in _resyncsHeard) {
      for (final MapEntry(:key, :value) in rows.entries) {
        final known = heard.rows[key];
        final kept = value == null || known == null
            ? value
            : mergeServerRow({key: known}, value)[key];
        heard.rows[key] = kept;
        if (answered && kept != null && identical(kept, value)) {
          heard.answered.add(key);
        } else {
          heard.answered.remove(key);
        }
      }
    }
  }

  void _forget(ItemOp op) {
    switch (op) {
      case EditItem():
        _resentRenames.remove(op);
      case MergeItems():
        _foldedRenames.remove(op);
        if (_unannounced.remove(op) case final merge?) {
          _renameMerges.add(merge);
        }
      default:
    }
  }

  void _drop(ItemOp op) => emit(
    state.copyWith(pending: [...state.pending.where((p) => !identical(p, op))]),
  );

  String _nameOf(ItemOp op) => switch (op) {
    AddItem(:final item) => item.name,
    EditItem(changes: ItemChanges(:final name?)) => name,
    _ => state.server[op.itemId]?.name ?? '',
  };

  /// [ids] must name every row in which [server] differs from
  /// `state.server`: `_openNamesChanged` counts only those.
  void _setServer(Map<String, Item> server, Iterable<String> ids) {
    _serverWrite = (server: server, ids: ids);
    emit(state.copyWith(server: server));
  }

  void _goOffline() {
    _troubleRound = null;
    if (!_holding) {
      emit(
        state.copyWith(connection: ConnectionStatus.offline, failing: false),
      );
    }
    _retryLater();
  }

  /// The server answered and nothing waits on it.
  void _clearTrouble() {
    _troubleRound = null;
    if (state.failing) {
      emit(state.copyWith(failing: false));
    }
  }

  void _goFailing(int round) {
    final first = _troubleRound ??= round;
    if (round > first) {
      emit(state.copyWith(failing: true));
    }
    _retryLater();
  }

  void _retryLater() {
    if (_closing) {
      return;
    }
    _retry ??= Timer(const Duration(seconds: 3), () {
      _retry = null;
      _round++;
      if (!isClosed) {
        unawaited(resync());
      }
    });
  }

  /// Saves what a restart needs: a change to the queue at once, since the
  /// app may be killed right after a tap, and server churn once it settles.
  /// Not on close: the list closes on sign-out and household switches, which
  /// drop the cache. A list that is closing still saves its queue (a write
  /// answered then, a tick made as its row went away), but arms no timer:
  /// [close] has cancelled them.
  @override
  void onChange(Change<ListState> change) {
    super.onChange(change);
    final next = change.nextState;
    final before = change.currentState;
    if (_tripTicked.isNotEmpty && !_hasOpenItem(next.items)) {
      _tripTicked.clear();
    }
    if (!_closing &&
        !identical(next.server, before.server) &&
        _openNamesChanged(before.server, next.server)) {
      _usualsReload?.cancel();
      _usualsReload = Timer(
        const Duration(milliseconds: 1500),
        () => unawaited(_refreshUsuals()),
      );
    }
    if (!_closing &&
        !identical(next.server, before.server) &&
        _householdIndex() &&
        _touchesIndex(before.server, next.server)) {
      _indexReload?.cancel();
      _indexReload = Timer(
        const Duration(seconds: 2),
        () => unawaited(_refreshHouseholdIndex()),
      );
    }
    final queued = !identical(next.pending, before.pending);
    // Before the first load only the queue is worth saving: an op made
    // offline on a first start, with no cached list to lose.
    if (!next.loaded && !(queued && _cacheRead)) {
      return;
    }
    if (queued) {
      if (!_savedAhead) {
        _save?.cancel();
        _saveNow(next);
      }
    } else if (!_closing &&
        (!identical(next.catalog, before.catalog) ||
            !identical(next.server, before.server) ||
            !identical(next.usuals, before.usuals) ||
            !identical(next.claimRows, before.claimRows) ||
            !identical(next.householdIndex, before.householdIndex))) {
      _save?.cancel();
      _save = Timer(const Duration(milliseconds: 300), () => _saveNow(state));
    }
  }

  /// With the ticks whose rows still close ([willTick]), so no later save
  /// takes one off the device again.
  void _saveNow(ListState state) => unawaited(
    _cache.save(
      ListSnapshot(
        catalog: state.catalog,
        server: _rowsOf(state.server),
        pending: [...state.pending, ..._promised.values],
        usuals: state.usuals,
        claims: [...state.claimRows.values],
        householdIndex: state.householdIndex,
      ),
    ),
  );

  /// One list per server state: a save while only the queue changed (a
  /// tick, its undo) reuses the rows' text ([ListSnapshot.encode]).
  List<Item> _rowsOf(Map<String, Item> server) {
    if (!identical(server, _rowsServer)) {
      _rowsServer = server;
      _rows = List.unmodifiable(server.values);
    }
    return _rows;
  }

  Map<String, Item>? _rowsServer;
  var _rows = const <Item>[];

  static bool _touchesIndex(Map<String, Item> before, Map<String, Item> next) {
    for (final MapEntry(:key, value: was) in before.entries) {
      final now = next[key];
      if (now == null ||
          now.storeId != was.storeId ||
          now.status != was.status) {
        return true;
      }
    }
    return false;
  }

  bool _openNamesChanged(Map<String, Item> before, Map<String, Item> next) {
    final write = _serverWrite;
    _serverWrite = null;
    if (write == null ||
        !identical(write.server, next) ||
        !identical(_countedServer, before)) {
      final names = identical(_countedServer, before)
          ? _nameCounts.keys.toSet()
          : {
              for (final item in before.values)
                if (item.status == ItemStatus.active) item.name.toLowerCase(),
            };
      _nameCounts = {};
      for (final item in next.values) {
        if (item.status == ItemStatus.active) {
          final name = item.name.toLowerCase();
          _nameCounts[name] = (_nameCounts[name] ?? 0) + 1;
        }
      }
      _countedServer = next;
      return !setEquals(names, _nameCounts.keys.toSet());
    }
    // Whether each name the write touched was open before it.
    final touched = <String, bool>{};
    void count(Item? item, int by) {
      if (item == null || item.status != ItemStatus.active) {
        return;
      }
      final name = item.name.toLowerCase();
      final n = _nameCounts[name] ?? 0;
      touched.putIfAbsent(name, () => n > 0);
      if (n + by == 0) {
        _nameCounts.remove(name);
      } else {
        _nameCounts[name] = n + by;
      }
    }

    for (final id in write.ids) {
      final (was, now) = (before[id], next[id]);
      if (!identical(was, now)) {
        count(was, -1);
        count(now, 1);
      }
    }
    _countedServer = next;
    return touched.entries.any(
      (e) => e.value != _nameCounts.containsKey(e.key),
    );
  }

  // Fetches and acks can land after the screen is gone.
  @override
  void emit(ListState state) {
    if (!isClosed) {
      super.emit(state);
    }
  }

  @override
  Future<void> close() async {
    _closing = true;
    _retry?.cancel();
    _grace?.cancel();
    _networkBack?.cancel();
    _networkAsked?.cancel();
    _downConfirming?.cancel();
    _joinHoldEnds?.cancel();
    _resubscribe?.cancel();
    _catalogReload?.cancel();
    _save?.cancel();
    _usualsReload?.cancel();
    _indexReload?.cancel();
    await _network?.cancel();
    await _unwatch?.call();
    await _rejections.close();
    await _hints.close();
    await _renameMerges.close();
    await _activity.close();
    await super.close();
  }
}

/// What one resync heard while in flight: rows by id (null: gone), and the
/// ids whose row came in the answer to a write rather than over realtime.
final class _Heard() {
  final rows = <String, Item?>{};
  final answered = <String>{};
  final claims = <ClaimKey, Claim>{};

  /// The ids of claims taken back.
  final goneClaims = <String>{};
}
