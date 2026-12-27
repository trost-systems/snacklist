import 'dart:async';

import 'package:family_groceries/core/notices.dart';
import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_confirm.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/pointy_hex.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/household/invite_repository.dart';
import 'package:family_groceries/household/onboarding_page.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

/// A household sheet's title.
class const HouseholdSheetTitle(final String text, {super.key})
    extends StatelessWidget {
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(24, 0, 24, HlSpace.s2),
    child: Semantics(
      header: true,
      child: Text(text, style: Theme.of(context).textTheme.titleLarge),
    ),
  );
}

/// The pointy hex in front of a row of the household sheets.
Widget sheetHex(BuildContext context, IconData icon, Color face) => PointyHex(
  face: face,
  size: 34,
  child: Icon(
    icon,
    size: 18,
    color: SnacklistColors.of(Theme.of(context).brightness).text,
  ),
);

/// [household]'s row in the household sheets: its name and members, honey
/// and selected when it is the [shown] one. No count of open items (job
/// 474): it read like pending invites.
Widget householdTile(
  BuildContext context, {
  required Household household,
  required bool shown,
  required Widget trailing,
  required VoidCallback onTap,
  String? title,
  String? pickerDetail,
}) {
  final l10n = AppLocalizations.of(context);
  final t = SnacklistColors.of(Theme.of(context).brightness);
  if (activeMarketColors(context) != null) {
    final audience = household.memberCount == 1
        ? l10n.flatPrivate
        : l10n.flatPeople(household.memberCount);
    return MarketMenuRow(
      key: ValueKey('household-row-${household.id}'),
      stackActionAtLargeText: household.captureDefault,
      label: household.label(l10n),
      selected: shown,
      checkKey: const ValueKey('household-current'),
      icon: household.memberCount == 1
          ? Icons.lock_outline
          : Icons.group_outlined,
      detail: [
        if (pickerDetail != null && pickerDetail != audience) pickerDetail,
        audience,
        if (household.captureDefault) l10n.flatDefault,
      ].join(MarketSign.compact(context) ? '\n' : ' · '),
      action: trailing,
      onTap: onTap,
    );
  }
  return FocusRingTile(
    key: ValueKey('household-row-${household.id}'),
    child: ListTile(
      minTileHeight: 64,
      leading: sheetHex(
        context,
        (shown
            ? Icons.check
            : household.memberCount == 1
            ? Icons.lock_outline
            : Icons.group_outlined),
        shown ? t.honeySoft : t.surfaceSunken,
      ),
      title: Text(
        title ?? household.label(l10n),
        maxLines: 2,
        overflow: TextOverflow.ellipsis,
      ),
      subtitle: Text(
        [
          if (household.memberCount == 1)
            l10n.flatPrivate
          else
            l10n.flatPeople(household.memberCount),
          if (household.captureDefault) l10n.flatDefault,
        ].join(' · '),
      ),
      trailing: trailing,
      selected: shown,
      onTap: onTap,
    ),
  );
}

List<Widget> householdSheetTail(BuildContext context, InHousehold session) {
  final l10n = AppLocalizations.of(context);
  final theme = Theme.of(context);
  final t = SnacklistColors.of(theme.brightness);
  void go(String path) {
    final router = GoRouter.of(context);
    Navigator.of(context).pop();
    router.go(path);
  }

  if (activeMarketColors(context) case final c?) {
    return [
      for (final request in session.requests)
        MarketMenuRow(
          key: ValueKey('household-request-${request.householdId}'),
          label: request.householdName,
          detail: l10n.joinRequestPending,
          icon: Icons.hourglass_top_outlined,
          onTap: () => unawaited(_offerWithdraw(context, request)),
        ),
      Divider(height: HlSpace.s5, indent: 24, endIndent: 24, color: c.divider),
      MarketMenuRow(
        key: const ValueKey('household-new'),
        label: l10n.listNew,
        icon: Icons.add,
        onTap: () => go(newHouseholdPath),
      ),
      MarketMenuRow(
        key: const ValueKey('household-join'),
        label: l10n.joinWithCode,
        icon: Icons.tag,
        onTap: () => go(joinCodePath),
      ),
      ...[
        if (session.defaultHousehold.capturePaused)
          Padding(
            padding: const EdgeInsets.all(HlSpace.s4),
            child: Text(
              l10n.flatPaused,
              style: MarketType.detail.copyWith(color: c.pending),
            ),
          ),
      ],
    ];
  }
  return [
    // Asked to join, not in it yet (job 169b W3 M): greyed, no switching
    // into it; a tap offers to withdraw.
    for (final request in session.requests)
      FocusRingTile(
        key: ValueKey('household-request-${request.householdId}'),
        child: ListTile(
          minTileHeight: 64,
          textColor: t.textMuted,
          leading: PointyHex(
            face: t.surfaceSunken,
            contour: t.divider,
            size: 34,
            child: Icon(
              Icons.hourglass_top_outlined,
              size: 18,
              color: t.textMuted,
            ),
          ),
          title: Text(
            request.householdName,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
          subtitle: Text(l10n.joinRequestPending),
          onTap: () => unawaited(_offerWithdraw(context, request)),
        ),
      ),
    Divider(height: HlSpace.s4, indent: 72, color: t.divider),
    FocusRingTile(
      key: const ValueKey('household-new'),
      child: ListTile(
        leading: sheetHex(context, Icons.add, t.surfaceSunken),
        title: Text(l10n.listNew),
        onTap: () => go(newHouseholdPath),
      ),
    ),
    FocusRingTile(
      key: const ValueKey('household-join'),
      child: ListTile(
        leading: sheetHex(context, Icons.group_add_outlined, t.surfaceSunken),
        title: Text(l10n.joinWithCode),
        onTap: () => go(joinCodePath),
      ),
    ),
    Divider(height: HlSpace.s4, indent: 72, color: t.divider),
    ...[
      if (session.defaultHousehold.capturePaused)
        Padding(
          padding: const EdgeInsets.all(HlSpace.s4),
          child: Text(l10n.flatPaused),
        ),
    ],
  ];
}

/// Asks whether to withdraw [request], and does.
Future<void> _offerWithdraw(BuildContext context, JoinRequest request) async {
  final session = context.read<SessionCubit>();
  final notices = Notices.of(context);
  final l10n = AppLocalizations.of(context);
  final colors = activeMarketColors(context);
  const dialogKey = ValueKey('join-request-withdraw-dialog');
  const confirmKey = ValueKey('join-request-withdraw-confirm');
  final question = l10n.joinRequestWithdrawFor(request.householdName);
  final withdraw = await showDialog<bool>(
    context: context,
    builder: (dialog) => colors != null
        ? MarketConfirm(
            key: dialogKey,
            colors: colors,
            question: question,
            confirmKey: confirmKey,
            confirm: l10n.joinRequestWithdraw,
            cancel: l10n.cancel,
            destructive: true,
          )
        : AlertDialog(
            key: dialogKey,
            scrollable: true,
            title: Text(question),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(dialog).pop(false),
                child: Text(l10n.cancel),
              ),
              FilledButton(
                key: confirmKey,
                onPressed: () => Navigator.of(dialog).pop(true),
                child: Text(l10n.joinRequestWithdraw),
              ),
            ],
          ),
  );
  if (withdraw != true) {
    return;
  }
  try {
    await session.withdrawJoinRequest(request.householdId);
  } on HouseholdError catch (e) {
    notices.showSnackBar(
      SnackBar(content: Text(householdProblemText(l10n, e.problem))),
    );
  }
}
