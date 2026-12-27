import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' show StringCharacters;

/// The longest list title, in characters (code points, as Postgres'
/// char_length counts them).
const maxListTitle = 60;

/// Whether [name] is a list title the server takes: 1 to 60
/// characters once trimmed.
bool validListTitle(String name) {
  final length = name.trim().runes.length;
  return length >= 1 && length <= maxListTitle;
}

/// Keeps a list title field within [maxListTitle] code points, the
/// server's count, cutting whole characters. A field's maxLength counts
/// characters, and an emoji can be several code points: a name the field
/// took and its counter showed as fitting was refused.
class const ListTitleLimit() extends TextInputFormatter {
  @override
  TextEditingValue formatEditUpdate(
    TextEditingValue oldValue,
    TextEditingValue newValue,
  ) {
    if (newValue.text.runes.length <= maxListTitle) {
      return newValue;
    }
    var runes = 0;
    final kept = newValue.text.characters
        .takeWhile((c) => (runes += c.runes.length) <= maxListTitle)
        .string;
    return TextEditingValue(
      text: kept,
      selection: TextSelection.collapsed(offset: kept.length),
    );
  }
}
