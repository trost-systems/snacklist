import 'dart:async';

import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/notices.dart';
import 'package:family_groceries/core/pop_if_current.dart';
import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_confirm.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/design/section_label.dart';
import 'package:family_groceries/design/sticker.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/household/invite_repository.dart';
import 'package:family_groceries/household/invite_share.dart';
import 'package:family_groceries/household/invites_cubit.dart';
import 'package:family_groceries/household/list_contacts.dart';
import 'package:family_groceries/household/onboarding_page.dart';
import 'package:family_groceries/household/sharing_sheet.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';
import 'package:qr/qr.dart';

// The invite loop's building blocks (job 169b W2, docs/households/W2.md).
// The invite sheet is [InvitesScope] around [InvitePanel]; More's
// Einladungen puts the same two in a page. Onboarding (job 168) can take
// them one by one: [InvitesScope] holds the household's invites,
// [PersonInviteSection] makes and lists person invites, [GroupLinkSection]
// the group link with its QR code ([InviteQr]) and [InviteJoinsList] who
// joined with it. Each section reads the [InvitesCubit] above it.

/// Opens "Leute einladen" for [household] (one of the user's, not
/// necessarily the one shown) from [from], on the root navigator.
Future<void> showInviteSheet(
  BuildContext context,
  Household household, {
  required InviteContext from,
}) =>
    showSharingSheet(context, InviteSheet(household: household, origin: from));

/// The invite sheet's content: its title, the household's name and
/// [InvitePanel]. Also the switcher sheet's invite page (job 242).
class const InviteSheet({
  required final Household household,
  required final InviteContext origin,
  final bool nested = false,
  super.key,
}) extends StatelessWidget {
  Household? _destination(BuildContext context) {
    final session = context.watch<SessionCubit?>()?.state;
    if (session is! InHousehold) {
      return null;
    }
    return session.households
        .where(
          (h) => h.id == household.id && (!h.sharesOneList || h.role.manages),
        )
        .firstOrNull;
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final t = SnacklistColors.of(theme.brightness);
    if (activeMarketColors(context) != null) {
      // The switcher supplies a live membership. A standalone route from
      // More can outlive a role change or even removal of the list.
      final current = nested ? household : _destination(context);
      if (current == null) {
        WidgetsBinding.instance.addPostFrameCallback(
          (_) => popIfCurrent<void>(context),
        );
        return const SizedBox.shrink();
      }
      const inset = EdgeInsets.fromLTRB(
        HlSpace.s4,
        HlSpace.s1,
        HlSpace.s4,
        HlSpace.s5,
      );
      final panel = InvitesScope(
        key: ValueKey((current.id, current.role, current.listId)),
        household: current,
        child: LayoutBuilder(
          builder: (context, bounds) => ListView(
            key: const ValueKey('invite-sheet'),
            shrinkWrap: true,
            padding: inset,
            children: [
              InvitePanel(
                household: current,
                origin: origin,
                viewport: bounds.deflate(inset).maxHeight,
              ),
            ],
          ),
        ),
      );
      return nested
          ? panel
          : SafeArea(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  SharingHeader(title: l10n.switcherInvite),
                  Flexible(child: panel),
                ],
              ),
            );
    }
    return SafeArea(
      child: InvitesScope(
        household: household,
        child: ListView(
          key: const ValueKey('invite-sheet'),
          shrinkWrap: true,
          padding: const EdgeInsets.fromLTRB(
            HlSpace.s5,
            0,
            HlSpace.s5,
            HlSpace.s5,
          ),
          children: [
            Semantics(
              header: true,
              child: Text(
                l10n.inviteSheetTitle,
                style: theme.textTheme.titleLarge,
              ),
            ),
            const SizedBox(height: HlSpace.s1),
            Text(
              household.inviteTitle(l10n),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: theme.textTheme.bodyMedium?.copyWith(color: t.textMuted),
            ),
            InvitePanel(household: household, origin: origin),
          ],
        ),
      ),
    );
  }
}

/// Holds [household]'s invites for the widgets below ([InvitesCubit]):
/// loads them and polls uses and who joined while it is on screen and the
/// app is in the front. A tab switch keeps the More branch mounted but
/// turns its tickers off, so [TickerMode] says whether it is shown.
class const InvitesScope({
  required final Household household,
  required final Widget child,
  super.key,
}) extends StatefulWidget {
  @override
  State<InvitesScope> createState() => _InvitesScopeState();
}

class _InvitesScopeState() extends State<InvitesScope> {
  late final _cubit = InvitesCubit(
    context.read<InviteRepository>(),
    widget.household.id,
  );
  late final AppLifecycleListener _lifecycle;
  var _shown = false;
  var _inFront = _visible(WidgetsBinding.instance.lifecycleState);

  /// Inactive still shows the app (a blurred browser window, a call
  /// banner); hidden and paused don't.
  static bool _visible(AppLifecycleState? state) => switch (state) {
    null || AppLifecycleState.resumed || AppLifecycleState.inactive => true,
    _ => false,
  };

  @override
  void initState() {
    super.initState();
    _lifecycle = AppLifecycleListener(
      onStateChange: (state) {
        _inFront = _visible(state);
        _poll();
      },
    );
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _shown = TickerMode.valuesOf(context).enabled;
    _poll();
  }

  void _poll() {
    if (_shown && _inFront) {
      _cubit.startPolling();
    } else {
      _cubit.stopPolling();
    }
  }

  @override
  void dispose() {
    _lifecycle.dispose();
    unawaited(_cubit.close());
    super.dispose();
  }

  @override
  Widget build(BuildContext context) =>
      BlocProvider.value(value: _cubit, child: widget.child);
}

/// Everything the invite sheet offers for [household]: what the join page
/// shows, a person invite (any member), and the group link with who joined
/// (owner and admins).
class const InvitePanel({
  required final Household household,
  required final InviteContext origin,
  final double viewport = 0,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final market = activeMarketColors(context);
    final problem = context.select<InvitesCubit, HouseholdProblem?>(
      (c) => c.state.problem,
    );
    final showGroup =
        household.role.manages &&
        (!household.sharesOneList ||
            context.watch<InvitesCubit>().state.group is GroupLinkActive);
    // Allow the one-person heading to settle just below the fixed header
    // after creation, even when the ticket is shorter than the viewport.
    final alignTicket =
        market != null &&
        !showGroup &&
        problem == null &&
        context.select<InvitesCubit, bool>((c) => c.state.people.isNotEmpty);
    Widget codes(bool hasContacts) => ConstrainedBox(
      constraints: BoxConstraints(minHeight: alignTicket ? viewport : 0),
      child: PersonInviteSection(
        household: household,
        origin: origin,
        hasContacts: hasContacts,
      ),
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const SizedBox(height: HlSpace.s3),
        if (market != null) ...[
          Semantics(
            header: true,
            child: HlWordWrapText(
              household.inviteTitle(l10n),
              style:
                  (MarketSign.compact(context)
                          ? MarketType.section
                          : MarketType.item)
                      .copyWith(color: market.text),
            ),
          ),
          const SizedBox(height: HlSpace.s2),
          HlWordWrapText(
            household.sharesOneList
                ? l10n.marketListAccess
                : l10n.marketHouseholdAccess,
            key: ValueKey(
              household.sharesOneList
                  ? 'list-sharing-warning'
                  : 'household-sharing-warning',
            ),
            style: MarketType.body.copyWith(color: market.text),
          ),
        ] else if (household.sharesOneList) ...[
          Text(
            l10n.flatWarning(household.inviteTitle(l10n)),
            key: const ValueKey('list-sharing-warning'),
          ),
          const SizedBox(height: HlSpace.s2),
          if (household.role.manages) ...[
            Text(
              l10n.flatPreview,
              style: Theme.of(context).textTheme.bodySmall,
            ),
            if (household.independent) ListContacts(list: household),
          ],
        ] else
          const InviteJoinPageHint(),
        if (market != null && household.independent && household.role.manages)
          ListContacts(
            key: ValueKey(household.listId),
            list: household,
            alternatives: codes,
          )
        else if (!household.sharesOneList || household.role.manages)
          codes(false),
        if (showGroup) ...[
          GroupLinkSection(household: household, origin: origin),
          const InviteJoinsList(),
        ],
        if (problem != null && market != null)
          Padding(
            padding: const EdgeInsets.only(top: HlSpace.s3),
            child: MarketRetryLine(
              message: householdProblemText(
                l10n,
                problem,
                independent: household.independent,
              ),
              messageKey: const ValueKey('invites-problem'),
              retryKey: const ValueKey('invites-retry'),
              retry: () => unawaited(context.read<InvitesCubit>().reload()),
            ),
          )
        else if (problem != null)
          ProblemText(
            householdProblemText(
              l10n,
              problem,
              independent: household.independent,
            ),
            key: const ValueKey('invites-problem'),
          ),
      ],
    );
  }
}

/// Section labels inside the panel: flush with its text.
const _labelPadding = EdgeInsets.fromLTRB(0, HlSpace.s5, 0, HlSpace.s2);

/// A person invite: "Neue Einladung" makes one (the apps open the share
/// sheet at once), and each open one shows as an [InviteCard] to share,
/// copy or revoke.
class const PersonInviteSection({
  required final Household household,
  required final InviteContext origin,
  final bool hasContacts = false,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final state = context.watch<InvitesCubit>().state;
    final cubit = context.read<InvitesCubit>();
    final market = activeMarketColors(context);
    final people = state.people;
    // The first read must finish so creating a code cannot replace an
    // older live invitation with an incomplete snapshot.
    final create = state.busy || state.invites == null
        ? null
        : () => unawaited(_create(context, household, origin));
    final qr =
        household.sharesOneList ||
        context.select<Flags?, bool>(
          (f) => f?.isOn(joinHouseholdJh2Flag) ?? false,
        );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (market != null) ...[
          MarketSectionTitle(
            qr
                ? !canInviteByLink
                      ? l10n.marketInviteCodeWays
                      : l10n.marketInviteWays
                : l10n.invitePersonTitle,
            inset: false,
          ),
          HlWordWrapText(
            qr ? l10n.marketInviteOnce : l10n.marketInviteValidity,
            style: MarketType.row.copyWith(color: market.text),
          ),
          const SizedBox(height: HlSpace.s2),
          if (household.sharesOneList)
            HlWordWrapText(
              l10n.flatPreview,
              style: MarketType.detail.copyWith(color: market.detail),
            )
          else
            const InviteJoinPageHint(),
          const SizedBox(height: HlSpace.s3),
          if (people.isEmpty && !hasContacts)
            MarketButton(
              key: const ValueKey('invite-new'),
              colors: market,
              label: canInviteByLink
                  ? l10n.marketCreateInvite
                  : l10n.marketCreateCode,
              onPressed: create,
            )
          else
            MarketAction(
              key: const ValueKey('invite-new'),
              label: people.isNotEmpty
                  ? l10n.newInvite
                  : canInviteByLink
                  ? l10n.marketCreateInvite
                  : l10n.marketCreateCode,
              icon: people.isNotEmpty
                  ? Icons.add
                  : (qr ? Icons.qr_code : Icons.link),
              onPressed: create,
            ),
        ] else ...[
          HlSectionLabel(l10n.invitePersonTitle, padding: _labelPadding),
          Text(l10n.invitePersonBody),
          const SizedBox(height: HlSpace.s3),
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: FilledButton.icon(
              key: const ValueKey('invite-new'),
              icon: const Icon(Icons.person_add_outlined),
              label: Text(l10n.newInvite),
              onPressed: create,
            ),
          ),
        ],
        if (state.invites == null && (market == null || state.problem == null))
          const Padding(
            padding: EdgeInsets.all(HlSpace.s4),
            child: Center(child: CircularProgressIndicator()),
          )
        else
          for (final invite in people) ...[
            const SizedBox(height: HlSpace.s3),
            InviteCard(
              invite: invite,
              household: household,
              origin: origin,
              onRevoke: state.busy
                  ? null
                  : () => unawaited(cubit.revoke(invite)),
            ),
          ],
      ],
    );
  }

  /// The apps open the share sheet once the invite exists; the web waits
  /// for a tap on Teilen (Web Share needs a fresh tap).
  static Future<void> _create(
    BuildContext section,
    Household household,
    InviteContext origin,
  ) async {
    final invite = await section.read<InvitesCubit>().create();
    // The new ticket follows the trigger. Keep the scope and the first
    // ticket together when the page outgrows the viewport.
    if (invite != null &&
        section.mounted &&
        activeMarketColors(section) != null) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (section.mounted && (ModalRoute.of(section)?.isCurrent ?? false)) {
          Scrollable.ensureVisible(
            section,
            duration: hlMotion(section, HlDuration.medium),
            curve: HlEasing.standard,
          );
        }
      });
    }
    if (invite != null &&
        !kIsWeb &&
        section.mounted &&
        (ModalRoute.of(section)?.isCurrent ?? true) &&
        section.read<InviteSharer>().canShare) {
      await shareInvite(section, invite, household, origin);
    }
  }
}

/// The group link (owner and admins): made on a tap; then its QR code, how
/// many joined of how many, until when, share and copy, "Neuen Link
/// erstellen" and "Link widerrufen" (both confirmed). A full link offers a
/// new one; a revoked one says so.
class const GroupLinkSection({
  required final Household household,
  required final InviteContext origin,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final state = context.watch<InvitesCubit>().state;
    final cubit = context.read<InvitesCubit>();
    final market = activeMarketColors(context);
    final busy = state.busy || state.invites == null;
    // Beside the active link a quiet text button; for a full or revoked
    // one the way on.
    Widget renew({required bool confirm}) {
      void onPressed() => unawaited(_renew(context, cubit, confirm: confirm));
      const key = ValueKey('invite-group-renew');
      const icon = Icon(Icons.refresh);
      final label = Text(l10n.inviteGroupRenew);
      if (market != null) {
        return MarketAction(
          key: key,
          label: l10n.inviteGroupRenew,
          icon: Icons.refresh,
          onPressed: busy ? null : onPressed,
        );
      }
      return confirm
          ? TextButton.icon(
              key: key,
              icon: icon,
              label: label,
              onPressed: busy ? null : onPressed,
            )
          : OutlinedButton.icon(
              key: key,
              icon: icon,
              label: label,
              onPressed: busy ? null : onPressed,
            );
    }

    return Column(
      key: const ValueKey('invite-group'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (market != null)
          MarketSectionTitle(l10n.inviteGroupTitle, inset: false)
        else
          HlSectionLabel(l10n.inviteGroupTitle, padding: _labelPadding),
        Text(
          l10n.inviteGroupBody,
          style: market == null
              ? null
              : MarketType.detail.copyWith(color: market.detail),
        ),
        const SizedBox(height: HlSpace.s3),
        ...switch (state.group) {
          GroupLinkNone() => [
            if (market != null)
              MarketAction(
                key: const ValueKey('invite-group-create'),
                label: l10n.inviteGroupCreate,
                icon: Icons.qr_code_2,
                onPressed: busy
                    ? null
                    : () => unawaited(cubit.create(kind: InviteKind.group)),
              )
            else
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: FilledButton.icon(
                  key: const ValueKey('invite-group-create'),
                  icon: const Icon(Icons.qr_code_2),
                  label: Text(l10n.inviteGroupCreate),
                  onPressed: busy
                      ? null
                      : () => unawaited(cubit.create(kind: InviteKind.group)),
                ),
              ),
          ],
          GroupLinkActive(:final invite) => [
            _GroupLinkCard(
              invite: invite,
              household: household,
              origin: origin,
            ),
            const SizedBox(height: HlSpace.s3),
            Wrap(
              spacing: HlSpace.s2,
              runSpacing: HlSpace.s2,
              children: [
                if (!household.sharesOneList) renew(confirm: true),
                if (market != null)
                  MarketAction(
                    key: const ValueKey('invite-group-revoke'),
                    label: l10n.inviteGroupRevoke,
                    destructive: true,
                    onPressed: busy
                        ? null
                        : () => unawaited(_revoke(context, cubit, invite)),
                  )
                else
                  TextButton.icon(
                    key: const ValueKey('invite-group-revoke'),
                    style: withFocusRing(
                      TextButton.styleFrom(
                        foregroundColor: Theme.of(context).colorScheme.error,
                      ),
                      focusRingColor(
                        SnacklistColors.of(Theme.of(context).brightness),
                      ),
                    ),
                    icon: const Icon(Icons.block),
                    label: Text(l10n.inviteGroupRevoke),
                    onPressed: busy
                        ? null
                        : () => unawaited(_revoke(context, cubit, invite)),
                  ),
              ],
            ),
          ],
          GroupLinkFull(:final invite) => [
            _GroupLinkCard(
              invite: invite,
              household: household,
              origin: origin,
            ),
            const SizedBox(height: HlSpace.s3),
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: renew(confirm: false),
            ),
          ],
          GroupLinkRevoked() => [
            Semantics(
              liveRegion: true,
              child: Text(
                l10n.inviteGroupRevoked,
                key: const ValueKey('invite-group-revoked'),
              ),
            ),
            const SizedBox(height: HlSpace.s3),
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: renew(confirm: false),
            ),
          ],
        },
      ],
    );
  }

  Future<void> _revoke(
    BuildContext context,
    InvitesCubit cubit,
    Invite invite,
  ) async {
    final l10n = AppLocalizations.of(context);
    if (await _confirm(
      context,
      key: 'invite-group-revoke-dialog',
      title: l10n.inviteGroupRevokeTitle,
      body: household.sharesOneList && activeMarketColors(context) != null
          ? l10n.marketListRevokeBody
          : l10n.inviteGroupRevokeBody,
      action: l10n.inviteGroupRevokeConfirm,
      danger: true,
    )) {
      await cubit.revoke(invite);
    }
  }

  static Future<void> _renew(
    BuildContext context,
    InvitesCubit cubit, {
    required bool confirm,
  }) async {
    final l10n = AppLocalizations.of(context);
    if (!confirm ||
        await _confirm(
          context,
          key: 'invite-group-renew-dialog',
          title: l10n.inviteGroupRenewTitle,
          body: l10n.inviteGroupRenewBody,
          action: l10n.inviteGroupRenew,
          danger: false,
        )) {
      await cubit.renewGroup();
    }
  }

  static Future<bool> _confirm(
    BuildContext context, {
    required String key,
    required String title,
    required String body,
    required String action,
    required bool danger,
  }) async =>
      await showDialog<bool>(
        context: context,
        builder: (dialog) {
          if (activeMarketColors(dialog) case final colors?) {
            return MarketConfirm(
              key: ValueKey(key),
              colors: colors,
              question: title,
              explanation: body,
              confirmKey: ValueKey('$key-confirm'),
              confirm: action,
              cancel: AppLocalizations.of(dialog).cancel,
              destructive: danger,
            );
          }
          return AlertDialog(
            key: ValueKey(key),
            title: Text(title),
            content: Text(body),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(dialog).pop(false),
                child: Text(AppLocalizations.of(dialog).cancel),
              ),
              FilledButton(
                key: ValueKey('$key-confirm'),
                style: danger ? dangerButtonStyle(dialog) : null,
                onPressed: () => Navigator.of(dialog).pop(true),
                child: Text(action),
              ),
            ],
          );
        },
      ) ??
      false;
}

/// The group link on a sticker: its QR code beside how many joined, until
/// when, and its code; under it the ways to hand it out.
class const _GroupLinkCard({
  required final Invite invite,
  required final Household household,
  required final InviteContext origin,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final t = SnacklistColors.of(theme.brightness);
    final sharer = context.read<InviteSharer>();
    final link = inviteLink(invite.code);
    final until = invite.expiresAt.toLocal();
    if (activeMarketColors(context) != null) {
      return InviteCard(invite: invite, household: household, origin: origin);
    }
    return HlSticker(
      key: ValueKey('invite-group-${invite.code}'),
      child: Padding(
        padding: const EdgeInsets.all(HlSpace.s4),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: HlSpace.s4,
              children: [
                // Without APP_URL (a local build) the code stands in.
                InviteQr(
                  link ?? invite.code,
                  semanticLabel: l10n.inviteGroupQr,
                ),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        l10n.inviteGroupUses(invite.useCount, invite.maxUses),
                        key: const ValueKey('invite-group-uses'),
                        style: theme.textTheme.titleMedium,
                      ),
                      const SizedBox(height: HlSpace.s1),
                      Text(
                        invite.full
                            ? l10n.inviteGroupFull
                            : l10n.inviteValidUntil(until, until),
                        key: invite.full
                            ? const ValueKey('invite-group-full')
                            : null,
                        style: theme.textTheme.bodySmall?.copyWith(
                          color: invite.full ? t.text : t.textMuted,
                        ),
                      ),
                      const SizedBox(height: HlSpace.s3),
                      Semantics(
                        container: true,
                        label: '${l10n.inviteCodeLabel} ${invite.code}',
                        excludeSemantics: true,
                        child: Text(
                          invite.code,
                          style: theme.textTheme.titleMedium?.copyWith(
                            letterSpacing: 3,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            if (!invite.full) ...[
              const SizedBox(height: HlSpace.s4),
              // Full width and stacked: side by side, "Link kopieren" and
              // "Code kopieren" wrapped to two rows of different widths.
              Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                spacing: HlSpace.s2,
                children: [
                  if (sharer.canShare)
                    Builder(
                      builder: (button) => FilledButton.icon(
                        key: const ValueKey('invite-group-share'),
                        icon: const Icon(Icons.ios_share),
                        label: Text(l10n.share),
                        onPressed: () => unawaited(
                          shareInvite(button, invite, household, origin),
                        ),
                      ),
                    ),
                  if (link != null)
                    OutlinedButton.icon(
                      key: const ValueKey('invite-group-copy-link'),
                      icon: const Icon(Icons.link),
                      label: Text(l10n.copyLink),
                      onPressed: () => unawaited(
                        _copy(context, link, InviteChannel.copyLink),
                      ),
                    ),
                  OutlinedButton.icon(
                    key: const ValueKey('invite-group-copy-code'),
                    icon: const Icon(Icons.copy),
                    label: Text(l10n.copyCode),
                    onPressed: () => unawaited(
                      _copy(context, invite.code, InviteChannel.copyCode),
                    ),
                  ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }

  Future<void> _copy(
    BuildContext context,
    String text,
    InviteChannel channel,
  ) async {
    final l10n = AppLocalizations.of(context);
    final notices = Notices.of(context);
    trackInviteSent(context.read<Analytics>(), channel, origin, invite.kind);
    await context.read<InviteSharer>().copy(text);
    notices.showSnackBar(
      SnackBar(
        content: Text(
          channel == InviteChannel.copyLink ? l10n.linkCopied : l10n.codeCopied,
        ),
      ),
    );
  }
}

/// [data] as a QR code, [size] square: navy modules on a white plate with
/// the four-module quiet zone, in dark mode too (scanners need the
/// contrast).
class const InviteQr(
  final String data, {
  required final String semanticLabel,
  final double size = 112,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    image: true,
    label: semanticLabel,
    excludeSemantics: true,
    child: DecoratedBox(
      decoration: const BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.all(Radius.circular(HlRadius.s)),
      ),
      child: SizedBox.square(
        dimension: size,
        child: CustomPaint(
          key: const ValueKey('invite-qr'),
          painter: _QrPainter(
            QrImage(QrCode(payload: QrPayload.fromString(data))),
            SnacklistColors.of(Brightness.light).text,
          ),
        ),
      ),
    ),
  );
}

class _QrPainter(final QrImage _image, final Color _color)
    extends CustomPainter {
  static const _quiet = 4;

  @override
  void paint(Canvas canvas, Size size) {
    final count = _image.moduleCount;
    final module = size.shortestSide / (count + 2 * _quiet);
    final paint = Paint()
      ..color = _color
      ..isAntiAlias = false;
    final path = Path();
    for (var row = 0; row < count; row++) {
      for (var col = 0; col < count; col++) {
        if (_image.isDark(row, col)) {
          path.addRect(
            Rect.fromLTWH(
              (col + _quiet) * module,
              (row + _quiet) * module,
              // A hair over, so neighbours meet without seams.
              module + 0.5,
              module + 0.5,
            ),
          );
        }
      }
    }
    canvas.drawPath(path, paint);
  }

  @override
  bool shouldRepaint(_QrPainter old) =>
      old._image != _image || old._color != _color;
}

/// "Wer ist beigetreten": who joined with the group link shown, with the
/// day; nothing while there is no group link.
class const InviteJoinsList({super.key}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final t = SnacklistColors.of(theme.brightness);
    final state = context.watch<InvitesCubit>().state;
    if (state.group is GroupLinkNone) {
      return const SizedBox.shrink();
    }
    final joins = state.joins;
    final c = activeMarketColors(context);
    return Column(
      key: const ValueKey('invite-joins'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (c != null)
          MarketSectionTitle(l10n.inviteJoinsTitle, inset: false)
        else
          HlSectionLabel(l10n.inviteJoinsTitle, padding: _labelPadding),
        if (joins == null)
          const SizedBox.shrink()
        else if (joins.isEmpty)
          Text(
            l10n.inviteJoinsEmpty,
            key: const ValueKey('invite-joins-empty'),
            style: c == null
                ? theme.textTheme.bodyMedium?.copyWith(color: t.textMuted)
                : MarketType.detail.copyWith(color: c.detail),
          )
        else
          for (final join in joins)
            if (c != null)
              MarketMenuRow(
                icon: Icons.person_outline,
                label: join.displayName.isEmpty
                    ? l10n.householdMemberUnnamed
                    : join.displayName,
                detail: l10n.inviteJoinedOn(join.joinedAt.toLocal()),
              )
            else
              Padding(
                padding: const EdgeInsets.symmetric(vertical: HlSpace.s2),
                child: Row(
                  spacing: HlSpace.s3,
                  children: [
                    Icon(Icons.person_outline, size: 20, color: t.textMuted),
                    Expanded(
                      child: Text(
                        join.displayName.isEmpty
                            ? l10n.householdMemberUnnamed
                            : join.displayName,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    Text(
                      l10n.inviteJoinedOn(join.joinedAt.toLocal()),
                      style: theme.textTheme.bodySmall?.copyWith(
                        color: t.textMuted,
                      ),
                    ),
                  ],
                ),
              ),
      ],
    );
  }
}
