import 'package:family_groceries/session/list_title.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

TextEditingValue limit(String text) => const ListTitleLimit().formatEditUpdate(
  TextEditingValue.empty,
  TextEditingValue(text: text),
);

void main() {
  const family = '👨‍👩‍👧‍👦';

  test('a name within 60 code points stays as typed', () {
    final name = '${'A' * 53}$family';
    expect(name.runes.length, 60);
    expect(limit(name).text, name);
    expect(validListTitle(name), isTrue);
  });

  test('past 60 code points whole characters go, never half an emoji', () {
    final cut = limit('${'A' * 54}$family');
    expect(cut.text, 'A' * 54);
    expect(cut.selection, const TextSelection.collapsed(offset: 54));
    expect(validListTitle(cut.text), isTrue);
    expect(limit('${'A' * 59}é🙂').text, '${'A' * 59}é');
  });
}
