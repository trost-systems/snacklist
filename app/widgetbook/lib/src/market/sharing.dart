import 'dart:async';

import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_confirm.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/household/household_switcher.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:material_ui/material_ui.dart';

/// Exercise the production list rows, their two touch targets and a named
/// confirmation without a session. No contacts, invitations or clipboard.
class const MarketSharingStudy({
  required final MarketPalette palette,
  super.key,
}) extends StatefulWidget {
  @override
  State<MarketSharingStudy> createState() => _MarketSharingStudyState();
}

class _MarketSharingStudyState() extends State<MarketSharingStudy> {
  var _selected = 'home';
  var _managing = 'trip';
  final _invited = <String>{};

  Future<void> _confirm(
    Household list,
    MarketColors c,
    AppLocalizations t,
  ) async {
    final send = await showDialog<bool>(
      context: context,
      builder: (context) => MarketConfirm(
        colors: c,
        question: t.flatConfirmInvite('Lea', list.name),
        explanation: t.marketDirectInvite('Lea'),
        confirm: t.switcherInvite,
        cancel: t.cancel,
      ),
    );
    if (mounted && (send ?? false)) {
      setState(() => _invited.add(list.id));
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final de = t.localeName.startsWith('de');
    final c = widget.palette.of(Theme.of(context).brightness);
    final lists = [
      Household(
        id: 'home',
        listId: 'groceries',
        name: de ? 'Einkauf' : 'Groceries',
        memberCount: 2,
        isDefault: true,
      ),
      Household(
        id: 'trip',
        listId: 'weekend',
        name: de ? 'Hüttenwochenende' : 'Cabin trip',
      ),
    ];
    final current = lists.firstWhere((list) => list.id == _managing);
    final waiting = _invited.contains(current.id);
    return MarketSurface(
      palette: widget.palette,
      child: Material(
        color: c.paper,
        child: Builder(
          builder: (context) => Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              MarketSectionTitle(t.listsTitle),
              for (final list in lists)
                householdTile(
                  context,
                  household: list,
                  moveActions: const {},
                  shown: _selected == list.id,
                  onTap: () => setState(() => _selected = list.id),
                  trailing: IconButton(
                    tooltip: t.flatListInfo(list.name),
                    style: marketMenuIcon(c),
                    icon: const Icon(Icons.more_horiz),
                    onPressed: () => setState(() => _managing = list.id),
                  ),
                ),
              const Divider(indent: 24, endIndent: HlSpace.s4),
              MarketSectionTitle(current.name),
              Padding(
                padding: const EdgeInsets.fromLTRB(
                  24,
                  0,
                  HlSpace.s4,
                  HlSpace.s4,
                ),
                child: MarketActionLine(
                  label: HlWordWrapText(
                    waiting ? 'Lea · ${t.marketInvitePending}' : 'Lea',
                    style: MarketType.row.copyWith(
                      color: waiting ? c.success : c.text,
                    ),
                  ),
                  action: waiting
                      ? MarketAction(
                          label: t.inviteRevoke,
                          semanticsLabel: t.flatCancelOffer('Lea'),
                          onPressed: () =>
                              setState(() => _invited.remove(current.id)),
                        )
                      : MarketButton(
                          colors: c,
                          label: t.switcherInvite,
                          semanticsLabel: t.flatInvitePerson('Lea'),
                          onPressed: () => unawaited(_confirm(current, c, t)),
                        ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
