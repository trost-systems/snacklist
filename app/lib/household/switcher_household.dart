import 'dart:async';

import 'package:family_groceries/core/notices.dart';
import 'package:family_groceries/core/pop_if_current.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/household/household_actions.dart';
import 'package:family_groceries/household/invite_repository.dart';
import 'package:family_groceries/household/invite_share.dart';
import 'package:family_groceries/household/invite_sheet.dart';
import 'package:family_groceries/household/invites_cubit.dart';
import 'package:family_groceries/household/join_approval_section.dart';
import 'package:family_groceries/household/member_tiles.dart';
import 'package:family_groceries/household/onboarding_page.dart';
import 'package:family_groceries/household/sharing_sheet.dart';
import 'package:family_groceries/household/switcher_sheet.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/list_holds.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

class const SwitcherHousehold({
  required final String userId,
  required final Household household,

  /// It is the household the list shows.
  required final bool shown,

  /// One of this household's pages.
  required final HouseholdPage page,
  required final ValueChanged<SwitcherPage> go,
  super.key,
}) extends StatefulWidget {
  @override
  State<SwitcherHousehold> createState() => _SwitcherHouseholdState();
}

class _SwitcherHouseholdState() extends State<SwitcherHousehold> {
  late final ListHolds _holds = context.read<ListHolds>();
  late final ListCubit _list;
  late final _invites = InvitesCubit(
    context.read<InviteRepository>(),
    widget.household.id,
  );

  /// Another household's refused list changes (renaming offline): only the
  /// shown list's scope tells its own.
  StreamSubscription<Rejected>? _rejections;

  @override
  void initState() {
    super.initState();
    _list = _holds.hold(widget.household.id);
    if (!widget.shown) {
      _rejections = _list.rejections.listen((rejection) {
        if (mounted) {
          Notices.of(context)
            ..hideCurrentSnackBar()
            ..showSnackBar(
              SnackBar(
                content: Text(
                  rejectionText(AppLocalizations.of(context), rejection),
                ),
                persist: false,
              ),
            );
        }
      });
    }
  }

  @override
  void dispose() {
    unawaited(_rejections?.cancel());
    _holds.release(widget.household.id);
    unawaited(_invites.close());
    super.dispose();
  }

  @override
  void didUpdateWidget(SwitcherHousehold oldWidget) {
    super.didUpdateWidget(oldWidget);
    // The invite page has its own (InvitesScope): the open invites count
    // again once it goes.
    if (oldWidget.page is InvitePage && widget.page is! InvitePage) {
      unawaited(_invites.reload());
    }
  }

  /// Set while leaving is being asked: a second tap opens no second dialog.
  var _asking = false;

  Future<void> _leave() async {
    if (_asking) {
      return;
    }
    _asking = true;
    // SessionCubit.leave emits the state without the household before its
    // reload: this page fades out of the sheet meanwhile.
    final sheet = ModalRoute.of(context);
    try {
      final left = await leaveShoppingList(
        context,
        userId: widget.userId,
        household: widget.household,

        run: (call) => tellRefusal(context, call),
      );
      if (left) {
        popRouteIfCurrent(sheet);
      }
    } finally {
      _asking = false;
    }
  }

  void _invite() => widget.go(InvitePage(widget.household.id));

  @override
  Widget build(BuildContext context) => MultiBlocProvider(
    providers: [
      BlocProvider.value(value: _list),
      BlocProvider.value(value: _invites),
    ],
    child: SharingPages(
      page: switch (widget.page) {
        MembersPage() => _MembersView(
          key: const ValueKey('switcher-members-page'),
          userId: widget.userId,
          household: widget.household,
          invite: _invite,
          leave: _leave,
        ),
        InvitePage() => InviteSheet(
          key: const ValueKey('switcher-invite-page'),
          nested: true,
          household: widget.household,
          origin: InviteContext.switcher,
        ),
      },
    ),
  );
}

class const _MembersView({
  required final Future<void> Function() leave,
  required final String userId,
  required final Household household,
  required final VoidCallback invite,
  super.key,
}) extends StatefulWidget {
  @override
  State<_MembersView> createState() => _MembersViewState();
}

class _MembersViewState() extends State<_MembersView> {
  late Future<List<HouseholdMember>> _members = _load();
  var _busy = false;

  Future<List<HouseholdMember>> _load() =>
      context.read<InviteRepository>().members(widget.household.id);

  Future<bool> _run(Future<void> Function() call) async {
    setState(() => _busy = true);
    try {
      return await tellRefusal(context, call);
    } finally {
      if (mounted) {
        setState(() => _busy = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final invites = context.watch<InvitesCubit>();
    final household = widget.household;
    final market = marketColors(context);
    final canInvite = household.role.manages;
    void rename() =>
        unawaited(renameShoppingList(context, household, run: _run));
    final pin = _busy || household.captureDefault
        ? null
        : () {
            final session = context.read<SessionCubit>();
            unawaited(_run(() => session.pinCapture(household)));
          };
    final pinTitle = household.captureDefault ? l10n.flatDefault : l10n.flatPin;
    return ListView(
      shrinkWrap: true,
      padding: const EdgeInsets.only(bottom: HlSpace.s3),
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(
            24,
            HlSpace.s3,
            HlSpace.s4,
            HlSpace.s1,
          ),
          child: MarketActionLine(
            label: Semantics(
              header: true,
              child: HlWordWrapText(
                l10n.householdMembersTitle,
                style: MarketType.section.copyWith(color: market.text),
              ),
            ),
            action: canInvite
                ? MarketAction(
                    key: const ValueKey('switcher-members-invite'),
                    label: l10n.switcherInvite,
                    icon: Icons.person_add_outlined,
                    onPressed: _busy ? null : widget.invite,
                  )
                : const SizedBox.shrink(),
          ),
        ),
        FutureBuilder(
          future: _members,
          builder: (context, snapshot) => switch (snapshot) {
            AsyncSnapshot(:final data?) => MemberTiles(
              userId: widget.userId,
              household: household,
              members: data,
              run: _run,
              enabled: !_busy,
              onChanged: () => setState(() {
                _members = _load();
              }),
            ),
            AsyncSnapshot(
              hasError: true,
              connectionState: ConnectionState.done,
            ) =>
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: HlSpace.s4),
                child: MarketRetryLine(
                  message: l10n.householdMembersFailed,
                  messageKey: const ValueKey('household-members-failed'),
                  retryKey: const ValueKey('household-members-retry'),
                  retry: () => setState(() {
                    _members = _load();
                  }),
                ),
              ),
            _ => const Padding(
              padding: EdgeInsets.all(HlSpace.s4),
              child: Center(child: CircularProgressIndicator()),
            ),
          },
        ),
        if (invites.state.people case final people
            when people.isNotEmpty && canInvite) ...[
          MarketSectionTitle(l10n.switcherOpenInvitesTitle),
          for (final invite in people)
            Padding(
              key: ValueKey('switcher-open-invite-${invite.id}'),
              padding: const EdgeInsets.fromLTRB(
                24,
                HlSpace.s2,
                HlSpace.s4,
                HlSpace.s2,
              ),
              child: MarketActionLine(
                label: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  spacing: HlSpace.s1,
                  children: [
                    Text(
                      '${l10n.inviteCodeLabel} ${invite.code}',
                      style: MarketType.row.copyWith(color: market.text),
                    ),
                    Text(
                      l10n.inviteValidUntil(
                        invite.expiresAt.toLocal(),
                        invite.expiresAt.toLocal(),
                      ),
                      style: MarketType.detail.copyWith(color: market.detail),
                    ),
                  ],
                ),
                action: MarketAction(
                  key: ValueKey('switcher-invite-revoke-${invite.id}'),
                  label: l10n.inviteRevoke,
                  semanticsLabel: l10n.inviteRevokeLabel(invite.code),
                  destructive: true,
                  onPressed: invites.state.busy
                      ? null
                      : () => unawaited(invites.revoke(invite)),
                ),
              ),
            ),
        ],
        ...[
          ...[
            const Divider(height: HlSpace.s5, indent: 24, endIndent: 24),
            if (household.role.manages)
              MarketMenuRow(
                key: const ValueKey('switcher-rename'),
                icon: Icons.edit_outlined,
                label: l10n.listRenameTitle,
                onTap: _busy ? null : rename,
              ),
            MarketMenuRow(
              key: const ValueKey('pin-list'),
              icon: Icons.record_voice_over_outlined,
              label: pinTitle,
              detail: l10n.flatPinHint,
              action: household.captureDefault
                  ? Icon(Icons.check_rounded, color: market.success)
                  : null,
              onTap: pin,
            ),
          ],
          if (household.role.manages) JoinApprovalSection(household: household),
          ...[
            const Divider(height: HlSpace.s5, indent: 24, endIndent: 24),
            MarketMenuRow(
              key: const ValueKey('switcher-leave'),
              label: household.memberCount == 1
                  ? l10n.flatDelete
                  : l10n.flatLeave,
              destructive: true,
              icon: household.memberCount == 1
                  ? Icons.delete_outline
                  : Icons.logout,
              onTap: _busy ? null : () => unawaited(widget.leave()),
            ),
          ],
        ],
        if (invites.state.problem case final problem?)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 24),
            child: ProblemText(
              householdProblemText(l10n, problem),
              key: const ValueKey('switcher-invites-problem'),
            ),
          ),
      ],
    );
  }
}
