import 'dart:async';

import 'package:family_groceries/analytics/events.dart' show JoinMethod;
import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/design/code_field.dart';
import 'package:family_groceries/design/field_border.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_confirm.dart';
import 'package:family_groceries/design/sticker.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/household/invite_repository.dart';
import 'package:family_groceries/household/join_code_cubit.dart';
import 'package:family_groceries/household/onboarding_page.dart';
import 'package:family_groceries/household/pending_invite.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/onboarding/draft.dart';
import 'package:family_groceries/onboarding/onboarding_cubit.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// Which of the join page's facts a typed code's preview shows (JH-Q9:
/// each can be turned off on its own until Legal approves them for the
/// app).
@immutable
class const InvitePreviewFields({
  final bool inviter = true,
  final bool household = true,
  final bool members = true,
  final bool openItems = true,
  // Read by no card: the preview shows no Premium line.
  final bool premium = true,
});

/// The preview's fields in this build: the join page's set.
const invitePreviewFields = InvitePreviewFields();

/// The guided start looks up the eight-character code once complete.
/// Continue keeps the code like an opened link and ends the guided start.
/// The router signs in first when needed. Independent lists ask for
/// confirmation on the signed-in join screen, even for an automatic join.
class const JoinCodeScreen({
  final InvitePreviewFields fields = invitePreviewFields,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => JoinCodeCubit(context.read<InviteRepository>()),
    child: _JoinCodeView(fields: fields),
  );
}

class const _JoinCodeView({required final InvitePreviewFields fields})
    extends StatefulWidget {
  @override
  State<_JoinCodeView> createState() => _JoinCodeViewState();
}

class _JoinCodeViewState() extends State<_JoinCodeView> {
  final _code = TextEditingController();

  @override
  void dispose() {
    _code.dispose();
    super.dispose();
  }

  Future<void> _join(CodeFound choice, MarketColors? colors) async {
    final onboarding = context.read<OnboardingCubit>();
    final draft = onboarding.state;
    if (colors != null &&
        draft != null &&
        draft.privateList &&
        (draft.items.isNotEmpty ||
            draft.name != null ||
            draft.stores.isNotEmpty)) {
      final t = AppLocalizations.of(context);
      final discard = await showDialog<bool>(
        context: context,
        builder: (_) => MarketConfirm(
          colors: colors,
          question: t.marketDraftDiscard,
          explanation: t.marketDraftDiscardBody,
          confirm: t.marketDraftJoin,
          destructive: true,
          cancel: t.cancel,
        ),
      );
      if (!mounted ||
          discard != true ||
          ModalRoute.of(context)?.isCurrent != true ||
          !identical(context.read<JoinCodeCubit>().state, choice) ||
          !identical(onboarding.state, draft)) {
        return;
      }
    }
    context.read<PendingInvite>().remember(choice.code, via: JoinMethod.code);
    // Gone before any join: the router must not set the draft up in the
    // joined household.
    onboarding.discard();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final cubit = context.read<JoinCodeCubit>();
    final state = context.watch<JoinCodeCubit>().state;
    final fromLists = context.select<Flags?, bool>(
      (flags) => flags?.isOn(independentListsFlag) ?? false,
    );
    final listInvite = state is CodeFound && state.invite.independent;
    final colors = MarketPreference.previewOf(context)?.of(theme.brightness);
    final label = listInvite ? l10n.flatJoin : l10n.jh2JoinCodeJoin;
    final submit = state is CodeFound
        ? () => unawaited(_join(state, colors))
        : null;
    return OnboardingPage(
      title: fromLists || listInvite ? l10n.joinWithCode : l10n.joinTitle,
      listKey: const ValueKey('join-code-screen'),
      onBack: () => context.read<OnboardingCubit>().at(
        fromLists ? OnboardingStep.who : OnboardingStep.name,
      ),
      children: [
        Semantics(
          header: true,
          child: Text(
            l10n.jh2JoinCodeHeading,
            style: colors == null
                ? theme.textTheme.headlineSmall
                : MarketType.sheet.copyWith(color: colors.text),
          ),
        ),
        const SizedBox(height: HlSpace.s2),
        Text(
          fromLists || listInvite ? l10n.flatCodeHelp : l10n.jh2JoinCodeHelp,
        ),
        const SizedBox(height: HlSpace.s5),
        LabeledField(
          label: l10n.inviteCode,
          field: CodeField(
            controller: _code,
            autofocus: true,
            inputFormatters: const [InviteCodeFormatter()],
            onChanged: cubit.changed,
          ),
        ),
        const SizedBox(height: HlSpace.s4),
        switch (state) {
          CodeTyping() => const SizedBox.shrink(),
          CodeLookingUp() => const Center(
            child: Padding(
              padding: EdgeInsets.all(HlSpace.s2),
              child: CircularProgressIndicator(),
            ),
          ),
          CodeFound(:final invite) => InvitePreviewCard(
            invite: invite,
            fields: widget.fields,
          ),
          CodeUnavailable() => ProblemText(
            l10n.jh2CodeUnavailable,
            key: const ValueKey('join-code-problem'),
          ),
          CodeRateLimited() => ProblemText(
            l10n.jh2CodeRateLimited,
            key: const ValueKey('join-code-problem'),
          ),
          CodeLookupFailed(:final problem) => Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              ProblemText(
                householdProblemText(
                  l10n,
                  problem,
                  independent: independentMembership(
                    context.read<SessionCubit>().state,
                  ),
                ),
                key: const ValueKey('join-code-problem'),
              ),
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: TextButton(
                  key: const ValueKey('join-code-retry'),
                  onPressed: cubit.retry,
                  child: Text(l10n.retry),
                ),
              ),
            ],
          ),
        },
        const SizedBox(height: HlSpace.s5),
        if (colors != null)
          MarketButton(
            key: const ValueKey('join-code-join'),
            label: label,
            colors: colors,
            onPressed: submit,
          )
        else
          FilledButton(
            key: const ValueKey('join-code-join'),
            onPressed: submit,
            child: Text(label),
          ),
      ],
    );
  }
}

/// What a code leads to, as the join page shows it: „Peter lädt dich zu
/// „Familie Trost“ ein“, „3 Mitglieder · 12 offene Einträge“ (no Premium line).
/// Only the [fields] that are on; the title reads well with either name
/// off.
class const InvitePreviewCard({
  required final PublicInviteOpen invite,
  final InvitePreviewFields fields = invitePreviewFields,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final t = SnacklistColors.of(theme.brightness);
    final inviter = fields.inviter ? invite.inviter : null;
    final household = fields.household ? invite.household : null;
    final title = switch ((inviter, household)) {
      (final inviter?, final household?) => l10n.jh2InvitedBy(
        inviter,
        household,
      ),
      (null, final household?) => l10n.jh2InvitedTo(household),
      (_, null) when invite.independent => l10n.flatJoinPreview,
      (final inviter?, null) => l10n.jh2InvitedByInviter(inviter),
      (null, null) => l10n.jh2InvitedToHousehold,
    };
    final facts = [
      if (fields.members) l10n.jh2PreviewMembers(invite.members),
      if (fields.openItems) l10n.jh2PreviewOpenItems(invite.openItems),
    ];
    final c = activeMarketColors(context);
    const key = ValueKey('join-code-preview');
    final content = Semantics(
      container: true,
      liveRegion: true,
      child: Padding(
        padding: const EdgeInsets.all(HlSpace.s4),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: HlSpace.s2,
          children: [
            Text(
              title,
              style: theme.textTheme.titleMedium?.copyWith(
                color: c?.text ?? t.text,
                fontWeight: FontWeight.w700,
              ),
            ),
            if (invite.independent) Text(l10n.flatJoinHint),
            if (facts.isNotEmpty)
              Text(
                facts.join(' · '),
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: c?.detail ?? t.textMuted,
                ),
              ),
          ],
        ),
      ),
    );
    return c == null
        ? HlSticker(key: key, child: content)
        : DecoratedBox(
            key: key,
            decoration: BoxDecoration(
              color: c.field,
              border: Border.all(color: c.boundary),
              borderRadius: marketCorners(
                MarketTokens.round,
                MarketTokens.tight,
              ),
            ),
            child: content,
          );
  }
}
