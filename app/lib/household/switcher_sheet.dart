import 'dart:async';

import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/household/household_switcher.dart';
import 'package:family_groceries/household/list_contacts.dart';
import 'package:family_groceries/household/member_tiles.dart';
import 'package:family_groceries/household/sharing_sheet.dart';
import 'package:family_groceries/household/switcher_household.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/list_holds.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

Future<void> showSwitcherSheet(BuildContext context, {SwitcherPage? initial}) {
  // Fresh counts while the sheet opens; offline it shows the last ones.
  unawaited(context.read<SessionCubit>().refresh().catchError((Object _) {}));
  final holds = context.read<ListHolds>();
  return showSharingSheet(
    context,
    RepositoryProvider<ListHolds>.value(
      value: holds,
      child: SwitcherSheet(initial: initial),
    ),
  );
}

/// Which page the switcher sheet shows.
sealed class const SwitcherPage() {
  /// Where back goes; null on the first page, where back closes the sheet.
  SwitcherPage? get back => switch (this) {
    HouseholdsPage() => null,
    MembersPage() => const HouseholdsPage(),
    InvitePage(:final householdId) => MembersPage(householdId),
  };
}

/// The user's households, as the household sheet shows them.
final class const HouseholdsPage() extends SwitcherPage;

/// A page of one household, which [SwitcherHousehold] shows.
sealed class const HouseholdPage(final String householdId) extends SwitcherPage;

/// A household's members and its open person invites.
final class const MembersPage(super.householdId) extends HouseholdPage;

/// "Leute einladen" for a household: person invites and the group link.
final class const InvitePage(super.householdId) extends HouseholdPage;

class const SwitcherSheet({final SwitcherPage? initial, super.key})
    extends StatefulWidget {
  @override
  State<SwitcherSheet> createState() => _SwitcherSheetState();
}

class _SwitcherSheetState() extends State<SwitcherSheet> {
  late final ListHolds _holds = context.read<ListHolds>();

  /// The household shown when the sheet opened, and its list, whose open
  /// items count better than the server's last answer.
  String? _shownId;
  ListCubit? _shownList;

  late SwitcherPage _page = widget.initial ?? const HouseholdsPage();
  // Accepting switches the list underneath the modal. Hold the outgoing
  // picker in place while it closes, instead of reflowing it mid-dismissal.
  InHousehold? _joining;

  @override
  void initState() {
    super.initState();
    if (context.read<SessionCubit>().state case InHousehold(:final household)) {
      _shownId = household.id;
      _shownList = _holds.hold(household.id);
    }
  }

  @override
  void dispose() {
    if (_shownId case final id?) {
      _holds.release(id);
    }
    super.dispose();
  }

  void _go(SwitcherPage page) => setState(() {
    _page = page;
  });

  @override
  Widget build(BuildContext context) {
    final session = context.watch<SessionCubit>().state;
    if (session is! InHousehold) {
      return const SizedBox.shrink();
    }
    final l10n = AppLocalizations.of(context);
    Household? householdOf(String id) =>
        session.households.where((h) => h.id == id).firstOrNull;
    // A household left or removed meanwhile: the households show.
    final page = switch (_page) {
      HouseholdPage(:final householdId) when householdOf(householdId) == null =>
        const HouseholdsPage(),
      InvitePage(:final householdId)
          when !(householdOf(householdId)?.role.manages ?? false) =>
        MembersPage(householdId),
      final page => page,
    };
    final previous = page.back;
    final backTo = switch (page) {
      HouseholdsPage() => null,
      MembersPage() => l10n.listsTitle,
      InvitePage(:final householdId) => householdOf(householdId)?.label(l10n),
    };

    // The system back goes a page back; a tap beside the sheet, Escape, a
    // drag down or ✕ closes it from any page.
    final view = BackButtonListener(
      onBackButtonPressed: () async {
        if (previous case final back?) {
          _go(back);
          return true;
        }
        return false;
      },
      child: SafeArea(
        key: const ValueKey('switcher-sheet'),
        // Back and Schließen stay put while a long page scrolls under them.
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SharingHeader(
              title: switch (page) {
                HouseholdsPage() => l10n.listsTitle,
                MembersPage(:final householdId) => householdOf(
                  householdId,
                )!.pickerLabel(l10n, session.households),
                InvitePage() => l10n.switcherInvite,
              },
              back: switch ((previous, backTo)) {
                (final back?, final label?) => (
                  label: label,
                  go: () => _go(back),
                ),
                _ => null,
              },
            ),
            Flexible(
              child: SharingPages(
                resize: true,
                page: switch (page) {
                  HouseholdsPage() => AbsorbPointer(
                    absorbing: _joining != null,
                    child: ExcludeFocus(
                      excluding: _joining != null,
                      child: _HouseholdsView(
                        key: const ValueKey('switcher-households'),
                        session: _joining ?? session,
                        onJoining: (pending) {
                          setState(() => _joining = pending ? session : null);
                        },
                        open: (id) => _go(MembersPage(id)),
                      ),
                    ),
                  ),
                  HouseholdPage(:final householdId) => SwitcherHousehold(
                    key: ValueKey('switcher-household-$householdId'),
                    userId: session.userId,
                    household: session.households.firstWhere(
                      (h) => h.id == householdId,
                    ),
                    shown: session.household.id == householdId,
                    page: page,
                    go: _go,
                  ),
                },
              ),
            ),
          ],
        ),
      ),
    );
    return switch (_shownList) {
      final list? => BlocProvider.value(value: list, child: view),
      null => view,
    };
  }
}

class const _HouseholdsView({
  required final InHousehold session,
  required final ValueChanged<String> open,
  required final ValueChanged<bool>? onJoining,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final market = marketColors(context);
    final households = session.households;
    final shown = session.household.id;
    return CustomScrollView(
      shrinkWrap: true,
      slivers: [
        const SliverPadding(padding: EdgeInsets.only(top: HlSpace.s3)),
        SliverToBoxAdapter(
          child: ListOffers(session: session, onJoining: onJoining),
        ),
        SliverReorderableList(
          itemCount: households.length,
          proxyDecorator: liftedRow(context),
          onReorderItem: (from, to) {
            final ids = [for (final h in households) h.id];
            ids.insert(to, ids.removeAt(from));
            unawaited(_reorder(context, ids));
          },
          itemBuilder: (context, i) {
            final household = households[i];
            final isShown = household.id == shown;
            final title = household.pickerLabel(l10n, households);
            return ReorderableRow(
              key: ValueKey(household.id),
              index: i,
              count: households.length,
              move: (to) {
                final ids = [for (final h in households) h.id];
                ids.insert(to, ids.removeAt(i));
                unawaited(_reorder(context, ids));
              },
              builder: (moves) => householdTile(
                context,
                moveActions: moves,
                household: household,
                pickerDetail: household.pickerDetail(l10n, households),
                shown: isShown,
                trailing: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    IconButton(
                      key: ValueKey('manage-list-${household.listId}'),
                      tooltip: l10n.flatListInfo(title),
                      style: marketMenuIcon(market),
                      icon: const Icon(Icons.more_horiz),
                      onPressed: () => open(household.id),
                    ),
                  ],
                ),
                onTap: () {
                  final cubit = context.read<SessionCubit>();
                  Navigator.of(context).pop();
                  unawaited(cubit.switchTo(household.id));
                },
              ),
            );
          },
        ),
        SliverList.list(children: householdSheetTail(context, session)),
        const SliverPadding(padding: EdgeInsets.only(bottom: HlSpace.s3)),
      ],
    );
  }

  static Future<void> _reorder(BuildContext context, List<String> ids) {
    final session = context.read<SessionCubit>();
    return tellRefusal(context, () => session.reorderLists(ids));
  }
}

/// A row that long-press then drag moves within its
/// [SliverReorderableList], and that screen readers move with "Nach oben"
/// and "Nach unten" ([move] gets the new index).
class const ReorderableRow({
  required final int index,
  required final int count,
  required final ValueChanged<int> move,
  required final Widget Function(Map<CustomSemanticsAction, VoidCallback>)
  builder,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return ReorderableDelayedDragStartListener(
      index: index,
      child: builder({
        if (index > 0)
          CustomSemanticsAction(label: l10n.listMoveUp): () => move(index - 1),
        if (index < count - 1)
          CustomSemanticsAction(label: l10n.listMoveDown): () =>
              move(index + 1),
      }),
    );
  }
}

/// A row while it is dragged: lifted off the sheet on the sheet's own
/// surface.
ReorderItemProxyDecorator liftedRow(BuildContext context) {
  // The overlay is above the sheet's MarketScope.
  final palette = marketPalette(context);

  return (child, _, _) => MarketSurface(
    palette: palette,
    child: Material(
      color: palette.of(Theme.of(context).brightness).paper,
      child: child,
    ),
  );
}
