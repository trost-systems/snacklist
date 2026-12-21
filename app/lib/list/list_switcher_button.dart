import 'dart:async';

import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/measured_width.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/household_chip.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/list_names.dart';
import 'package:family_groceries/list/list_parts.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// The decluttered list's switcher (job 229, flag `list-declutter`), in the
/// household chip's place: the household's name small over the shown list's,
/// and an unfold icon, in one raised button that opens the switcher sheet
/// ([ListParts.openSwitcher]). Shown with one household and one list too.
/// Its width follows the chip's rules ([HouseholdChip.widest]): as wide as
/// the longer name, at most [maxWidth], with the bar's gap after it;
/// [onWidth] hears the width it took, gap included.
class const ListSwitcherButton({
  required final double maxWidth,
  final ValueChanged<double>? onWidth,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final market = activeMarketColors(context);
    // No session above: a list on its own (tests, Widgetbook) has no
    // switcher.
    final session = context.watch<SessionCubit?>()?.state;
    final list = context.select<ListCubit, String?>(
      (c) => switch (c.state.shownList) {
        final shown? => listName(shown, l10n),
        null => null,
      },
    );
    if (session is! InHousehold || maxWidth <= 0) {
      return MeasuredWidth(onWidth: onWidth, child: const SizedBox.shrink());
    }
    Widget button(bool waiting) =>
        _button(context, session, list, waiting: waiting);
    // No offer request for the regular list or for a grouped account.
    if (market == null || !session.independent) {
      return button(false);
    }
    return _IncomingInvite(
      key: ValueKey(session.userId),
      session: session,
      builder: button,
    );
  }

  Widget _button(
    BuildContext context,
    InHousehold session,
    String? list, {
    required bool waiting,
  }) {
    final market = activeMarketColors(context);
    final l10n = AppLocalizations.of(context);
    final t = SnacklistColors.of(Theme.of(context).brightness);
    final household = session.household.name;
    final visible = session.household.pickerLabel(l10n, session.households);
    final name = session.household.label(l10n);
    final title = visible == name ? list ?? visible : visible;
    final compact = market != null && MarketSign.compact(context);
    // Keep the part that tells two lists apart above the title. Even
    // when the title has to truncate, the audience remains visible.
    final detail = market != null && visible != name
        ? session.household.pickerDetail(l10n, session.households)
        : null;
    final caption = session.independent
        ? detail ?? (waiting ? l10n.marketIncomingInvite : null)
        : compact && list != null
        ? null
        : household;
    final tight = compact && caption != null;
    // Even at the bar's maximum text scale, both lines must fit 52 px.
    final captionStyle = market == null
        ? TextStyle(
            fontSize: 11.5,
            height: 1.15,
            fontWeight: FontWeight.w600,
            color: t.textMuted,
          )
        : (list == null && detail == null && !waiting
                  ? MarketType.section
                  : MarketType.hint)
              .copyWith(color: market.onCover, height: tight ? 1.1 : null);
    final titleStyle = market == null
        ? TextStyle(
            fontFamily: HlFont.display,
            fontSize: 15,
            height: 1.2,
            fontWeight: FontWeight.w700,
            color: t.text,
          )
        : (tight ? MarketType.row : MarketType.section).copyWith(
            color: market.onCover,
            height: tight ? 1.12 : null,
          );
    Text line(String text, TextStyle style) =>
        Text(text, maxLines: 1, overflow: TextOverflow.ellipsis, style: style);
    return MeasuredWidth(
      onWidth: onWidth,
      child: Padding(
        padding: const EdgeInsetsDirectional.only(end: HlSpace.s2),
        child: ConstrainedBox(
          constraints: BoxConstraints(maxWidth: maxWidth),
          child: OutlinedButton(
            key: const ValueKey('list-switcher'),
            style: market != null
                ? marketControl(market, onCover: true, title: true)
                : OutlinedButton.styleFrom(
                    // Desktop's compact density would shrink it under 48 px.
                    visualDensity: VisualDensity.standard,
                    // Two lines take the height the label's padding would.
                    padding: const EdgeInsetsDirectional.only(
                      start: HlHex.tip * HlSize.target + HlSpace.s3,
                      end: HlHex.tip * HlSize.target + HlSpace.s1,
                    ),
                  ),
            onPressed: () =>
                unawaited(listParts(context).openSwitcher(context)),
            child: Semantics(
              label: session.independent
                  ? title
                  : [?list, household].join(' · '),
              liveRegion: waiting,
              hint: waiting
                  ? '${l10n.marketIncomingInvite} · ${l10n.flatSwitch}'
                  : session.independent
                  ? l10n.flatSwitch
                  : l10n.listSwitch,
              child: ExcludeSemantics(
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  spacing: HlSpace.s1,
                  children: [
                    Flexible(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          if (caption != null)
                            KeyedSubtree(
                              key: waiting && detail == null
                                  ? const ValueKey('list-incoming-invite')
                                  : null,
                              child: line(caption, captionStyle),
                            ),
                          if (list != null || session.independent)
                            line(detail == null ? title : name, titleStyle),
                        ],
                      ),
                    ),
                    Icon(
                      waiting && detail != null
                          ? Icons.mark_email_unread_outlined
                          : Icons.unfold_more,
                      key: waiting && detail != null
                          ? const ValueKey('list-incoming-invite')
                          : null,
                      size: 18,
                      color: market?.onCover ?? t.text,
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// The access channel refreshes membership when an offer arrives or goes
/// away. One read for that snapshot, independent of list edits and rebuilds.
/// Never show a sender or a private list name on the shopping surface.
class const _IncomingInvite({
  required final InHousehold session,
  required final Widget Function(bool) builder,
  required super.key,
}) extends StatefulWidget {
  @override
  State<_IncomingInvite> createState() => _IncomingInviteState();
}

class _IncomingInviteState() extends State<_IncomingInvite> {
  late Future<bool> _waiting = _read();

  Future<bool> _read() async =>
      (await context.read<SessionCubit>().listOffers()).isNotEmpty;

  @override
  void didUpdateWidget(_IncomingInvite oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.session != widget.session) {
      _waiting = _read();
    }
  }

  @override
  Widget build(BuildContext context) => FutureBuilder(
    future: _waiting,
    builder: (_, snapshot) => widget.builder(snapshot.data ?? false),
  );
}
