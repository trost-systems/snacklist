import 'package:family_groceries/design/field_border.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_first.dart';
import 'package:family_groceries/design/market_form.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/add_sheet/add_sheet.dart';
import 'package:family_groceries/list/add_sheet/market_picker.dart';
import 'package:family_groceries/list/add_sheet/market_suggestion.dart';
import 'package:family_groceries/list/add_sheet/suggestion.dart';
import 'package:family_groceries/list/catalog/catalog_index.dart';
import 'package:family_groceries/list/catalog/household_index.dart';
import 'package:family_groceries/list/catalog/suggest_entries.dart';
import 'package:family_groceries/list/model.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

/// Before sign-in, reuse the full-height picker with only the local
/// catalogue. The draft keeps one plain line per choice. No household
/// history, requests or real list writes are involved at this stage.
class const FirstListPicker({required final List<String> items, super.key})
    extends StatefulWidget {
  @override
  State<FirstListPicker> createState() => _FirstListPickerState();
}

typedef _Choice = ({ParsedEntry entry, String line, SuggestionSource source});

class _FirstListPickerState() extends State<FirstListPicker> {
  final _text = TextEditingController();
  final _selected = GlobalKey();
  int? _active;
  var _closing = false;

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  List<_Choice> _rows(AppLocalizations t) {
    final text = _text.text.trim();
    if (text.isEmpty) {
      final names = {
        ...firstGroceries(t),
        ...t.needStaples.split(',').map((w) => w.trim()),
      };
      return [
        for (final name in names)
          if (name.isNotEmpty && !_already(name))
            (
              entry: ParsedEntry(name: name),
              line: name,
              source: SuggestionSource.catalog,
            ),
      ];
    }
    final catalog = CatalogIndex.bundled;
    return [
      for (final (source, entry) in suggestRows(
        text,
        catalog: catalog,
        household: HouseholdIndex.empty,
        language: catalog.languageFor(t.localeName),
      ))
        (
          entry: entry, source: source,
          // Retain exactly what the shopper entered for the literal row.
          line: source == SuggestionSource.typed
              ? text
              : [
                  ?entry.quantity,
                  entry.name,
                  ?entry.brand,
                  ?entry.properties,
                ].join(' '),
        ),
    ];
  }

  bool _already(String text) => widget.items.any(
    (item) =>
        item.toLowerCase() ==
        text.trim().replaceAll(RegExp(r'\s+'), ' ').toLowerCase(),
  );

  void _pop([String? line]) {
    if (_closing || !(ModalRoute.of(context)?.isCurrent ?? false)) {
      return;
    }
    _closing = true;
    Navigator.of(context).pop(line);
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final colors = marketColors(context);
    final query = _text.text;
    final rows = _rows(t);
    final current = _active ?? 0;
    void move(int delta) {
      if (rows.isEmpty || !_text.value.composing.isCollapsed) {
        return;
      }
      setState(() => _active = (current + delta) % rows.length);
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (_selected.currentContext case final target?) {
          Scrollable.ensureVisible(target, alignment: delta > 0 ? 1 : 0);
        }
      });
    }

    final picker = MarketPicker(
      query: query,
      saved: const [],
      savedRow: (_) => const SizedBox.shrink(),
      notes: const [],
      options: [
        for (final (i, row) in rows.indexed)
          KeyedSubtree(
            key: i == current ? _selected : null,
            child: MarketSuggestion(
              key: ValueKey('first-choice-$i'),
              colors: colors,
              draft: row.source == SuggestionSource.typed,
              entry: row.entry,
              origin: _already(row.line)
                  ? t.suggestionsExisting
                  : sourceLabel(t, row.source),
              variantFirst: true,
              selected: i == current,
              navigated: _active != null,
              onTap: () => _pop(row.line),
            ),
          ),
      ],
    );
    final field = InputDecorationTheme(
      data: marketInputs(colors),
      child: HintNamed(
        controller: _text,
        hint: t.addFieldHint,
        field: TextField(
          key: const ValueKey('onboarding-need-field'),
          controller: _text,
          autofocus: true,
          autofillHints: null,
          textCapitalization: TextCapitalization.sentences,
          textInputAction: TextInputAction.done,
          inputFormatters: [LengthLimitingTextInputFormatter(120)],
          style: MarketType.row.copyWith(color: colors.text),
          decoration: InputDecoration(
            hintText: t.addFieldHint,
            prefixIcon: const Icon(Icons.search),
          ),
          onChanged: (_) => setState(() => _active = null),
          onSubmitted: (line) {
            if (line.trim().isEmpty && _active == null) {
              _pop();
            } else if (line != query || current >= rows.length) {
              // A keyboard can commit the last edit and submit before
              // the next frame. Never apply the previous rows.
              _pop(line);
            } else {
              _pop(rows[current].line);
            }
          },
        ),
      ),
    );

    return CallbackShortcuts(
      bindings: {
        const SingleActivator(LogicalKeyboardKey.arrowDown): () => move(1),
        const SingleActivator(LogicalKeyboardKey.arrowUp): () => move(-1),
        const SingleActivator(LogicalKeyboardKey.escape): _pop,
      },
      child: LayoutBuilder(
        builder: (context, bounds) {
          final size = MediaQuery.textScalerOf(context)
              .scale(MarketTokens.body);
          final compact = bounds.maxHeight < 156 + size * 3;
          // A wide, shallow viewport can have less than two touch targets
          // above the keyboard. Leave the field mounted across size changes.
          final across =
              bounds.maxHeight < 90 + size * 2 && bounds.maxWidth >= 500;
          return Flex(
            direction: across ? Axis.horizontal : Axis.vertical,
            children: [
              if (!compact)
                PickerHeading(onClose: _pop, added: null)
              else
                const SizedBox.shrink(),
              Expanded(child: picker),
              ConstrainedBox(
                constraints: BoxConstraints(
                  maxWidth: across ? bounds.maxWidth * .45 : bounds.maxWidth,
                  maxHeight: bounds.maxHeight,
                ),
                child: Padding(
                  padding: EdgeInsets.all(compact ? HlSpace.s1 : HlSpace.s3),
                  child: Row(
                    children: [
                      if (compact)
                        IconButton(
                          key: const ValueKey('add-sheet-grabber'),
                          tooltip: t.suggestionsClose,
                          style: marketControl(colors, title: true).copyWith(
                            minimumSize: const WidgetStatePropertyAll(
                              Size.square(HlSize.target),
                            ),
                          ),
                          icon: const Icon(Icons.expand_more, size: 26),
                          onPressed: _pop,
                        )
                      else
                        const SizedBox.shrink(),
                      Expanded(child: field),
                    ],
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}
