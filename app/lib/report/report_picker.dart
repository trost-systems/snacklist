import 'package:family_groceries/design/field_border.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/list_names.dart';
import 'package:family_groceries/report/report_repository.dart';
import 'package:family_groceries/session/account_popup.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// What the picker offers: the shown household's items, lists and name, as
/// they were when the form opened.
@immutable
class const ReportPlaces({
  final List<ItemTarget> items = const [],
  final List<ListTarget> lists = const [],
  final HouseholdTarget? household,
}) {
  /// The shown household and its list, read from [context] above the tabs
  /// (More, the hub). Without a household there is nothing to pick but
  /// somewhere else.
  factory of(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final session = context.read<SessionCubit>().state;
    final household = switch (session) {
      InHousehold(:final household) => household,
      _ => null,
    };
    if (household == null) {
      return const ReportPlaces();
    }
    final list = context.read<ListCubit?>()?.state;
    final lists = list?.catalog.lists ?? const [];
    final names = {for (final l in lists) l.id: listName(l, l10n)};
    final first = lists.firstOrNull?.id;
    final items = [...?list?.allItems.values]
      ..sort((a, b) => a.name.toLowerCase().compareTo(b.name.toLowerCase()));
    return ReportPlaces(
      items: [
        for (final item in items)
          ItemTarget(
            id: item.id,
            name: item.name,
            list: names[item.listOn(first)],
            household: household.name,
          ),
      ],
      lists: [
        for (final l in lists)
          ListTarget(
            id: l.id,
            name: listName(l, l10n),
            household: household.name,
          ),
      ],
      household: HouseholdTarget(id: household.id, name: household.name),
    );
  }
}

/// The picker sheet („Wo ist der Inhalt?“): search, the household's items,
/// lists and name, and somewhere else. The picked place, or null when it
/// was closed.
Future<ReportTarget?> showReportPicker(
  BuildContext context,
  ReportPlaces places,
) => showModalBottomSheet<ReportTarget>(
  context: context,
  useRootNavigator: true,
  isScrollControlled: true,
  useSafeArea: true,
  constraints: const BoxConstraints(maxWidth: 640),
  sheetAnimationStyle: AnimationStyle(
    curve: HlEasing.standard,
    reverseCurve: HlEasing.exit,
    duration: hlMotion(context, HlDuration.medium),
    reverseDuration: hlMotion(context, HlDuration.short),
  ),
  builder: accountPopup(context, (_) => _Picker(places)),
);

class const _Picker(final ReportPlaces places) extends StatefulWidget {
  @override
  State<_Picker> createState() => _PickerState();
}

class _PickerState() extends State<_Picker> {
  final _search = TextEditingController();
  final _editor = GlobalKey();

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);

    final media = MediaQuery.of(context);
    final c = marketColors(context);
    final ink = c.detail;
    final places = widget.places;
    final query = _search.text.trim().toLowerCase();
    bool hit(String name) =>
        query.isEmpty || name.toLowerCase().contains(query);
    final items = places.items.where((i) => hit(i.name)).toList();
    final lists = places.lists.where((l) => hit(l.name)).toList();
    final household = switch (places.household) {
      final h? when hit(h.name) => h,
      _ => null,
    };
    void pick(ReportTarget target) => Navigator.of(context).pop(target);

    Widget heading(String title) => MarketSectionTitle(title);
    Widget close({bool cover = false, bool back = false}) => IconButton(
      key: const ValueKey('report-picker-close'),
      style: marketControl(c, title: true, onCover: cover).copyWith(
        minimumSize: const WidgetStatePropertyAll(Size.square(HlSize.target)),
      ),
      tooltip: l10n.close,
      onPressed: () => Navigator.of(context).pop(),
      icon: Icon(back ? Icons.arrow_back : Icons.close),
    );
    final elsewhere = Padding(
      padding: const EdgeInsets.only(top: HlSpace.s1),
      child: _PickRow(
        key: const ValueKey('report-pick-elsewhere'),
        leading: Icon(Icons.edit_outlined, color: ink),
        label: l10n.reportPickerElsewhere,
        prompt: true,
        onTap: () => pick(const ElsewhereTarget()),
      ),
    );
    final title = MarketHeader(
      palette: marketPalette(context),
      title: l10n.reportWhere,
      showCharacter: false,
      leading: close(cover: true),
      wrapTitle: true,
    );
    return Padding(
      padding: EdgeInsets.only(bottom: media.viewInsets.bottom),
      child: SizedBox(
        height: media.size.height * 1,
        child: Semantics(
          container: true,
          explicitChildNodes: true,
          label: l10n.reportWhere,
          child: LayoutBuilder(
            builder: (context, bounds) {
              // Reserve a result below the keyboard. In a short sheet the
              // close control shares the search line and the alternate
              // destination scrolls with the results. Keep the editor mounted.
              final lineHeight = media.textScaler.scale(16);
              final tight = bounds.maxHeight < 156 + 11 * lineHeight;
              // If even one row no longer fits, let the search travel
              // with the results without losing the text input connection.
              final unpin = bounds.maxHeight < 92 + 1.5 * lineHeight;
              final filtering = tight && query.isNotEmpty;
              // With a landscape keyboard one result may be all that
              // fits. Keep the kind on the row in place of a heading.
              final inline = bounds.maxHeight < 104 + 4 * lineHeight;
              final search = Padding(
                key: _editor,
                padding: EdgeInsets.fromLTRB(
                  16,
                  8,
                  tight ? 8 : 16,
                  tight ? 8 : 0,
                ),
                child: Row(
                  children: [
                    if (tight) close(back: true),
                    Expanded(
                      child: HintNamed(
                        controller: _search,
                        hint: l10n.reportPickerSearch,
                        field: TextField(
                          key: const ValueKey('report-picker-search'),
                          autofillHints: null,
                          controller: _search,
                          textInputAction: TextInputAction.search,
                          onChanged: (_) => setState(() {}),
                          decoration: InputDecoration(
                            hintText: l10n.reportPickerSearch,
                            hintMaxLines: tight ? 1 : 3,
                            prefixIcon: tight ? null : const Icon(Icons.search),
                            suffixIcon: _search.text.isEmpty
                                ? null
                                : IconButton(
                                    key: const ValueKey('report-clear-search'),
                                    tooltip: l10n.marketReportClear,
                                    style: marketMenuIcon(c, quiet: true),
                                    onPressed: () => setState(_search.clear),
                                    icon: const Icon(Icons.clear),
                                  ),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              );
              const line = Divider(indent: 20, endIndent: 16, height: 1);
              return Column(
                key: const ValueKey('report-picker'),
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (tight) const SizedBox.shrink() else title,
                  if (!unpin) search,
                  if (!tight) ...[elsewhere, line],
                  Expanded(
                    child: ListView(
                      padding: EdgeInsets.only(
                        top: tight ? 0 : HlSpace.s2,
                        bottom: HlSpace.s4 + media.padding.bottom,
                      ),
                      children: [
                        if (unpin) search,
                        if (tight && !filtering) ...[elsewhere, line],
                        if (items.isNotEmpty) ...[
                          if (!inline) heading(l10n.reportPickerItems),
                          for (final item in items)
                            _PickRow(
                              key: ValueKey('report-pick-item-${item.id}'),
                              leading: MarketProduct(item.name),
                              label: item.name,
                              detail: inline ? l10n.reportKindItem : null,
                              onTap: () => pick(item),
                            ),
                        ],
                        if (lists.isNotEmpty) ...[
                          if (!inline) heading(l10n.reportPickerLists),
                          for (final list in lists)
                            _PickRow(
                              key: ValueKey('report-pick-list-${list.id}'),
                              leading: Icon(Icons.list_alt, color: ink),
                              label: list.name,
                              detail: inline ? l10n.reportKindList : null,
                              onTap: () => pick(list),
                            ),
                        ],
                        if (household case final household?) ...[
                          if (!inline) heading(l10n.reportPickerListName),
                          _PickRow(
                            key: const ValueKey('report-pick-household'),
                            leading: Icon(Icons.list_alt, color: ink),
                            label: household.name,
                            detail: inline ? (l10n.reportKindList) : null,
                            onTap: () => pick(household),
                          ),
                        ],
                        if (filtering) ...[line, elsewhere],
                      ],
                    ),
                  ),
                ],
              );
            },
          ),
        ),
      ),
    );
  }
}

class const _PickRow({
  required final Widget leading,
  required final String label,
  required final VoidCallback onTap,
  final String? detail,
  final bool prompt = false,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final c = marketColors(context);
    final beside = MediaQuery.sizeOf(context).width >= 480;
    final trailing = beside && detail != null
        ? Text(detail!, style: MarketType.detail.copyWith(color: c.detail))
        : null;
    return MarketMenuRow(
      label: label,
      detail: beside ? null : detail,
      end: prompt && MarketSign.compact(context)
          ? Icon(Icons.edit_outlined, color: c.detail)
          : trailing,
      illustration: ExcludeSemantics(
        child: SizedBox(width: 32, child: Center(child: leading)),
      ),
      onTap: onTap,
    );
  }
}
