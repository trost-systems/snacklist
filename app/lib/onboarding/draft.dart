import 'package:family_groceries/session/new_store.dart';
import 'package:flutter/foundation.dart';

/// Stored by name so an interrupted setup can resume after an upgrade.
enum OnboardingStep() {
  usage,
  who,
  name,
  join,
  stores,
  need,
  heardAbout,
  account,
  setup;

  static OnboardingStep? parse(Object? name) =>
      values.where((s) => s.name == name).firstOrNull;

  /// A step that needs no account: everything before the sign-in.
  bool get beforeAccount => index < account.index;
}

/// One thing the user said they need, kept until the household exists. The
/// [id] is the item's id on the server, so moving it there twice (a retry,
/// a crash in between) adds it once.
@immutable
class const DraftItem({
  required final String id,
  required final String text,
  final String? storeName,
  final bool bought = false,
}) {
  @override
  bool operator ==(Object other) =>
      other is DraftItem &&
      other.id == id &&
      other.text == text &&
      other.storeName == storeName &&
      other.bought == bought;

  @override
  int get hashCode => Object.hash(id, text, storeName, bought);
}

/// Everything the guided start has collected, kept on the device until the
/// household exists (across an app kill), then moved to the server. One per
/// device: before sign-in there is no user to file it under.
@immutable
class const OnboardingDraft({
  /// The step to resume at.
  final OnboardingStep step = OnboardingStep.usage,

  /// The household name as typed; null keeps the one the app suggests.
  final String? name,

  /// The stores picked, in that order.
  final List<NewStore> stores = const [],

  /// What the user needs right now, in the order added.
  final List<DraftItem> items = const [],

  /// Set once the household exists: whose it is, and which. A draft of
  /// another user (someone else signed in on this device) is dropped.
  final String? userId,
  final String? householdId,

  /// The user who started it while a join request waited (its „Eigenen
  /// Haushalt anlegen“, job 168c): for them it makes a household of its
  /// own even when the request is approved first, instead of putting its
  /// items on the joined list. Anyone else signing in gets the existing
  /// household rule.
  final String? ownHouseholdFor,

  /// The create request's id, kept so that a setup run again after an app
  /// kill gets the household the first run made (job 168c); null for
  /// drafts from before.
  final String? requestId,

  /// A sign-out left it (job 486): signed out, the start screen shows
  /// instead of its step until „Los geht's“ takes it up again.
  final bool parked = false,

  /// Position in the private flow, or null until shown. Never store an answer.
  final int? heardAboutPosition,

  /// Set before sign-in. A flag change must not send private items to a group.
  final bool privateList = false,
  final bool guestBackup = false,
}) {
  /// Whether the user is still before the sign-in step.
  bool get beforeSignIn => step.beforeAccount;

  /// Whether the household exists on the server and only the invite step is
  /// left.
  bool get created => householdId != null;

  /// Whether [userId] started it as a household of their own, not made
  /// yet.
  bool ownFor(String userId) => !created && ownHouseholdFor == userId;

  OnboardingDraft copyWith({
    OnboardingStep? step,
    String? Function()? name,
    List<NewStore>? stores,
    List<DraftItem>? items,
    String? userId,
    String? householdId,
    String? ownHouseholdFor,
    String? requestId,
    bool? parked,
    int? heardAboutPosition,
    bool? privateList,
  }) => OnboardingDraft(
    step: step ?? this.step,
    name: name == null ? this.name : name(),
    stores: stores ?? this.stores,
    items: items ?? this.items,
    userId: userId ?? this.userId,
    householdId: householdId ?? this.householdId,
    ownHouseholdFor: ownHouseholdFor ?? this.ownHouseholdFor,
    requestId: requestId ?? this.requestId,
    parked: parked ?? this.parked,
    heardAboutPosition: heardAboutPosition ?? this.heardAboutPosition,
    privateList: privateList ?? this.privateList,
    guestBackup: guestBackup,
  );

  /// HA2 is a single visit. Both route exits and restarts resume past it.
  OnboardingStep get resumeStep =>
      step == OnboardingStep.heardAbout ? OnboardingStep.account : step;

  Map<String, Object?> toJson() => {
    'step': resumeStep.name,
    'heard_about_position': ?heardAboutPosition,
    'name': name,
    'stores': [for (final s in stores) s.toJson()],
    'items': [
      for (final i in items)
        {
          'id': i.id,
          'text': i.text,
          'store': ?i.storeName,
          if (i.bought) 'bought': true,
        },
    ],
    'user_id': userId,
    'household_id': householdId,
    'own_household_for': ownHouseholdFor,
    'request_id': requestId,
    'parked': parked,
    if (privateList) 'private_list': true,
    if (guestBackup) 'guest_backup': true,
  };

  /// The draft in [json], or null when it is not one (a newer build's, a
  /// cut-off write): a guided start that cannot be read starts over.
  static OnboardingDraft? fromJson(Object? json) {
    if (json case {
      'step': final String stepName,
      'name': final String? name,
      'stores': final List<Object?> stores,
      'items': final List<Object?> items,
      'user_id': final String? userId,
      'household_id': final String? householdId,
    }) {
      if (OnboardingStep.parse(stepName) case final step?) {
        return OnboardingDraft(
          step: step,
          name: name,
          stores: [...stores.map(NewStore.fromJson).nonNulls],
          items: [
            for (final item in items)
              if (item case {'id': final String id, 'text': final String text})
                DraftItem(
                  id: id,
                  text: text,
                  bought: item['bought'] == true,
                  storeName: switch (item['store']) {
                    final String name => name,
                    _ => null,
                  },
                ),
          ],
          userId: userId,
          householdId: householdId,
          // Drafts from before job 168c have none.
          ownHouseholdFor: switch (json) {
            {'own_household_for': final String user} => user,
            _ => null,
          },
          requestId: switch (json) {
            {'request_id': final String id} => id,
            _ => null,
          },
          parked: json['parked'] == true,
          heardAboutPosition: switch (json['heard_about_position']) {
            2 => 2,
            3 => 3,
            _ => null,
          },
          privateList: json['private_list'] == true,
          guestBackup: json['guest_backup'] == true,
        );
      }
    }
    return null;
  }

  @override
  bool operator ==(Object other) =>
      other is OnboardingDraft &&
      other.step == step &&
      other.name == name &&
      listEquals(other.stores, stores) &&
      listEquals(other.items, items) &&
      other.userId == userId &&
      other.householdId == householdId &&
      other.ownHouseholdFor == ownHouseholdFor &&
      other.requestId == requestId &&
      other.parked == parked &&
      other.heardAboutPosition == heardAboutPosition &&
      other.privateList == privateList &&
      other.guestBackup == guestBackup;

  @override
  int get hashCode => Object.hash(
    step,
    name,
    Object.hashAll(stores),
    Object.hashAll(items),
    userId,
    householdId,
    ownHouseholdFor,
    requestId,
    parked,
    heardAboutPosition,
    privateList,
    guestBackup,
  );
}
