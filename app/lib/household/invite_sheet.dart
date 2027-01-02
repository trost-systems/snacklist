import 'dart:async';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/pop_if_current.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_confirm.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/household/invite_repository.dart';
import 'package:family_groceries/household/invite_share.dart';
import 'package:family_groceries/household/invites_cubit.dart';
import 'package:family_groceries/household/list_contacts.dart';
import 'package:family_groceries/household/onboarding_page.dart';
import 'package:family_groceries/household/sharing_access.dart';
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
        .where((h) => h.id == household.id && (h.role.manages))
        .firstOrNull;
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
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
    final user = context.select<SessionCubit, String?>(
      (session) => switch (session.state) {
        InHousehold(:final userId) => userId,
        _ => null,
      },
    );
    final panel = InvitesScope(
      key: ValueKey((user, current.id, current.role, current.listId)),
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
/// shows, person invites, and the group link with who joined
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
    final market = marketColors(context);
    final state = context.watch<InvitesCubit>().state;
    final problem = state.problem;
    final flags = context.watch<Flags?>();
    final paid = flags?.sharingRequiresPremium ?? false;
    final showGroup = household.role.manages && state.group is GroupLinkActive;
    // Allow the one-person heading to settle just below the fixed header
    // after creation, even when the ticket is shorter than the viewport.
    final alignTicket =
        !showGroup && problem == null && state.people.isNotEmpty;
    Widget choices({required bool existingOnly}) {
      Widget codes(bool hasContacts) => ConstrainedBox(
        constraints: BoxConstraints(minHeight: alignTicket ? viewport : 0),
        child: PersonInviteSection(
          household: household,
          origin: origin,
          hasContacts: hasContacts,
          existingOnly: existingOnly,
        ),
      );
      return household.listId == null
          ? codes(false)
          : ListContacts(
              key: ValueKey(household.listId),
              list: household,
              existingOnly: existingOnly,
              alternatives: codes,
            );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const SizedBox(height: HlSpace.s3),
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
          l10n.marketListAccess,
          key: const ValueKey('list-sharing-warning'),
          style: MarketType.body.copyWith(color: market.text),
        ),
        if (household.role.manages)
          if (paid)
            _PaidInvites(choices: choices)
          else
            choices(existingOnly: flags?.sharingPending ?? true),
        if (showGroup) ...[
          GroupLinkSection(household: household, origin: origin),
          const InviteJoinsList(),
        ],
        if (problem != null)
          Padding(
            padding: const EdgeInsets.only(top: HlSpace.s3),
            child: MarketRetryLine(
              message: householdProblemText(l10n, problem),
              messageKey: const ValueKey('invites-problem'),
              retryKey: const ValueKey('invites-retry'),
              retry: () => unawaited(context.read<InvitesCubit>().reload()),
            ),
          ),
      ],
    );
  }
}

class const _PaidInvites({
  required final Widget Function({required bool existingOnly}) choices,
}) extends StatefulWidget {
  @override
  State<_PaidInvites> createState() => _PaidInvitesState();
}

class _PaidInvitesState() extends State<_PaidInvites> {
  late final _access = context.read<SharingAccess>();
  late final _refresh = _access.refresh(context);

  @override
  Widget build(BuildContext context) => FutureBuilder<void>(
    future: _refresh,
    builder: (context, result) {
      final active =
          result.connectionState == ConnectionState.done &&
          !result.hasError &&
          _access.watchPremium(context);
      final t = AppLocalizations.of(context);
      final market = marketColors(context);
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (result.connectionState == ConnectionState.done && !active) ...[
            const SizedBox(height: HlSpace.s3),
            Text(
              t.sharePremium,
              style: MarketType.body.copyWith(color: market.text),
            ),
            const SizedBox(height: HlSpace.s3),
            MarketButton(
              key: const ValueKey('sharing-plans'),
              colors: market,
              label: t.firstPlans,
              onPressed: () => openSharingPlans(context),
            ),
          ],
          widget.choices(existingOnly: !active),
        ],
      );
    },
  );
}

/// A person invite: "Neue Einladung" makes one (the apps open the share
/// sheet at once), and each open one shows as an [InviteCard] to share,
/// copy or revoke.
class const PersonInviteSection({
  required final Household household,
  required final InviteContext origin,
  final bool hasContacts = false,
  final bool existingOnly = false,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final state = context.watch<InvitesCubit>().state;
    final cubit = context.read<InvitesCubit>();
    final market = marketColors(context);
    final people = state.people;
    // The first read must finish so creating a code cannot replace an
    // older live invitation with an incomplete snapshot.
    final create = state.busy || state.invites == null
        ? null
        : () => unawaited(_create(context, household, origin));
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (!existingOnly) ...[
          MarketSectionTitle(
            !canInviteByLink
                ? l10n.marketInviteCodeWays
                : l10n.marketInviteWays,
            inset: false,
          ),
          HlWordWrapText(
            l10n.marketInviteOnce,
            style: MarketType.row.copyWith(color: market.text),
          ),
          const SizedBox(height: HlSpace.s2),
          HlWordWrapText(
            l10n.flatPreview,
            style: MarketType.detail.copyWith(color: market.detail),
          ),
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
              icon: people.isNotEmpty ? Icons.add : Icons.qr_code,
              onPressed: create,
            ),
        ],
        if (state.invites == null && (state.problem == null))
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
    final Invite? invite;
    try {
      invite = await section.read<InvitesCubit>().create();
    } on HouseholdError catch (error) {
      if (error.problem != HouseholdProblem.sharingPremiumRequired) {
        rethrow;
      }
      if (section.mounted) {
        await showSharingPremium(section);
      }
      return;
    }
    // The new ticket follows the trigger. Keep the scope and the first
    // ticket together when the page outgrows the viewport.
    if (invite != null && section.mounted) {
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

/// Managers can inspect and revoke an existing link after conversion.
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
    final market = marketColors(context);
    final busy = state.busy || state.invites == null;
    final group = state.group;
    if (group is! GroupLinkActive) {
      return const SizedBox.shrink();
    }
    final invite = group.invite;
    return Column(
      key: const ValueKey('invite-group'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        MarketSectionTitle(l10n.inviteGroupTitle, inset: false),
        Text(
          l10n.inviteGroupBody,
          style: MarketType.detail.copyWith(color: market.detail),
        ),
        const SizedBox(height: HlSpace.s3),
        InviteCard(invite: invite, household: household, origin: origin),
        const SizedBox(height: HlSpace.s3),
        Wrap(
          spacing: HlSpace.s2,
          runSpacing: HlSpace.s2,
          children: [
            MarketAction(
              key: const ValueKey('invite-group-revoke'),
              label: l10n.inviteGroupRevoke,
              destructive: true,
              onPressed: busy
                  ? null
                  : () => unawaited(_revoke(context, cubit, invite)),
            ),
          ],
        ),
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
      body: l10n.marketListRevokeBody,
      action: l10n.inviteGroupRevokeConfirm,
      danger: true,
    )) {
      await cubit.revoke(invite);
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
          final colors = marketColors(dialog);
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
        },
      ) ??
      false;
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
    final state = context.watch<InvitesCubit>().state;
    if (state.group is GroupLinkNone) {
      return const SizedBox.shrink();
    }
    final joins = state.joins;
    final c = marketColors(context);
    return Column(
      key: const ValueKey('invite-joins'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        MarketSectionTitle(l10n.inviteJoinsTitle, inset: false),
        if (joins == null)
          const SizedBox.shrink()
        else if (joins.isEmpty)
          Text(
            l10n.inviteJoinsEmpty,
            key: const ValueKey('invite-joins-empty'),
            style: MarketType.detail.copyWith(color: c.detail),
          )
        else
          for (final join in joins)
            MarketMenuRow(
              icon: Icons.person_outline,
              label: join.displayName.isEmpty
                  ? l10n.householdMemberUnnamed
                  : join.displayName,
              detail: l10n.inviteJoinedOn(join.joinedAt.toLocal()),
            ),
      ],
    );
  }
}
