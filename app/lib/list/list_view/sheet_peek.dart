import 'package:family_groceries/list/model.dart';
import 'package:flutter/foundation.dart';

/// How a row of the list behind the open AE2 sheet (flag
/// `add-ae2-list-peeks`, job 490) is marked: [added] in this opening, or
/// the [match] of what is typed.
enum PeekMark() {
  added,
  match,
  inSheet,
}

/// The marks of the list behind the open AE2 sheet, as the add sheet's state
/// gives them. Equal when they show the same, so a key that changes nothing
/// on the list rebuilds nothing.
@immutable
final class const PeekMarks({
  /// Item id to its mark.
  final Map<String, PeekMark> marks = const {},

  /// The row kept in view: the match while typing, else the latest add.
  final String? target,
}) {
  /// The id of the match of what is typed; null for none.
  String? get match =>
      marks.entries.where((e) => e.value == PeekMark.match).firstOrNull?.key;

  @override
  bool operator ==(Object other) =>
      other is PeekMarks &&
      mapEquals(other.marks, marks) &&
      other.target == target;

  @override
  int get hashCode => Object.hash(
    Object.hashAllUnordered(marks.entries.map((e) => (e.key, e.value))),
    target,
  );
}

/// The list behind the open AE2 sheet: the whole list, its rows [marks]ed,
/// its end padded by the sheet, [sheetExtent] tall; a tap on it [onTap]s.
/// Only the match takes its own taps (job 498): its checkbox ticks through
/// the sheet ([onTickMatch]), its name closes the sheet and opens the editor.
@immutable
final class const SheetPeek({
  required final PeekMarks marks,
  required final ValueListenable<double> sheetExtent,
  required final VoidCallback onTap,
  required final ValueChanged<Item> onTickMatch,
});
