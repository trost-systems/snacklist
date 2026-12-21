import 'dart:math' as math;

import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/add_sheet/add_sheet.dart';
import 'package:family_groceries/list/add_sheet/market_suggestion.dart';
import 'package:family_groceries/list/add_sheet/suggestion.dart';
import 'package:family_groceries/list/catalog/catalog_index.dart';
import 'package:family_groceries/list/catalog/household_index.dart';
import 'package:family_groceries/list/catalog/suggest_entries.dart';
import 'package:family_groceries/list/model.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:snacklist_widgetbook/src/market/palette.g.dart';

export 'package:family_groceries/list/add_sheet/market_suggestion.dart'
    show MarketSuggestion;

enum EntryStyle() {
  item,
  action,
}

/// The real on-device parser with a tiny, fictional purchase history.
/// The mobile study starts with two visible choices in a scrollable list.
/// Pass [comparison] to replay the original two-result label test. Its last
/// selection stays local. The paired studio demo exercises the full list.
class const MarketEntryStudy({
  required final MarketPalette palette,
  final EntryStyle? comparison,
  super.key,
}) extends StatefulWidget {
  @override
  State<MarketEntryStudy> createState() => _MarketEntryStudyState();
}

class _MarketEntryStudyState() extends State<MarketEntryStudy> {
  final _text = TextEditingController();
  final _focus = FocusNode();
  final _options = ScrollController(keepScrollOffset: false);
  String? _locale;
  late HouseholdIndex _household;
  // Null means the implicit first choice. Arrow keys make it explicit.
  int? _active;
  var _expanded = false;
  final _selected = GlobalKey();
  ParsedEntry? _last;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final language = Localizations.localeOf(context).languageCode;
    if (language == _locale) {
      return;
    }
    _locale = language;
    final de = language == 'de';
    _text.text = de ? '2 hafer' : '2 oat';
    _active = null;
    _expanded = false;
    _last = null;
    final milk = de ? 'Hafermilch' : 'Oat milk';
    _household = HouseholdIndex(
      history: [
        for (final (index, variant) in [
          'Barista',
          if (widget.comparison == null) ...[
            if (de) 'Ungesüßt' else 'Unsweetened',
            if (de) 'Vanille' else 'Vanilla',
          ],
        ].indexed)
          (
            name: milk,
            normalizedName: normalizeItemName(milk),
            brand: null,
            properties: variant,
            quantity: '1',
            at: DateTime.utc(2026, 12, 12 - index),
          ),
      ],
    );
  }

  @override
  void dispose() {
    _text.dispose();
    _focus.dispose();
    _options.dispose();
    super.dispose();
  }

  List<(SuggestionSource, ParsedEntry)> _choices() => suggestRows(
    _text.text,
    catalog: CatalogIndex.bundled,
    household: _household,
    language: _locale ?? 'en',
    limit: widget.comparison == null ? mergedRows : 2,
  );

  void _reset([ParsedEntry? chosen]) {
    setState(() {
      _text.clear();
      _active = null;
      _expanded = false;
      _last = chosen;
    });
    _focus.requestFocus();
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final colors = widget.palette.of(Theme.of(context).brightness);
    final rows = _choices();
    final mobile = widget.comparison == null;
    final ink = MarketType.row.copyWith(color: colors.text);
    void move(int delta) {
      if (rows.isNotEmpty && _text.value.composing.isCollapsed) {
        setState(() => _active = ((_active ?? 0) + delta) % rows.length);
        WidgetsBinding.instance.addPostFrameCallback((_) {
          final target = _selected.currentContext;
          if (target != null) {
            Scrollable.ensureVisible(target, alignment: delta > 0 ? 1 : 0);
          }
        });
      }
    }

    final choices = [
      for (final (i, (source, entry)) in rows.indexed)
        Padding(
          key: i == _active ? _selected : null,
          padding: const EdgeInsets.symmetric(horizontal: 6),
          child: MarketSuggestion(
            colors: colors,
            entry: entry,
            origin: sourceLabel(t, source),
            actionLabel:
                widget.comparison == EntryStyle.action &&
                    source == SuggestionSource.typed
                ? (t.localeName.startsWith('de')
                      ? '„${_text.text.trim()}“ hinzufügen'
                      : 'Add “${_text.text.trim()}”')
                : null,
            variantFirst: mobile,
            selected: i == (_active ?? 0),
            navigated: _active != null,
            onTap: () => _reset(entry),
          ),
        ),
    ];
    return Material(
      color: colors.paper,
      borderRadius: BorderRadius.circular(HlSpace.s5),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(6, HlSpace.s3, 6, 10),
        child: DefaultTextStyle(
          style: ink,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (mobile && choices.length > 2)
                _MobileOptions(
                  query: _text.text,
                  controller: _options,
                  colors: colors,
                  expanded: _expanded,
                  onToggle: () => setState(() => _expanded = !_expanded),
                  children: choices,
                )
              else
                ...choices,
              if (rows.isEmpty)
                Padding(
                  padding: const EdgeInsets.all(HlSpace.s3),
                  child: Semantics(
                    liveRegion: true,
                    child: Text(switch (_last) {
                      final item? => t.itemAdded(
                        [
                          optionTitle(item),
                          if (mobile) ?item.properties,
                        ].join(' · '),
                      ),
                      null => t.typeToSuggest,
                    }),
                  ),
                ),
              const SizedBox(height: 6),
              CallbackShortcuts(
                bindings: {
                  const SingleActivator(LogicalKeyboardKey.arrowDown): () =>
                      move(1),
                  const SingleActivator(LogicalKeyboardKey.arrowUp): () =>
                      move(-1),
                  const SingleActivator(LogicalKeyboardKey.escape): () {
                    _reset();
                    _focus.unfocus();
                  },
                },
                child: MarketEntryField(
                  colors: colors,
                  controller: _text,
                  focus: _focus,
                  onClear: _reset,
                  onChanged: (_) => setState(() {
                    _active = null;
                    _expanded = false;
                    _last = null;
                  }),
                  onSubmit: (_) {
                    if (!_text.value.composing.isCollapsed) {
                      return;
                    }
                    final current = _choices();
                    if (current.isEmpty) {
                      _focus.unfocus();
                    } else {
                      _reset(current[_active ?? 0].$2);
                    }
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Bound the viewport, never the number of suggestions returned. A change
/// to the query resets scroll position, while More preserves it.
class const _MobileOptions({
  required final String query,
  required final ScrollController controller,
  required final MarketColors colors,
  required final bool expanded,
  required final VoidCallback onToggle,
  required final List<Widget> children,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final de = Localizations.localeOf(context).languageCode == 'de';
    final count = children.length;
    final height =
        MediaQuery.sizeOf(context).height -
        MediaQuery.viewInsetsOf(context).bottom;
    // Reserve room for the cover, disclosure and field. At larger type
    // naturally wrapped rows stay scrollable in the same footprint.
    final extent = optionHeight(context);
    final capacity = ((height - 190) / extent).floor().clamp(1, 5);
    final canExpand = capacity > 2;
    final style = ButtonStyle(
      foregroundColor: WidgetStatePropertyAll(colors.text),
      minimumSize: const WidgetStatePropertyAll(
        Size(HlSize.target, HlSize.target),
      ),
    );
    return TextFieldTapRegion(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 8),
            child: Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                Text(
                  de ? '$count Treffer' : '$count results',
                  style: TextStyle(
                    color: colors.detail,
                    fontSize: MarketTokens.detail,
                  ),
                ),
                if (canExpand)
                  Semantics(
                    expanded: expanded,
                    child: TextButton.icon(
                      onPressed: onToggle,
                      iconAlignment: IconAlignment.end,
                      icon: Icon(
                        expanded ? Icons.expand_more : Icons.expand_less,
                      ),
                      label: Text(
                        expanded
                            ? (de ? 'Weniger' : 'Less')
                            : (de ? 'Mehr' : 'More'),
                      ),
                      style: style,
                    ),
                  )
                else
                  // At large type a third row would cover the input. Offer
                  // a tap to page through the same list alongside swiping.
                  ListenableBuilder(
                    listenable: controller,
                    builder: (context, _) {
                      final end =
                          controller.hasClients &&
                          controller.position.hasContentDimensions &&
                          controller.position.extentAfter == 0;
                      return TextButton.icon(
                        onPressed: () {
                          final pos = controller.position;
                          controller.jumpTo(
                            end
                                ? 0
                                : math.min(
                                    pos.maxScrollExtent,
                                    pos.pixels + pos.viewportDimension,
                                  ),
                          );
                        },
                        iconAlignment: IconAlignment.end,
                        icon: Icon(end ? Icons.expand_less : Icons.expand_more),
                        label: Text(
                          end
                              ? (de ? 'Anfang' : 'Top')
                              : (de ? 'Weiter' : 'Next'),
                        ),
                        style: style,
                      );
                    },
                  ),
              ],
            ),
          ),
          ConstrainedBox(
            constraints: BoxConstraints(
              maxHeight: extent * (expanded ? capacity : math.min(2, capacity)),
            ),
            child: RawScrollbar(
              controller: controller,
              thumbVisibility: true,
              thumbColor: colors.detail,
              thickness: 3,
              radius: const Radius.circular(2),
              child: ScrollConfiguration(
                behavior: ScrollConfiguration.of(context)
                    .copyWith(scrollbars: false),
                child: SingleChildScrollView(
                  key: ValueKey(query),
                  controller: controller,
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: children,
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Reserve the whole field for typing and the contextual clear action.
/// Put keyboard focus around the field without changing its dimensions.
class const MarketEntryField({
  required final MarketColors colors,
  required final TextEditingController controller,
  required final FocusNode focus,
  required final VoidCallback onClear,
  required final ValueChanged<String> onChanged,
  required final ValueChanged<String> onSubmit,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final radius = marketCorners(MarketTokens.round, MarketTokens.tight);
    return ListenableBuilder(
      listenable: focus,
      builder: (context, child) => Container(
        padding: const EdgeInsets.all(3),
        decoration: BoxDecoration(
          borderRadius: radius + BorderRadius.circular(5),
          border: Border.all(
            width: 3,
            color: focus.hasFocus ? colors.focus : Colors.transparent,
          ),
        ),
        child: child,
      ),
      child: Container(
        decoration: BoxDecoration(
          borderRadius: radius,
          border: Border.all(color: colors.text, width: HlBorder.width),
        ),
        constraints: const BoxConstraints(minHeight: 54),
        padding: const EdgeInsets.only(left: HlSpace.s3),
        child: Row(
          children: [
            Expanded(
              child: TextField(
                controller: controller,
                focusNode: focus,
                autofillHints: null,
                textInputAction: TextInputAction.next,
                onEditingComplete: () {},
                onChanged: onChanged,
                onSubmitted: onSubmit,
                cursorColor: colors.focus,
                style: TextStyle(
                  fontFamily: HlFont.sans,
                  fontSize: MarketTokens.body,
                  fontWeight: FontWeight.w500,
                  color: colors.text,
                ),
                decoration:
                    InputDecoration.collapsed(
                      hintText: t.addFieldHint,
                      hintStyle: TextStyle(color: colors.detail),
                    ).copyWith(
                      enabledBorder: InputBorder.none,
                      focusedBorder: InputBorder.none,
                      filled: false,
                    ),
              ),
            ),
            if (controller.text.isNotEmpty)
              IconButton(
                tooltip: t.clearInput,
                onPressed: onClear,
                icon: Icon(Icons.close, color: colors.detail),
              ),
          ],
        ),
      ),
    );
  }
}
