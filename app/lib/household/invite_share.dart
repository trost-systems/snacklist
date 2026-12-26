import 'dart:async';

import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/copy_feedback.dart';
import 'package:family_groceries/core/environment.dart';
import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/household/invite_repository.dart';
import 'package:family_groceries/household/invite_sheet.dart';
import 'package:family_groceries/household/web_share.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';
import 'package:share_plus/share_plus.dart';

/// Where an invite was handed out, for `invite_sent`'s `context`.
enum InviteContext() {
  /// Step 3, right after creating the household.
  onboarding,

  /// More's Einladungen.
  settings,

  /// The invite sheet from a household's row in the switcher (job 169b).
  switcher,

  /// The invite sheet from the household page (job 169b).
  household,
}

/// How an invite was handed out, for `invite_sent`'s `channel`.
enum InviteChannel(final String wire) {
  shareSheet('share_sheet'),
  copyLink('copy_link'),
  copyCode('copy_code'),
}

/// The share sheet (iOS, Android, Web Share) and the clipboard. Tests pass
/// their own.
abstract interface class InviteSharer() {
  /// Whether [share] opens a system sheet here; otherwise the invite offers
  /// copying only.
  bool get canShare;

  Future<void> share(String text, {Rect? origin});

  Future<void> copy(String text);
}

class PlatformInviteSharer() implements InviteSharer {
  @override
  bool get canShare => shareSheetAvailable();

  @override
  Future<void> share(String text, {Rect? origin}) async {
    try {
      await SharePlus.instance.share(
        ShareParams(
          text: text,
          // iPad anchors the share popover here.
          sharePositionOrigin: origin,
          // No mailto: link where there is no sheet; the card offers copying.
          mailToFallbackEnabled: false,
        ),
      );
    } on Object {
      // No sheet after all (the web asks for a fresh tap): the card with
      // the code, the link and the copy buttons stays on screen.
    }
  }

  @override
  Future<void> copy(String text) =>
      Clipboard.setData(ClipboardData(text: text));
}

String get _linkBase => kIsWeb ? webRoot : Environment.appUrl;

bool get canInviteByLink => _linkBase.isNotEmpty;

/// The link of invite [code]: the page's origin on the web, APP_URL in the
/// apps (https://app.snacklist.app, which opens the installed app through
/// universal links and App Links). Null in a build without APP_URL.
String? inviteLink(String code) {
  final base = _linkBase;
  return base.isEmpty ? null : '$base${joinPath(code)}';
}

/// What the share sheet sends, in the app's language, worded for who
/// shops in [household] (its kind): the link and the code, which can be
/// typed after installing the app. The user sends it; Snacklist never does
/// (N-18).
String inviteShareText(
  AppLocalizations l10n,
  String code,
  Household household,
) => switch (inviteLink(code)) {
  final link? when household.sharesOneList => l10n.flatShareText(
    household.inviteTitle(l10n),
    link,
    code,
  ),
  final link? => l10n.inviteShareKind(
    household.kind?.name ?? 'other',
    household.name,
    link,
    code,
  ),
  null when household.sharesOneList => l10n.flatShareCodeOnly(
    household.inviteTitle(l10n),
    code,
  ),
  null => l10n.inviteShareTextCodeOnly(code),
};

/// What anyone with an invite link sees on the public join page (Legal
/// N-112): plain muted text beside the controls that make or share one,
/// never inside a pill or button.
class const InviteJoinPageHint({
  final TextAlign textAlign = TextAlign.start,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final l10n = AppLocalizations.of(context);
    final independent = independentMembership(
      context.watch<SessionCubit>().state,
    );
    return Text(
      independent ? l10n.flatPreview : l10n.inviteJoinPageHint,
      key: const ValueKey('invite-join-page-hint'),
      textAlign: textAlign,
      style: theme.textTheme.bodySmall?.copyWith(
        color:
            activeMarketColors(context)?.detail ??
            SnacklistColors.of(theme.brightness).textMuted,
      ),
    );
  }
}

/// One invite: its code and link, how long it is valid, with JH2 its QR
/// code (JH-Q7), and the ways to hand it out. Each way is one
/// `invite_sent`; the code and the link never go to analytics.
class const InviteCard({
  required final Invite invite,
  required final Household household,
  required final InviteContext origin,

  /// More's Einladungen: revoke this invite.
  final VoidCallback? onRevoke,

  /// Accepted while the screen is open (job 168b): who joined, empty when
  /// they have no name; null while open.
  final String? joinedBy,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final sharer = context.read<InviteSharer>();
    final link = inviteLink(invite.code);
    final until = invite.expiresAt.toLocal();
    final qr = context.select<Flags?, bool>(
      (f) => f?.isOn(joinHouseholdJh2Flag) ?? false,
    );
    if (activeMarketColors(context) != null) {
      final group = invite.kind == InviteKind.group;
      return _MarketInviteTicket(
        key: ValueKey(
          group ? 'invite-group-${invite.code}' : 'invite-${invite.code}',
        ),
        invite: invite,
        destination: household.inviteTitle(l10n),
        link: link,
        joinedBy: joinedBy,
        showQr: group || qr || household.sharesOneList,
        onCopyCode: () =>
            unawaited(_copy(context, invite.code, InviteChannel.copyCode)),
        onCopyLink: link == null
            ? null
            : () => unawaited(_copy(context, link, InviteChannel.copyLink)),
        onShare: sharer.canShare
            ? (button) =>
                  unawaited(shareInvite(button, invite, household, origin))
            : null,
        onRevoke: onRevoke,
      );
    }
    return Card.outlined(
      key: ValueKey('invite-${invite.code}'),
      margin: EdgeInsets.zero,
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // One node "Code ABCD2345" for screen readers (and e2e).
            Semantics(
              container: true,
              label: '${l10n.inviteCodeLabel} ${invite.code}',
              excludeSemantics: true,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(l10n.inviteCodeLabel, style: theme.textTheme.labelLarge),
                  Text(
                    invite.code,
                    style: theme.textTheme.headlineMedium?.copyWith(
                      letterSpacing: 4,
                    ),
                  ),
                ],
              ),
            ),
            // Own nodes, so screen readers (and the web's DOM) read each
            // line instead of one label for the whole card.
            if (link != null) ...[
              const SizedBox(height: 8),
              Semantics(
                container: true,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      l10n.inviteLinkLabel,
                      style: theme.textTheme.labelLarge,
                    ),
                    Text(link, key: const ValueKey('invite-link')),
                  ],
                ),
              ),
            ],
            const SizedBox(height: 8),
            Semantics(
              container: true,
              child: Text(
                l10n.inviteValidUntil(until, until),
                style: theme.textTheme.bodySmall,
              ),
            ),
            if ((qr || household.sharesOneList) && joinedBy == null) ...[
              const SizedBox(height: 16),
              // Without APP_URL (a local build) the code stands in.
              Center(
                child: InviteQr(
                  link ?? invite.code,
                  semanticLabel: l10n.inviteQrPerson,
                ),
              ),
            ],
            const SizedBox(height: 16),
            if (joinedBy case final name?)
              Semantics(
                key: const ValueKey('invite-joined'),
                container: true,
                liveRegion: true,
                child: Row(
                  spacing: 8,
                  children: [
                    Icon(Icons.check_circle, color: theme.colorScheme.primary),
                    Expanded(
                      child: Text(
                        name.trim().isEmpty
                            ? l10n.inviteJoined
                            : l10n.inviteJoinedName(name.trim()),
                        style: theme.textTheme.titleSmall,
                      ),
                    ),
                  ],
                ),
              )
            else
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  if (sharer.canShare)
                    Builder(
                      builder: (button) => FilledButton.icon(
                        key: const ValueKey('invite-share'),
                        icon: const Icon(Icons.ios_share),
                        label: Text(l10n.share),
                        onPressed: () => unawaited(
                          shareInvite(button, invite, household, origin),
                        ),
                      ),
                    ),
                  if (link != null)
                    OutlinedButton.icon(
                      key: const ValueKey('invite-copy-link'),
                      icon: const Icon(Icons.link),
                      label: Text(l10n.copyLink),
                      onPressed: () => unawaited(
                        _copy(context, link, InviteChannel.copyLink),
                      ),
                    ),
                  OutlinedButton.icon(
                    key: const ValueKey('invite-copy-code'),
                    icon: const Icon(Icons.copy),
                    label: Text(l10n.copyCode),
                    onPressed: () => unawaited(
                      _copy(context, invite.code, InviteChannel.copyCode),
                    ),
                  ),
                  if (onRevoke != null)
                    TextButton.icon(
                      key: const ValueKey('invite-revoke'),
                      style: withFocusRing(
                        TextButton.styleFrom(
                          foregroundColor: theme.colorScheme.error,
                        ),
                        focusRingColor(SnacklistColors.of(theme.brightness)),
                      ),
                      icon: const Icon(Icons.block),
                      label: Semantics(
                        label: l10n.inviteRevokeLabel(invite.code),
                        excludeSemantics: true,
                        child: Text(l10n.inviteRevoke),
                      ),
                      onPressed: onRevoke,
                    ),
                ],
              ),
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
    final analytics = context.read<Analytics>();
    await copyWithNotice(
      context,
      text,
      write: context.read<InviteSharer>().copy,
      success: channel == InviteChannel.copyLink
          ? l10n.linkCopied
          : l10n.codeCopied,
      onCopied: () => trackInviteSent(analytics, channel, origin, invite.kind),
    );
  }
}

/// The QR, code and link are ways to pass on ONE invitation. Keep the
/// expiry and revoke control on that same ticket, even with multiple codes.
class const _MarketInviteTicket({
  required final Invite invite,
  required final String destination,
  required final String? link,
  required final bool showQr,
  required final String? joinedBy,
  required final VoidCallback onCopyCode,
  required final VoidCallback? onCopyLink,
  required final ValueChanged<BuildContext>? onShare,
  required final VoidCallback? onRevoke,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final c = marketColors(context);
    final l10n = AppLocalizations.of(context);
    final group = invite.kind == InviteKind.group;
    final prefix = group ? 'invite-group' : 'invite';
    final until = invite.expiresAt.toLocal();
    final qr = InviteQr(
      link ?? invite.code,
      size: 128,
      semanticLabel: group ? l10n.inviteGroupQr : l10n.inviteQrPerson,
    );
    final detail = MarketType.detail.copyWith(color: c.detail);
    final info = Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: HlSpace.s1,
      children: [
        if (group)
          Text(
            l10n.inviteGroupUses(invite.useCount, invite.maxUses),
            key: const ValueKey('invite-group-uses'),
            style: MarketType.row.copyWith(color: c.text),
          ),
        Semantics(
          container: true,
          label: '${l10n.inviteCodeLabel} ${invite.code}',
          excludeSemantics: true,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(l10n.inviteCodeLabel, style: detail),
              Text(
                invite.code,
                style: MarketType.section.copyWith(
                  color: c.text,
                  letterSpacing: 1.2,
                ),
              ),
            ],
          ),
        ),
        Text(
          invite.full
              ? l10n.inviteGroupFull
              : l10n.inviteValidUntil(until, until),
          key: invite.full ? const ValueKey('invite-group-full') : null,
          style: detail,
        ),
      ],
    );
    return Container(
      padding: const EdgeInsets.all(HlSpace.s3),
      decoration: BoxDecoration(
        borderRadius: marketCorners(MarketTokens.round, MarketTokens.tight),
        color: c.field,
        border: Border.all(color: c.boundary),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: HlSpace.s3,
        children: [
          // The name above the explanation can have scrolled out of view.
          HlWordWrapText(
            destination,
            style: MarketType.section.copyWith(color: c.text),
          ),
          if (joinedBy case final name?)
            Semantics(
              key: const ValueKey('invite-joined'),
              container: true,
              liveRegion: true,
              child: Row(
                spacing: HlSpace.s2,
                children: [
                  Icon(Icons.check_circle, color: c.success),
                  Expanded(
                    child: HlWordWrapText(
                      name.trim().isEmpty
                          ? l10n.inviteJoined
                          : l10n.inviteJoinedName(name.trim()),
                      style: MarketType.row.copyWith(color: c.text),
                    ),
                  ),
                ],
              ),
            )
          else if (showQr)
            LayoutBuilder(
              builder: (context, bounds) {
                final size = MediaQuery.textScalerOf(context)
                    .scale(MarketType.section.fontSize!);
                if (bounds.maxWidth < 140 + 8 * size) {
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    spacing: HlSpace.s2,
                    children: [
                      Center(child: qr),
                      info,
                    ],
                  );
                }
                return Row(
                  spacing: HlSpace.s3,
                  children: [
                    qr,
                    Expanded(child: info),
                  ],
                );
              },
            )
          else
            info,
          if (link case final url? when !group && joinedBy == null)
            Text(url, key: const ValueKey('invite-link'), style: detail),
          if (!invite.full && joinedBy == null) ...[
            const Divider(height: 1),
            MarketActionGrid(
              actions: [
                if (onShare case final share?)
                  Builder(
                    builder: (button) => MarketAction(
                      key: ValueKey('$prefix-share'),
                      label: l10n.share,
                      icon: Icons.ios_share,
                      onPressed: () => share(button),
                    ),
                  ),
                if (onCopyLink case final copy?)
                  MarketAction(
                    key: ValueKey('$prefix-copy-link'),
                    label: l10n.copyLink,
                    onPressed: copy,
                  ),
                MarketAction(
                  key: ValueKey('$prefix-copy-code'),
                  label: l10n.copyCode,
                  onPressed: onCopyCode,
                ),
                if (!group && onRevoke != null)
                  MarketAction(
                    key: const ValueKey('invite-revoke'),
                    label: l10n.inviteRevoke,
                    semanticsLabel: l10n.inviteRevokeLabel(invite.code),
                    destructive: true,
                    onPressed: onRevoke,
                  ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

/// Opens the share sheet with [invite]'s text for [household], anchored at
/// [button] (the iPad's popover), and counts it once.
Future<void> shareInvite(
  BuildContext button,
  Invite invite,
  Household household,
  InviteContext origin,
) async {
  final sharer = button.read<InviteSharer>();
  final text = inviteShareText(
    AppLocalizations.of(button),
    invite.code,
    household,
  );
  final box = button.findRenderObject() as RenderBox?;
  trackInviteSent(
    button.read<Analytics>(),
    InviteChannel.shareSheet,
    origin,
    invite.kind,
  );
  await sharer.share(
    text,
    origin: box == null ? null : box.localToGlobal(Offset.zero) & box.size,
  );
}

void trackInviteSent(
  Analytics analytics,
  InviteChannel channel,
  InviteContext origin,
  InviteKind kind,
) {
  analytics
    ..track('invite_sent', {
      'channel': channel.wire,
      'context': origin.name,
      'kind': kind.name,
    })
    ..track('list_shared');
}
