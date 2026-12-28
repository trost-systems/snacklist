import 'dart:async';

import 'package:family_groceries/core/notices.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_confirm.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/household/invite_repository.dart';
import 'package:family_groceries/household/onboarding_page.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

/// A list row with its audience, default status and management action.
Widget householdTile(
  BuildContext context, {
  required Household household,
  required bool shown,
  required Widget trailing,
  required VoidCallback onTap,
  required Map<CustomSemanticsAction, VoidCallback> moveActions,
  String? pickerDetail,
}) {
  final l10n = AppLocalizations.of(context);
  final audience = household.memberCount == 1
      ? l10n.flatPrivate
      : l10n.flatPeople(household.memberCount);
  return MarketMenuRow(
    key: ValueKey('household-row-${household.id}'),
    moveActions: moveActions,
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

List<Widget> householdSheetTail(BuildContext context, InHousehold session) {
  final l10n = AppLocalizations.of(context);
  void go(String path) {
    final router = GoRouter.of(context);
    Navigator.of(context).pop();
    router.go(path);
  }

  final c = marketColors(context);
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
    if (session.defaultHousehold.capturePaused)
      Padding(
        padding: const EdgeInsets.all(HlSpace.s4),
        child: Text(
          l10n.flatPaused,
          style: MarketType.detail.copyWith(color: c.pending),
        ),
      ),
  ];
}

/// Asks whether to withdraw [request], and does.
Future<void> _offerWithdraw(BuildContext context, JoinRequest request) async {
  final session = context.read<SessionCubit>();
  final notices = Notices.of(context);
  final l10n = AppLocalizations.of(context);
  final colors = marketColors(context);
  const dialogKey = ValueKey('join-request-withdraw-dialog');
  const confirmKey = ValueKey('join-request-withdraw-confirm');
  final question = l10n.joinRequestWithdrawFor(request.householdName);
  final withdraw = await showDialog<bool>(
    context: context,
    builder: (dialog) => MarketConfirm(
      key: dialogKey,
      colors: colors,
      question: question,
      confirmKey: confirmKey,
      confirm: l10n.joinRequestWithdraw,
      cancel: l10n.cancel,
      destructive: true,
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
