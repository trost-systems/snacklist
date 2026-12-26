import 'dart:async';
import 'dart:convert';

import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/household/household_kind.dart';
import 'package:family_groceries/household/invite_repository.dart';
import 'package:family_groceries/list/entry.dart';
import 'package:family_groceries/list/list_repository.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/onboarding/draft.dart';
import 'package:family_groceries/onboarding/first_trip.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide Session;
import 'package:uuid/uuid.dart';

/// Where the guided start's draft is kept: `DeviceCache` in the app. One
/// JSON value, so a cut-off write leaves the previous draft.
abstract interface class OnboardingStore() {
  Future<String?> onboardingDraft();

  /// Null drops it.
  Future<void> saveOnboardingDraft(String? json);

  /// The kinds picked after the first, kept per user once their first
  /// household exists, for when a user can have several (job 169).
  Future<void> saveLaterKinds(String userId, List<HouseholdKind> kinds);
}

/// What the guided start needs from the server once there is an account.
abstract interface class OnboardingBackend() {
  /// Sets [householdId]'s kind (members may, like the name).
  Future<void> setKind(String householdId, HouseholdKind kind);

  /// Adds [items] to [householdId]'s list, each under its own id, so a
  /// second run adds nothing twice.
  Future<void> addItems(String householdId, List<DraftItem> items);
}

class SupabaseOnboardingBackend(final SupabaseClient _client)
    implements OnboardingBackend {
  @override
  Future<void> setKind(String householdId, HouseholdKind kind) => householdCall(
    () => _client.rest
        .from('households')
        .update({'kind': kind.name})
        .eq('id', householdId),
  );

  @override
  Future<void> addItems(String householdId, List<DraftItem> items) async {
    final repository = SupabaseListRepository(_client, householdId);
    for (final item in items) {
      final entry = parseEntry(item.text);
      final now = DateTime.now();
      await householdCall(() async {
        try {
          await repository.send(
            // Split as an offline add is: the server reads brand and details
            // off the name and picks the category.
            AddItem(
              Item(
                id: item.id,
                name: entry.name,
                quantity: entry.quantity,
                status: ItemStatus.active,
                createdAt: now,
                updatedAt: now,
              ),
              deviceParsed: true,
              autoCategory: true,
            ),
          );
        } on RejectedOp {
          // The server refuses this one for good (a name it cannot take):
          // the others still go on the list.
        }
      });
    }
  }
}

/// The guided start (job 168b): what the user answered before and right
/// after the sign-in, kept on the device across app kills until the
/// household exists and the invite step is left. Null: no guided start is
/// under way. The router reads [state] synchronously, so [load] runs before
/// the first frame.
class OnboardingCubit(
  final OnboardingStore _store, {
  OnboardingDraft? initial,
  final Analytics? analytics,
}) extends Cubit<OnboardingDraft?> {
  this : super(initial);

  static Future<OnboardingCubit> load(
    OnboardingStore store, {
    Analytics? analytics,
  }) async {
    final json = await store.onboardingDraft();
    OnboardingDraft? draft;
    try {
      draft = json == null
          ? null
          : OnboardingDraft.fromJson(jsonDecode(json) as Object?);
    } on FormatException {
      draft = null;
    }
    return OnboardingCubit(store, initial: draft, analytics: analytics);
  }

  /// Saves run one after the other, so the last change is the one kept.
  Future<void> _saving = Future.value();

  /// Whether the last session [sessionChanged] saw was signed in: a
  /// sign-out, not a start signed out, parks the draft.
  var _signedIn = false;

  FirstTrip? _firstTrip;
  FirstTrip? get firstTrip => _firstTrip;
  DinnerReceipt? _receipt;
  DinnerReceipt? get receipt => _receipt;

  /// A free exit never opens the offer. A late sheet result cannot
  /// follow a switch to another list or another signed-in user.
  void endFirstTrip(FirstTrip trip, {DinnerReceipt? showPlans}) {
    if (trip != _firstTrip || trip.dismissed) {
      return;
    }
    trip.dismissed = true;
    if (showPlans != null && showPlans.added.isNotEmpty) {
      _receipt = showPlans;
      _offerPaywall = true;
      paywallOfferListenable.notify();
    }
  }

  /// Set by [finish] until the onboarding paywall is left or skipped.
  /// Not saved: a restart does not offer it again.
  var _offerPaywall = false;

  /// Whether [finish] just ended the guided start and the paywall has
  /// not been left or skipped yet.
  bool get offerPaywall => _offerPaywall;

  /// Fires when [paywallOfferDone] clears the offer, so the router can
  /// leave the paywall. [finish] itself notifies through the cubit's
  /// state, after the draft is gone.
  final paywallOfferListenable = _PaywallOffer();

  /// The paywall was shown and left, or skipped. Does nothing the second
  /// time.
  void paywallOfferDone() {
    if (!_offerPaywall) {
      return;
    }
    _offerPaywall = false;
    _receipt = null;
    paywallOfferListenable.notify();
  }

  /// „Los geht's“ (signed out) or „Haushalt erstellen“ (signed in, no
  /// household): a new draft at the first step, the usage-data question when
  /// this install has not answered it yet. A draft under way is kept, and
  /// one a sign-out parked goes on.
  void start({required bool askUsage, String? ownHouseholdFor}) {
    switch (state) {
      case final draft? when draft.parked:
        emit(
          draft.copyWith(
            parked: false,
            ownHouseholdFor: ownHouseholdFor ?? draft.ownHouseholdFor,
          ),
        );
      case null:
        emit(
          OnboardingDraft(
            step: askUsage ? OnboardingStep.usage : OnboardingStep.who,
            ownHouseholdFor: ownHouseholdFor,
            requestId: const Uuid().v4(),
          ),
        );
      case final draft
          when ownHouseholdFor != null &&
              draft.ownHouseholdFor != ownHouseholdFor:
        emit(draft.copyWith(ownHouseholdFor: ownHouseholdFor));
      case _:
    }
  }

  /// Applies [change] to the draft under way.
  void update(OnboardingDraft Function(OnboardingDraft draft) change) {
    if (state case final draft?) {
      emit(change(draft));
    }
  }

  /// Now at [step]: where a restart resumes.
  void at(OnboardingStep step) => update((d) => d.copyWith(step: step));

  /// Adds [text] as a thing the user needs, unless it is there already (any
  /// case or spacing).
  void addItem(String text, {bool privateList = false}) {
    final trimmed = text.trim().replaceAll(RegExp(r'\s+'), ' ');
    if (trimmed.isEmpty) {
      return;
    }
    update(
      (d) => d.items.any((i) => _same(i.text, trimmed))
          ? d
          : d.copyWith(
              // Mark an early private choice in the same persisted update as
              // its item. A changed pilot must never send it to a group.
              privateList: privateList || d.privateList,
              items: [
                ...d.items,
                DraftItem(id: const Uuid().v4(), text: trimmed),
              ],
            ),
    );
  }

  void removeItem(String text) => update(
    (d) => d.copyWith(items: [...d.items.where((i) => !_same(i.text, text))]),
  );

  bool hasItem(String text) =>
      state?.items.any((i) => _same(i.text, text)) ?? false;

  static bool _same(String a, String b) =>
      a.trim().toLowerCase() == b.trim().toLowerCase();

  /// The user dropped the guided start, or it is done.
  void discard() => emit(null);

  static String? _account(Session session) => switch (session) {
    NeedsHousehold(:final userId) || InHousehold(:final userId) => userId,
    _ => null,
  };

  static bool _knowsList(Session session, String id) =>
      session is InHousehold && session.households.any((h) => h.id == id);

  /// Makes the draft the user's household: creates it with the name and
  /// stores (signed in without one), sets its kind and adds the items. A
  /// user who turns out to be in a household already (they signed in to an
  /// existing account, or joined one) keeps the legacy behaviour. In list
  /// mode an unsaved draft with items always gets its own private list.
  /// Every part can run again after a failure or an app kill: the
  /// server answers a second create with the household there is, and the
  /// items keep their ids. Throws [HouseholdError].
  Future<void> setUp(
    SessionCubit session,
    OnboardingBackend backend, {
    required String defaultName,
    bool firstTrip = false,
  }) async {
    var draft = state;
    if (draft == null) {
      return;
    }
    // A legacy draft may be moved to private storage during this call.
    // Enrollment depends on the choice at the start of setup.
    final personal = firstTrip && draft.privateList;
    final actor = _account(session.state);
    if (actor == null) {
      return;
    }
    bool stillCurrent(OnboardingDraft request) =>
        !isClosed && state == request && _account(session.state) == actor;
    final listMode = switch (session.state) {
      NeedsHousehold(:final independent) ||
      InHousehold(:final independent) => independent,
      _ => false,
    };
    if (draft.privateList && !listMode) {
      throw const HouseholdError(HouseholdProblem.privateListUnavailable);
    }
    final create = switch (session.state) {
      NeedsHousehold() => true,
      InHousehold(independent: true, :final userId) =>
        draft.ownFor(userId) || (!draft.created && draft.items.isNotEmpty),
      // A join request approved during the questions: still its own.
      InHousehold(:final userId) => draft.ownFor(userId),
      _ => false,
    };
    if (create &&
        (!draft.beforeSignIn || (listMode && session.state is InHousehold))) {
      if (listMode && !draft.privateList) {
        draft = draft.copyWith(privateList: true);
        emit(draft);
      }
      if (draft.requestId == null) {
        draft = draft.copyWith(requestId: const Uuid().v4());
        emit(draft);
      }
      final name = draft.name?.trim();
      final id = await session.createHousehold(
        name == null || name.isEmpty ? defaultName : name,
        stores: draft.stores,
        // With the create, not after it: the server turns join approval on
        // for a new club household (job 169b W3) only from the create's kind.
        kind: draft.kind?.name,
        requestId: draft.requestId,
      );
      if (!stillCurrent(draft)) {
        return;
      }
      // A realtime access notification can supersede the create's refresh.
      // Its successful reply then arrives before the session knows the list.
      // Re-read once, without changing the shopper's current selection.
      if (listMode && !_knowsList(session.state, id)) {
        await householdCall(session.refresh);
        if (!stillCurrent(draft)) {
          return;
        }
      }
      // Keep the original request and item ids for the setup retry. A quiet
      // return here would leave the shopper watching the spinner forever.
      if (!_knowsList(session.state, id)) {
        throw const HouseholdError(HouseholdProblem.other);
      }
      draft = draft.copyWith(userId: actor, householdId: id);
      emit(draft);
    }
    final current = session.state;
    if (current is! InHousehold) {
      return;
    }
    if (draft.privateList && !current.independent) {
      throw const HouseholdError(HouseholdProblem.privateListUnavailable);
    }
    // A concurrent switch or revocation must never retarget the draft.
    if (current.independent && !draft.created) {
      if (draft.items.isEmpty) {
        discard();
        return;
      }
      throw const HouseholdError(HouseholdProblem.other);
    }
    final destination = draft.householdId;
    final household = current.independent
        ? current.households.where((h) => h.id == destination).firstOrNull
        : current.household;
    if (household == null) {
      throw const HouseholdError(HouseholdProblem.other);
    }
    final ours = draft.householdId == household.id;
    // A household made before the kind went with the create (job 168c).
    if (ours && !current.independent && household.kind == null) {
      if (draft.kind case final kind?) {
        try {
          await backend.setKind(household.id, kind);
          await householdCall(session.refresh);
        } on HouseholdError catch (e) {
          // Only the answer's echo: a server that refuses the kind (one
          // without „other“, say) must not stop the setup. Offline retries.
          if (e.problem == HouseholdProblem.offline) {
            rethrow;
          }
        }
      }
    }
    if (!stillCurrent(draft)) {
      return;
    }
    await backend.addItems(household.id, draft.items);
    if (!stillCurrent(draft)) {
      return;
    }
    if (!ours) {
      discard();
      return;
    }
    if (current.independent) {
      if (household.listId case final listId?
          when personal &&
              draft.items.isNotEmpty &&
              draft.userId == current.userId) {
        final trip = FirstTrip(
          userId: current.userId,
          householdId: household.id,
          listId: listId,
          itemIds: {for (final item in draft.items) item.id},
        );
        if (trip.matches(session.state)) {
          _firstTrip = trip;
        }
      }
      emit(draft);
      finish(invited: false, offer: !personal);
      return;
    }
    if (draft.laterKinds.isNotEmpty) {
      await _store.saveLaterKinds(current.userId, draft.laterKinds);
    }
    // „Nur ich“ alone has no one to invite.
    if (listEquals(draft.kinds, const [HouseholdKind.solo])) {
      emit(draft);
      finish(invited: false);
      return;
    }
    emit(draft.copyWith(step: OnboardingStep.invite));
  }

  /// The invite step is left, or „Nur ich“ had no one to invite: the
  /// guided start is done, and the Premium offer may follow. [discard]
  /// does not offer it (a sign-in to an existing household, a join).
  void finish({required bool invited, bool offer = true}) {
    if (state case final draft?) {
      analytics?.track('onboarding_completed', {
        'kind': draft.kind?.name ?? 'skipped',
        'kind_count': draft.kinds.length,
        'item_count': draft.items.length,
        'store_count': draft.stores.length,
        'invited': invited,
      });
    }
    final quiet = state == null;
    _offerPaywall = offer;
    discard();
    if (quiet) {
      paywallOfferListenable.notify();
    }
  }

  /// Follows the session: a draft whose household exists belongs to that
  /// user and household only, so a sign-out, an account deletion or
  /// another household drops it. A sign-out also drops the Premium offer,
  /// so the next account on this device does not get it. It does not
  /// notify: the session refresh already reruns the redirect, and a
  /// second run at the page they left would keep that page as a link
  /// (job 486). A draft without a household stays: it waits for a sign-in
  /// on this device, parked by a sign-out (job 486) so that the start
  /// screen shows; signed in again, it goes on.
  void sessionChanged(Session session) {
    final draft = state;
    final signedOut = _signedIn && session is SignedOut;
    _signedIn = session is NeedsHousehold || session is InHousehold;
    if (_firstTrip case final trip?
        when session is! SessionLoading && !trip.matches(session)) {
      _firstTrip = null;
      _receipt = null;
      _offerPaywall = false;
    }
    if (signedOut) {
      _offerPaywall = false;
    }
    if (draft == null) {
      return;
    }
    if (!draft.created) {
      if (signedOut || (_signedIn && draft.parked)) {
        emit(draft.copyWith(parked: signedOut));
      }
      return;
    }
    final keep = switch (session) {
      InHousehold(:final userId, :final household) =>
        userId == draft.userId && household.id == draft.householdId,
      SessionLoading() => true,
      NeedsHousehold() || SignedOut() => false,
    };
    if (!keep) {
      discard();
    }
  }

  /// Saves each change, the null that ends the guided start too.
  @override
  void onChange(Change<OnboardingDraft?> change) {
    super.onChange(change);
    final json = switch (change.nextState) {
      final draft? => jsonEncode(draft.toJson()),
      null => null,
    };
    _saving = _saving.then((_) => _store.saveOnboardingDraft(json));
  }

  /// Waits for the saves so far; for tests.
  Future<void> get saved => _saving;

  @override
  Future<void> close() {
    paywallOfferListenable.dispose();
    return super.close();
  }
}

/// Notifies the router when the onboarding paywall offer is cleared.
class _PaywallOffer() extends ChangeNotifier {
  void notify() => notifyListeners();
}
