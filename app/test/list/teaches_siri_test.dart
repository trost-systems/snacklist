import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/shell/list_scope.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  const home = Household(id: 'home', name: 'Zuhause', isDefault: true);
  const club = Household(id: 'club', name: 'Sommerfest');
  const session = InHousehold('peter', club, [home, club]);

  test('a display fallback after removal never teaches Siri private names', () {
    const shown = Household(
      id: 'home',
      name: 'Gifts',
      listId: 'private',
      isDefault: true,
      capturePaused: true,
    );
    expect(
      teachesSiri(const InHousehold('peter', shown, [shown]), 'home'),
      isFalse,
    );
  });

  test("Siri learns item names from the default household's list only", () {
    expect(teachesSiri(session, 'home'), isTrue);
    expect(teachesSiri(session, 'club'), isFalse);
    expect(teachesSiri(const NeedsHousehold('peter'), 'home'), isFalse);
  });
}
