import 'package:family_groceries/tips/usage_log.dart';
import 'package:flutter/foundation.dart';

/// An item of the „Erste Schritte“ card (job 168b); [wire] is sent as
/// `checklist_step_done`'s `step`.
enum ChecklistStep(final String wire) {
  /// The list exists, or the user joined it: done from the start.
  started('started'),
  invite('invite'),
  firstShop('first_shop'),
}

typedef ChecklistEntry = ({ChecklistStep step, bool done});

/// The „Erste Schritte“ card: its items for a list, and
/// whether the user [joined] it rather than created it.
@immutable
class const Checklist(
  final List<ChecklistEntry> entries, {
  required final bool joined,
}) {
  /// Only the list owner gets the invitation step.
  factory of(UsageLog log, {required bool owner}) => Checklist([
    (step: ChecklistStep.started, done: true),
    if (owner) (step: ChecklistStep.invite, done: log.saw(Signal.memberJoined)),
    (
      step: ChecklistStep.firstShop,
      // Its line is the gesture sentence: a tick or a saved edit does it
      // (job 204). Logs from before item_ticked only knew a finished shop.
      done: [
        Signal.itemTicked,
        Signal.itemEdited,
        Signal.shopDone,
      ].any(log.saw),
    ),
  ], joined: !owner);

  int get open => entries.where((e) => !e.done).length;

  bool has(ChecklistStep step) => entries.any((e) => e.step == step);

  @override
  bool operator ==(Object other) =>
      other is Checklist &&
      other.joined == joined &&
      listEquals(other.entries, entries);

  @override
  int get hashCode => Object.hash(joined, Object.hashAll(entries));
}
