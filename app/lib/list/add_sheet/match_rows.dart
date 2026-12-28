import 'package:family_groceries/list/catalog/catalog_index.dart';
import 'package:family_groceries/list/catalog/suggest_entries.dart';
import 'package:family_groceries/list/model.dart';

/// Job 324 (AM2): an item already on the list that
/// is the same thing as what is typed, shown in the add sheet as what one
/// tap does with it.
sealed class const MatchRow() {
  Item get item;
}

/// Ticks the open [item] off.
final class const TickRow(@override final Item item) extends MatchRow;

/// Puts the ticked [item] back on the list, as it was.
final class const ReaddRow(@override final Item item) extends MatchRow;

/// The picker lists every open variant as a live row. When there are no
/// open matches it offers the three most recently used items to add back.
List<MatchRow> matchRowsFor(List<Item> open, List<Item> ticked) =>
    open.isNotEmpty
    ? open.map(TickRow.new).toList()
    : ticked.take(3).map(ReaddRow.new).toList();

/// Finds the items of a list that are the same thing as a typed name: the
/// same canonical key ([canonicalKeyOf], on the device for both sides),
/// whatever their brand and details. "Milch" is not "Hafermilch".
final class ItemMatcher(final CatalogIndex catalog) {
  final _keys = <String, String>{};

  /// [name]'s key, kept per name: typing asks for every item on each key.
  String keyOf(String name) => _keys[name] ??= canonicalKeyOf(name, catalog);

  (Map<String, Item>, List<Item>)? _recent;

  /// The open items with [name]'s key, oldest first, and the recently used
  /// ones ([recentlyUsed], which leaves out a thing open again).
  ({List<Item> open, List<Item> ticked}) matches(
    String name,
    Map<String, Item> items,
  ) {
    final key = keyOf(name);
    if (key.isEmpty) {
      return (open: const [], ticked: const []);
    }
    final recent = switch (_recent) {
      (final of, final rows) when identical(of, items) => rows,
      _ => recentlyUsed(items.values),
    };
    _recent = (items, recent);
    return (
      open: [
        for (final item in items.values)
          if (item.status == ItemStatus.active && keyOf(item.name) == key) item,
      ]..sort(_oldestFirst),
      ticked: [
        for (final item in recent)
          if (keyOf(item.name) == key) item,
      ],
    );
  }

  static int _oldestFirst(Item a, Item b) {
    final byCreated = a.createdAt.compareTo(b.createdAt);
    return byCreated != 0 ? byCreated : a.id.compareTo(b.id);
  }
}
