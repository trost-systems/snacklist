import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// What the list screen shows of other features; the shell provides it
/// (`ShellListParts`). Without it (tests, Widgetbook) the list shows none
/// of it ([listParts]).
abstract interface class ListParts() {
  /// Opens the households sheet.
  Future<void> openHouseholds(BuildContext context);

  /// Opens the switcher sheet (flag `list-declutter`).
  Future<void> openSwitcher(BuildContext context);

  /// In place of the first-time checklist under a new private list.
  Widget? firstTrip(BuildContext context);
}

/// The [ListParts] above [context], or none of them.
ListParts listParts(BuildContext context) =>
    context.read<ListParts?>() ?? const _NoParts();

final class const _NoParts() implements ListParts {
  @override
  Future<void> openHouseholds(BuildContext context) async {}

  @override
  Future<void> openSwitcher(BuildContext context) async {}

  @override
  Widget? firstTrip(BuildContext context) => null;
}
