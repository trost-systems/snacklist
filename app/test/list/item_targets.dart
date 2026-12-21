import 'package:family_groceries/design/hex_checkbox.dart';
import 'package:family_groceries/list/list_view/item_row.dart';
import 'package:flutter_test/flutter_test.dart';

/// The row centre edits. Only the leading control checks off an item.
Finder itemCheckbox(Finder row) =>
    find.descendant(of: row, matching: find.byType(HexCheckbox));

Finder checkboxForItem(String name) => itemCheckbox(
  find.byWidgetPredicate((w) => w is ItemRow && w.item.name == name),
);
