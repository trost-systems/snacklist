import 'package:family_groceries/household/household_switcher.dart';
import 'package:family_groceries/household/switcher_sheet.dart';
import 'package:family_groceries/list/list_parts.dart';
import 'package:family_groceries/shell/first_trip_slot.dart';
import 'package:material_ui/material_ui.dart';

/// The household switcher and onboarding slot on the list screen.
final class const ShellListParts() implements ListParts {
  @override
  Future<void> openHouseholds(BuildContext context) =>
      showHouseholdSheet(context);

  @override
  Future<void> openSwitcher(BuildContext context) => showSwitcherSheet(context);

  @override
  Widget? firstTrip(BuildContext context) => FirstTripSlot.maybeOf(context);
}
