import 'dart:async';

import 'package:family_groceries/analytics/consent_screen.dart';
import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/legal_links.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/design/field_border.dart';
import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_setup.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/household/household_kind.dart';
import 'package:family_groceries/household/invite_repository.dart';
import 'package:family_groceries/household/join_code_screen.dart';
import 'package:family_groceries/household/onboarding_page.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/first_list.dart';
import 'package:family_groceries/onboarding/draft.dart';
import 'package:family_groceries/onboarding/invite_step.dart';
import 'package:family_groceries/onboarding/onboarding_cubit.dart';
import 'package:family_groceries/onboarding/onboarding_frame.dart';
import 'package:family_groceries/session/household_name.dart';
import 'package:family_groceries/session/login_screen.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

/// The screen of the guided start's [step]: the counted steps in their
/// shared [OnboardingSteps], join and setup on their own.
Widget onboardingStepScreen(OnboardingStep step) => countedSteps.contains(step)
    ? OnboardingSteps(step: step, body: _step)
    : _SignedInBackStays(child: _step(step));

Widget _step(OnboardingStep step) => switch (step) {
  OnboardingStep.usage => const _UsageStep(),
  OnboardingStep.who => const _WhoStep(),
  OnboardingStep.name => const _NameStep(),
  OnboardingStep.join => const JoinCodeScreen(),
  OnboardingStep.stores => const _StoresStep(),
  OnboardingStep.need => const _NeedStep(),
  OnboardingStep.account => const _AccountStep(),
  OnboardingStep.setup => const _SetupStep(),
  OnboardingStep.invite => const InviteStep(),
};

/// Android's back on a step without Zurück: signed out to the first
/// screen, the route under every step. Signed in, that screen („Schon ein
/// Konto? Anmelden“) is not theirs, and a pop runs no redirect, so back
/// stays on the step.
class const _SignedInBackStays({required final Widget child})
    extends StatelessWidget {
  @override
  Widget build(BuildContext context) => PopScope(
    canPop: context.watch<SessionCubit>().state is SignedOut,
    child: child,
  );
}

/// The words of [kind] on its chip.
String kindLabel(AppLocalizations l10n, HouseholdKind kind) => switch (kind) {
  HouseholdKind.partner => l10n.kindPartner,
  HouseholdKind.family => l10n.kindFamily,
  HouseholdKind.flat => l10n.kindFlat,
  HouseholdKind.club => l10n.kindClub,
  HouseholdKind.solo => l10n.kindSolo,
  HouseholdKind.other => l10n.kindOther,
};

/// The household name the answers suggest: one per kind, „Andere“ its own
/// words.
String suggestedHouseholdName(AppLocalizations l10n, OnboardingDraft draft) =>
    switch (draft.kind) {
      HouseholdKind.family => l10n.householdNameFamily,
      HouseholdKind.flat => l10n.householdNameFlat,
      HouseholdKind.club => l10n.householdNameClub,
      HouseholdKind.solo => l10n.householdNameSolo,
      HouseholdKind.other when validHouseholdName(draft.otherKind) =>
        draft.otherKind.trim(),
      HouseholdKind.partner ||
      HouseholdKind.other ||
      null => l10n.householdNameDefault,
    };

/// The draft under way; the router shows no step without one.
OnboardingDraft _draft(BuildContext context) =>
    context.watch<OnboardingCubit>().state ?? const OnboardingDraft();

/// „Weiter“ and, below it, „Überspringen“ as an equal button, not a grey
/// link (good friction: skipping is a real choice).
class const _NextAndSkip({
  required final String nextLabel,
  required final VoidCallback? onNext,
  final VoidCallback? onSkip,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    spacing: HlSpace.s2,
    children: [
      setupAction(
        key: const ValueKey('onboarding-next'),
        onPressed: onNext,
        label: nextLabel,
      ),
      if (onSkip != null)
        OutlinedButton(
          key: const ValueKey('onboarding-skip'),
          onPressed: onSkip,
          child: Text(AppLocalizations.of(context).onboardingSkip),
        ),
    ],
  );
}

/// The usage-data question, with the consent screen's exact words. The
/// router moves on to „Mit wem“ once the answer is stored.
class const _UsageStep() extends StatelessWidget {
  @override
  Widget build(BuildContext context) => const OnboardingStepPage(
    step: OnboardingStep.usage,
    children: [ConsentQuestion()],
  );
}

/// „Mit wem kaufst du ein?“: any number of kinds, „Andere“ with a field.
/// The first pick becomes the household; the others are kept for when a
/// user can have several (job 169).
class const _WhoStep() extends StatefulWidget {
  @override
  State<_WhoStep> createState() => _WhoStepState();
}

class _WhoStepState() extends State<_WhoStep> {
  late final TextEditingController _other;

  @override
  void initState() {
    super.initState();
    _other = TextEditingController(
      text: context.read<OnboardingCubit>().state?.otherKind ?? '',
    );
  }

  @override
  void dispose() {
    _other.dispose();
    super.dispose();
  }

  void _toggle(HouseholdKind kind) => context.read<OnboardingCubit>().update(
    (d) => d.copyWith(
      kinds: d.kinds.contains(kind)
          ? [...d.kinds.where((k) => k != kind)]
          : [...d.kinds, kind],
    ),
  );

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final t = SnacklistColors.of(theme.brightness);
    final draft = _draft(context);
    final onboarding = context.read<OnboardingCubit>();
    final independent = context.select<Flags?, bool>(
      (flags) => flags?.isOn(independentListsFlag) ?? false,
    );
    if (activeMarketColors(context) != null && privateStart(context)) {
      return const _FirstGroceries(private: true);
    }
    if (independent) {
      // Preserve the draft step across old installs and flag changes.
      return OnboardingStepPage(
        step: OnboardingStep.who,
        title: l10n.flatFirst,
        footer: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: HlSpace.s2,
          children: [
            FilledButton(
              key: const ValueKey('onboarding-private-list'),
              onPressed: () => onboarding.update(
                (d) => d.copyWith(step: OnboardingStep.name, privateList: true),
              ),
              child: Text(l10n.listNew),
            ),
            OutlinedButton(
              key: const ValueKey('onboarding-join-existing'),
              onPressed: () => onboarding.at(OnboardingStep.join),
              child: Text(l10n.joinWithCode),
            ),
          ],
        ),
        children: [
          Text(l10n.flatStart),
          const SizedBox(height: HlSpace.s4),
          Text(l10n.flatCreateHint),
        ],
      );
    }
    return OnboardingStepPage(
      step: OnboardingStep.who,
      title: l10n.whoTitle,
      footer: _NextAndSkip(
        nextLabel: l10n.onboardingNext,
        onNext: draft.kinds.isEmpty
            ? null
            : () => onboarding.at(OnboardingStep.name),
        onSkip: () => onboarding.update(
          (d) => d.copyWith(
            kinds: const [],
            otherKind: '',
            step: OnboardingStep.name,
          ),
        ),
      ),
      children: [
        Text(l10n.whoBody),
        const SizedBox(height: HlSpace.s4),
        Wrap(
          key: const ValueKey('onboarding-kinds'),
          spacing: HlSpace.s2,
          runSpacing: HlSpace.s2,
          children: [
            for (final kind in HouseholdKind.values)
              if (activeMarketColors(context) != null)
                MarketSetupChoice(
                  key: ValueKey('onboarding-kind-${kind.name}'),
                  label: kindLabel(l10n, kind),
                  selected: draft.kinds.contains(kind),
                  onPressed: () => _toggle(kind),
                )
              else
                FocusRingChip(
                  chip: FilterChip(
                    key: ValueKey('onboarding-kind-${kind.name}'),
                    label: Text(kindLabel(l10n, kind)),
                    labelStyle: theme.chipTheme.labelStyle?.copyWith(
                      color: draft.kinds.contains(kind) ? t.onHoney : t.text,
                    ),
                    selected: draft.kinds.contains(kind),
                    onSelected: (_) => _toggle(kind),
                  ),
                ),
          ],
        ),
        if (draft.kinds.contains(HouseholdKind.other)) ...[
          const SizedBox(height: HlSpace.s4),
          LabeledField(
            label: l10n.whoOtherLabel,
            field: TextField(
              autofillHints: null,
              key: const ValueKey('onboarding-kind-other-text'),
              controller: _other,
              maxLength: maxHouseholdName,
              inputFormatters: const [HouseholdNameLimit()],
              textCapitalization: TextCapitalization.sentences,
              decoration: InputDecoration(hintText: l10n.whoOtherHint),
              onChanged: (text) =>
                  onboarding.update((d) => d.copyWith(otherKind: text)),
            ),
          ),
        ],
        if (draft.kinds.length > 1) ...[
          const SizedBox(height: HlSpace.s3),
          Text(
            l10n.whoSeveral(kindLabel(l10n, draft.kinds.first)),
            key: const ValueKey('onboarding-kinds-several'),
            style: theme.textTheme.bodySmall?.copyWith(color: t.textMuted),
          ),
        ],
      ],
    );
  }
}

/// The household name, prefilled from „Mit wem“.
class const _NameStep() extends StatefulWidget {
  @override
  State<_NameStep> createState() => _NameStepState();
}

class _NameStepState() extends State<_NameStep> {
  late final _independent =
      context.read<Flags?>()?.isOn(independentListsFlag) ?? false;
  late final TextEditingController _name;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // Once: the suggestion needs the localizations, which initState can't
    // read.
    if (!_named) {
      _named = true;
      _name = TextEditingController(
        text: switch (context.read<OnboardingCubit>().state) {
          final draft? =>
            draft.name ??
                (_independent
                    ? AppLocalizations.of(context).listMain
                    : suggestedHouseholdName(
                        AppLocalizations.of(context),
                        draft,
                      )),
          null => '',
        },
      );
    }
  }

  var _named = false;
  var _invalid = false;

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  /// [text] as the draft keeps it: null while it is the suggestion, so a
  /// kind changed on the way back suggests its own name.
  String? _kept(String text) => switch (context.read<OnboardingCubit>().state) {
    final draft?
        when text.trim() ==
            (_independent
                ? AppLocalizations.of(context).listMain
                : suggestedHouseholdName(
                    AppLocalizations.of(context),
                    draft,
                  )) =>
      null,
    _ => text,
  };

  void _next() {
    if (!validHouseholdName(_name.text) ||
        (_independent && _name.text.trim().runes.length > 60)) {
      setState(() => _invalid = true);
      return;
    }
    context.read<OnboardingCubit>().update(
      (d) => d.copyWith(
        name: () => _kept(_name.text.trim()),
        step: OnboardingStep.stores,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return OnboardingStepPage(
      step: OnboardingStep.name,
      title: _independent ? l10n.flatNameTitle : l10n.nameTitle,
      footer: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: HlSpace.s2,
        children: [
          _NextAndSkip(nextLabel: l10n.onboardingNext, onNext: _next),
          if (!_independent &&
              context.select<Flags?, bool>(
                (f) => f?.isOn(joinHouseholdJh2Flag) ?? false,
              ))
            OutlinedButton(
              key: const ValueKey('onboarding-join-existing'),
              // The name typed so far stays in the draft for the way back.
              onPressed: () =>
                  context.read<OnboardingCubit>().at(OnboardingStep.join),
              child: Text(l10n.jh2JoinExisting, textAlign: TextAlign.center),
            ),
        ],
      ),
      children: [
        Text(l10n.nameBody),
        const SizedBox(height: HlSpace.s4),
        LabeledField(
          label: _independent ? l10n.listNameLabel : l10n.householdName,
          // The error as the field's hint too: on the web a merged label
          // would read it into the name (job 154b's pattern).
          field: Semantics(
            hint: _invalid
                ? (_independent
                      ? l10n.flatNameError
                      : l10n.householdNameInvalid)
                : '',
            child: TextField(
              autofillHints: null,
              key: const ValueKey('household-name'),
              controller: _name,
              maxLength: _independent ? 60 : maxHouseholdName,
              inputFormatters: const [HouseholdNameLimit()],
              textCapitalization: TextCapitalization.sentences,
              decoration: InputDecoration(
                error: _invalid
                    ? FieldError(
                        _independent
                            ? l10n.flatNameError
                            : l10n.householdNameInvalid,
                      )
                    : null,
              ),
              onChanged: (text) {
                if (_invalid) {
                  setState(() => _invalid = false);
                }
                context.read<OnboardingCubit>().update(
                  (d) => d.copyWith(name: () => _kept(text)),
                );
              },
              onSubmitted: (_) => _next(),
            ),
          ),
        ),
      ],
    );
  }
}

/// The stores: [NewStoresPicker]. „Überspringen“ starts without stores.
/// With the flag `open-store-app` the chips are the region's chains and
/// both hints go (job 321 OB-Q1).
class const _StoresStep() extends StatefulWidget {
  @override
  State<_StoresStep> createState() => _StoresStepState();
}

class _StoresStepState() extends State<_StoresStep> {
  final _picker = GlobalKey<NewStoresPickerState>();

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final onboarding = context.read<OnboardingCubit>();
    final linked = context.select<Flags?, bool>(
      (f) => f?.isOn(openStoreAppFlag) ?? false,
    );
    final storesOnly = context.select<Flags?, bool>(
      (flags) => flags?.isOn(hideCategoriesFlag) ?? false,
    );
    return OnboardingStepPage(
      step: OnboardingStep.stores,
      title: l10n.storesStepTitle,
      footer: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: HlSpace.s2,
        children: [
          _NextAndSkip(
            nextLabel: l10n.onboardingNext,
            onNext: () async {
              _picker.currentState?.addTyped();
              final names = onboarding.state?.stores;
              if (names == null) {
                return;
              }
              final reviewed = await NewStoresPicker.reviewApps(context, names);
              if (mounted &&
                  !onboarding.isClosed &&
                  reviewed != null &&
                  onboarding.state?.step == OnboardingStep.stores) {
                onboarding.update(
                  (d) =>
                      d.copyWith(stores: reviewed, step: OnboardingStep.need),
                );
              }
            },
            onSkip: () => onboarding.update(
              (d) => d.copyWith(stores: const [], step: OnboardingStep.need),
            ),
          ),
          if (!linked)
            Text(
              storesOnly && activeMarketColors(context) != null
                  ? l10n.marketSkipStoresHint
                  : l10n.skipStoresHint,
              textAlign: TextAlign.center,
              style: theme.textTheme.bodySmall?.copyWith(
                color: theme.colorScheme.onSurfaceVariant,
              ),
            ),
        ],
      ),
      children: [
        if (!linked) ...[
          Text(l10n.onboardingStoresHint),
          const SizedBox(height: HlSpace.s3),
        ],
        NewStoresPicker(
          key: _picker,
          stores: _draft(context).stores,
          onChanged: (stores) =>
              onboarding.update((d) => d.copyWith(stores: stores)),
          linked: linked,
        ),
      ],
    );
  }
}

/// Start with the list itself when the account can have a private list.
/// Returning to an older or household setup keeps its other questions.
class const _FirstGroceries({required final bool private})
    extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final c = marketColors(context);
    final draft = _draft(context);
    final onboarding = context.read<OnboardingCubit>();
    final items = draft.items;
    final name = draft.name?.trim();
    final listName = name == null || name.isEmpty ? t.listMain : name;
    void proceed() {
      final signedIn = context.read<SessionCubit>().state is! SignedOut;
      onboarding.update(
        (d) => d.copyWith(
          privateList: private || d.privateList,
          step: signedIn ? OnboardingStep.setup : OnboardingStep.account,
        ),
      );
    }

    return OnboardingStepLayout(
      body: FirstList(
        key: ValueKey(private ? 'onboarding-who' : 'onboarding-need'),
        items: [for (final item in items) item.text],
        add: (value) => onboarding.addItem(value, privateList: private),
        remove: onboarding.removeItem,
        options: private ? (name: listName, stores: draft.stores) : null,
        configure: private
            ? (changed) => onboarding.update(
                (d) => d.copyWith(
                  name: () => changed.name == t.listMain ? null : changed.name,
                  stores: changed.stores,
                  privateList: true,
                ),
              )
            : null,
        actions: Column(
          mainAxisSize: MainAxisSize.min,
          spacing: HlSpace.s3,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            MarketButton(
              key: ValueKey(
                private ? 'onboarding-private-list' : 'onboarding-next',
              ),
              colors: c,
              label: items.isEmpty
                  ? t.marketStartEmpty
                  : t.needNext(items.length),
              // A resumed draft made with the household model can have a
              // longer name than a list accepts. Keep it editable.
              onPressed: private && listName.runes.length > 60 ? null : proceed,
            ),
            if (private)
              MarketButton(
                key: const ValueKey('onboarding-join-existing'),
                colors: c,
                role: MarketRole.secondary,
                label: t.joinWithCode,
                onPressed: () => onboarding.at(OnboardingStep.join),
              ),
          ],
        ),
      ),
    );
  }
}

/// „Was fehlt gerade?“: staple chips and a field for anything else. All of
/// it goes on the real list once the household exists.
class const _NeedStep() extends StatefulWidget {
  @override
  State<_NeedStep> createState() => _NeedStepState();
}

class _NeedStepState() extends State<_NeedStep> {
  final _field = TextEditingController();
  final _focus = FocusNode();
  Timer? _refocus;

  @override
  void dispose() {
    _refocus?.cancel();
    _field.dispose();
    _focus.dispose();
    super.dispose();
  }

  /// Adds what was typed and keeps the field ready for the next item. On
  /// web the add button's tap and Enter (the "done" action) both blur the
  /// field's input while Flutter keeps the field focused, so requestFocus
  /// alone does nothing, and since Flutter 3.50 the input then stopped
  /// reaching the app (job 201). A fresh focus gives it back after the
  /// engine's blur, as ListScreen does after a tap outside its field.
  void _add() {
    context.read<OnboardingCubit>().addItem(_field.text);
    _field.clear();
    if (!kIsWeb) {
      _focus.requestFocus();
      return;
    }
    _focus.unfocus();
    _refocus?.cancel();
    _refocus = Timer(const Duration(milliseconds: 50), () {
      if (mounted) {
        _focus.requestFocus();
      }
    });
  }

  /// Weiter: what is still in the field goes on the list too, + or not.
  /// Signed in already (a household created from „Willkommen“): no account
  /// step.
  void _next() {
    final signedIn = context.read<SessionCubit>().state is! SignedOut;
    context.read<OnboardingCubit>()
      ..addItem(_field.text)
      ..at(signedIn ? OnboardingStep.setup : OnboardingStep.account);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final t = SnacklistColors.of(theme.brightness);
    if (activeMarketColors(context) != null) {
      return const _FirstGroceries(private: false);
    }
    final items = _draft(context).items;
    final onboarding = context.read<OnboardingCubit>();
    final staples = [
      for (final s in l10n.needStaples.split(','))
        if (s.trim().isNotEmpty) s.trim(),
    ];
    return OnboardingStepPage(
      step: OnboardingStep.need,
      title: l10n.needTitle,
      footer: _NextAndSkip(
        nextLabel: l10n.needNext(items.length),
        onNext: _next,
      ),
      children: [
        Text(l10n.needBody),
        const SizedBox(height: HlSpace.s4),
        Wrap(
          key: const ValueKey('onboarding-staples'),
          spacing: HlSpace.s2,
          runSpacing: HlSpace.s2,
          children: [
            for (final staple in staples)
              FocusRingChip(
                chip: FilterChip(
                  key: ValueKey('onboarding-staple-$staple'),
                  label: Text(staple),
                  labelStyle: theme.chipTheme.labelStyle?.copyWith(
                    color: onboarding.hasItem(staple) ? t.onHoney : t.text,
                  ),
                  selected: onboarding.hasItem(staple),
                  onSelected: (on) => on
                      ? onboarding.addItem(staple)
                      : onboarding.removeItem(staple),
                ),
              ),
          ],
        ),
        const SizedBox(height: HlSpace.s4),
        LabeledField(
          label: l10n.needFieldLabel,
          field: TextField(
            autofillHints: null,
            key: const ValueKey('onboarding-need-field'),
            controller: _field,
            focusNode: _focus,
            // An item's name takes 120 characters (`items.name`); no counter.
            inputFormatters: [LengthLimitingTextInputFormatter(120)],
            textCapitalization: TextCapitalization.sentences,
            textInputAction: TextInputAction.done,
            decoration: InputDecoration(
              hintText: l10n.needFieldHint,
              suffixIcon: IconButton(
                key: const ValueKey('onboarding-need-add'),
                tooltip: l10n.needAdd,
                icon: const Icon(Icons.add),
                onPressed: _add,
              ),
            ),
            onSubmitted: (_) => _add(),
          ),
        ),
        if (items.isNotEmpty) ...[
          const SizedBox(height: HlSpace.s4),
          Text(
            l10n.needListTitle(items.length),
            style: theme.textTheme.titleSmall,
          ),
          const SizedBox(height: HlSpace.s2),
          Wrap(
            key: const ValueKey('onboarding-need-items'),
            spacing: HlSpace.s2,
            runSpacing: HlSpace.s2,
            children: [
              for (final item in items)
                // A plain chip, not an input: no "disabled" for screen readers.
                Chip(
                  key: ValueKey('onboarding-need-item-${item.text}'),
                  label: Text(item.text),
                  deleteButtonTooltipMessage: l10n.needRemove(item.text),
                  onDeleted: () => onboarding.removeItem(item.text),
                ),
            ],
          ),
        ],
      ],
    );
  }
}

/// The account, as late as it can be: the household must exist with a real
/// user before anyone can be invited. The sign-in screen's providers and
/// the email link, and for email and password only sign-up; once signed in
/// the router sets the household up.
class const _AccountStep() extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final inlineLegal =
        activeMarketColors(context) != null && marketScrollsLegal(context);
    return OnboardingStepLayout(
      body: Center(
        child: SignInPanel(
          footer: inlineLegal
              ? const SafeArea(top: false, child: LegalFooter())
              : null,
          key: const ValueKey('onboarding-account'),
          intent: SignInIntent.create,
          // Back at the root, where the router finds the draft (a web
          // sign-in reloads the page, the apps return through their
          // callback), with the link or MCP authorization the guided start
          // carries (job 486): a reload forgets the router's memory.
          returnPath: Uri(
            path: '/',
            queryParameters: switch (GoRouterState.of(context)
                .uri
                .queryParameters['next']) {
              final next? => {'next': next},
              null => null,
            },
          ).toString(),
          header: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              OnboardingHeading(l10n.accountStepTitle),
              const SizedBox(height: HlSpace.s3),
              Text(
                activeMarketColors(context) != null && privateStart(context)
                    ? l10n.marketAccountSave
                    : l10n.accountStepBody,
              ),
            ],
          ),
        ),
      ),
      footer: inlineLegal ? null : const LegalFooter(),
    );
  }
}

/// Signed in: the draft becomes the household (created, kind set, items
/// added). A failure shows with a retry; the router moves on once the draft
/// is set up.
class const _SetupStep() extends StatefulWidget {
  @override
  State<_SetupStep> createState() => _SetupStepState();
}

class _SetupStepState() extends State<_SetupStep> {
  HouseholdProblem? _problem;
  var _running = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => unawaited(_run()));
  }

  Future<void> _run() async {
    if (_running || !mounted) {
      return;
    }
    final onboarding = context.read<OnboardingCubit>();
    final draft = onboarding.state;
    if (draft == null) {
      return;
    }
    setState(() {
      _running = true;
      _problem = null;
    });
    try {
      await onboarding.setUp(
        context.read<SessionCubit>(),
        context.read<OnboardingBackend>(),
        firstTrip: firstTripEnabled(context.read<Flags?>()),
        defaultName: switch (context.read<SessionCubit>().state) {
          NeedsHousehold(independent: true) || InHousehold(independent: true) =>
            AppLocalizations.of(context).listMain,
          _ => suggestedHouseholdName(AppLocalizations.of(context), draft),
        },
      );
    } on HouseholdError catch (e) {
      if (mounted) {
        setState(() => _problem = e.problem);
      }
    } finally {
      if (mounted) {
        setState(() => _running = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final problem = _problem;
    final personal =
        MarketPreference.previewOf(context) != null &&
        (privateStart(context) || _draft(context).privateList);
    return OnboardingPage(
      title: l10n.appTitle,
      listKey: const ValueKey('onboarding-setup'),
      actions: const [OnboardingExitButton()],
      children: [
        OnboardingHeading(
          !personal
              ? l10n.setupBusy
              : problem == null
              ? l10n.marketSetUp
              : l10n.marketSetupPaused,
        ),
        const SizedBox(height: HlSpace.s5),
        if (problem == null)
          const Center(child: CircularProgressIndicator())
        else ...[
          ProblemText(
            householdProblemText(l10n, problem, independent: personal),
            key: const ValueKey('onboarding-setup-problem'),
          ),
          const SizedBox(height: HlSpace.s4),
          setupAction(
            key: const ValueKey('onboarding-setup-retry'),
            onPressed: _running ? null : () => unawaited(_run()),
            label: l10n.retry,
          ),
        ],
      ],
    );
  }
}
