import 'dart:async';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_setup.dart';
import 'package:family_groceries/design/pointy_hex.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/household/invite_repository.dart';
import 'package:family_groceries/household/onboarding_page.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/onboarding/onboarding_cubit.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// The joiner's wait (job 169b W3 M): the household confirms joins, so the
/// invite made a request an owner or admin decides on. "Anfrage gesendet:
/// Ein Admin von „Sommerfest“ bestätigt deinen Beitritt.", the request can
/// be withdrawn, and the user goes on: to the list when in a household,
/// else to creating their own instead of waiting.
///
/// Self-contained for onboarding's rebuild (job 168b): it needs the
/// household's id and name and a [SessionCubit] above, nothing else. Once
/// the session no longer lists the request (approved, declined or
/// withdrawn) it leaves by itself ([leaveStep]); `JoinDecisionNotices`
/// tells the decision. The join screen shows it after the answer;
/// [joinWaitingPath] ([PendingJoinScreen]) shows it to someone without a
/// household, who the router sends there instead of Step 1.
class const JoinRequestWaiting({
  required final String householdId,
  required final String householdName,
  final bool independent = false,
  super.key,
}) extends StatefulWidget {
  @override
  State<JoinRequestWaiting> createState() => _JoinRequestWaitingState();
}

class _JoinRequestWaitingState() extends State<JoinRequestWaiting> {
  var _busy = false;
  HouseholdProblem? _problem;

  bool _waits(Session session) => switch (session) {
    NeedsHousehold(:final requests) || InHousehold(:final requests) =>
      requests.any((r) => r.householdId == widget.householdId),
    _ => false,
  };

  Future<void> _withdraw() async {
    final session = context.read<SessionCubit>();
    setState(() {
      _busy = true;
      _problem = null;
    });
    try {
      await session.withdrawJoinRequest(widget.householdId);
    } on HouseholdError catch (e) {
      if (mounted) {
        setState(() => _problem = e.problem);
      }
    } finally {
      if (mounted) {
        setState(() => _busy = false);
      }
    }
    // Withdrawn before the server listed it: nothing to wait for.
    if (mounted && _problem == null && !_waits(session.state)) {
      leaveStep(context);
    }
  }

  /// The guided start from „Mit wem“, as on Willkommen: off the join
  /// screen's address, the router resumes the draft.
  void _ownHousehold() {
    context.read<OnboardingCubit>().start(
      askUsage: false,
      ownHouseholdFor: switch (context.read<SessionCubit>().state) {
        NeedsHousehold(:final userId) => userId,
        _ => null,
      },
    );
    goToStart(context);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final t = SnacklistColors.of(theme.brightness);
    final jh2 = context.select<Flags?, bool>(
      (f) => f?.isOn(joinHouseholdJh2Flag) ?? false,
    );
    final session = context.watch<SessionCubit>();
    final inHousehold = session.state is InHousehold;
    final independent =
        widget.independent ||
        switch (session.state) {
          InHousehold(:final independent) ||
          NeedsHousehold(:final independent) => independent,
          _ => false,
        };
    final problem = _problem;
    return BlocListener<SessionCubit, Session>(
      listenWhen: (before, now) => _waits(before) && !_waits(now),
      listener: (context, _) => leaveStep(context),
      child: OnboardingPage(
        title: independent
            ? l10n.flatJoin
            : inHousehold
            ? l10n.joinTitle
            : l10n.onboardingJoin,
        listKey: const ValueKey('join-request-waiting'),
        onBack: inHousehold ? () => leaveStep(context) : null,
        actions: [
          if (!inHousehold)
            IconButton(
              tooltip: l10n.signOut,
              icon: const Icon(Icons.logout),
              onPressed: () => unawaited(session.signOut()),
            ),
        ],
        children: [
          const SizedBox(height: HlSpace.s4),
          Center(
            child: MarketPreference.previewOf(context) == null
                ? PointyHex(
                    face: t.honey,
                    size: 72,
                    child: Icon(
                      Icons.hourglass_top_outlined,
                      size: 28,
                      color: t.onHoney,
                    ),
                  )
                : const MarketMark(
                    icon: Icons.hourglass_top_outlined,
                    size: 72,
                  ),
          ),
          const SizedBox(height: HlSpace.s5),
          Semantics(
            liveRegion: true,
            child: Text(
              jh2
                  ? l10n.jh2JoinRequestWaiting(widget.householdName)
                  : l10n.joinRequestSent(widget.householdName),
              key: const ValueKey('join-request-sent'),
              textAlign: TextAlign.center,
              style: theme.textTheme.titleMedium,
            ),
          ),
          if (problem != null)
            ProblemText(
              householdProblemText(l10n, problem, independent: independent),
              key: const ValueKey('join-request-problem'),
            ),
          const SizedBox(height: HlSpace.s6),
          if (inHousehold)
            setupAction(
              key: const ValueKey('join-request-go-on'),
              onPressed: () => leaveStep(context),
              label: l10n.joinRequestToList,
            )
          else if (!jh2)
            setupAction(
              key: const ValueKey('join-request-go-on'),
              onPressed: _ownHousehold,
              label: independent
                  ? l10n.jh2JoinRequestOwnList
                  : l10n.joinRequestCreateOwn,
            ),
          const SizedBox(height: HlSpace.s2),
          TextButton(
            key: const ValueKey('join-request-withdraw'),
            onPressed: _busy ? null : () => unawaited(_withdraw()),
            child: Text(l10n.joinRequestWithdraw),
          ),
          // JH2 (job 271, JH-Q6): waiting is the way; starting an own list
          // is the quiet alternative.
          if (jh2 && !inHousehold)
            TextButton(
              key: const ValueKey('join-request-go-on'),
              onPressed: _ownHousehold,
              child: Text(l10n.jh2JoinRequestOwnList),
            ),
        ],
      ),
    );
  }
}

/// [joinWaitingPath]: the wait for the oldest of the user's join requests,
/// for someone without a household. Nothing once there is none (the router
/// moves on).
class const PendingJoinScreen({super.key}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) =>
      switch (context.watch<SessionCubit>().state) {
        NeedsHousehold(requests: [final request, ...]) ||
        InHousehold(requests: [final request, ...]) => JoinRequestWaiting(
          householdId: request.householdId,
          householdName: request.householdName,
        ),
        _ => const SizedBox.shrink(),
      };
}
