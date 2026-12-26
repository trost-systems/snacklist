import 'dart:async';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/design/field_border.dart';
import 'package:family_groceries/design/market_setup.dart';
import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/household/invite_repository.dart';
import 'package:family_groceries/household/onboarding_page.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/new_stores_picker.dart';
import 'package:family_groceries/session/household_name.dart';
import 'package:family_groceries/session/new_store.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

/// Onboarding Step 2a: the household's name (prefilled, editable) and its
/// stores ([NewStoresPicker], the guided start's chips); "Überspringen"
/// creates it without stores. Once the server has
/// created it the router moves on to Step 3, inviting the partner. A
/// second tap while creating does nothing; a retry after a lost answer
/// finds the household and goes on (no second one).
///
/// From the switcher ([HouseholdOrigin.switcher], job 169b) it creates one
/// more household beside the user's others, shows it, and goes on to Step 3
/// for it.
class const CreateHouseholdScreen({
  super.key,
  final HouseholdOrigin from = HouseholdOrigin.onboarding,
}) extends StatefulWidget {
  @override
  State<CreateHouseholdScreen> createState() => _CreateHouseholdScreenState();
}

class _CreateHouseholdScreenState() extends State<CreateHouseholdScreen> {
  bool get _independent => switch (context.read<SessionCubit>().state) {
    NeedsHousehold(:final independent) ||
    InHousehold(:final independent) => independent,
    _ => false,
  };

  /// Onboarding prefills the usual first name; a further household starts
  /// empty, since "Unser Haushalt" is most likely taken by the first.
  late final _name = TextEditingController(
    text: widget.from == HouseholdOrigin.switcher
        ? ''
        : _independent
        ? AppLocalizations.of(context).listMain
        : AppLocalizations.of(context).householdNameDefault,
  );

  /// The stores to create, in the order picked.
  var _stores = <NewStore>[];
  final _picker = GlobalKey<NewStoresPickerState>();
  final _nameFocus = FocusNode();
  final _scroll = ScrollController();
  var _busy = false;
  var _invalidName = false;
  HouseholdProblem? _problem;

  @override
  void dispose() {
    _name.dispose();
    _nameFocus.dispose();
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _create({bool skip = false}) async {
    if (_busy) {
      return;
    }
    final name = _name.text.trim();
    if (!validHouseholdName(name) || (_independent && name.runes.length > 60)) {
      setState(() => _invalidName = true);
      // The error shows only under the field (Peter E1). From the button
      // below the store choices the field is scrolled away and, in the lazy
      // list, not even built: focus alone would not bring it back.
      await hlScrollTo(context, _scroll.position, 0);
      // On web, focus asked for in the tap's frame ended on the page, not
      // the field (typing went nowhere); after that frame's timers it lands.
      await WidgetsBinding.instance.endOfFrame;
      await Future<void>.delayed(Duration.zero);
      if (mounted) {
        _nameFocus.requestFocus();
      }
      return;
    }
    final session = context.read<SessionCubit>();
    var stores = const <NewStore>[];
    if (!skip) {
      _picker.currentState?.addTyped();
      final choices = await NewStoresPicker.reviewApps(context, _stores);
      if (!mounted ||
          choices == null ||
          session.isClosed ||
          context.read<SessionCubit>() != session ||
          _busy) {
        return;
      }
      stores = choices;
    }
    final independent = _independent;
    setState(() {
      _busy = true;
      _invalidName = false;
      _problem = null;
    });
    try {
      await session.createHousehold(name, stores: stores, from: widget.from);
      // Onboarding's router moves on by itself once there is a household.
      if (mounted && independent) {
        leaveStep(context);
      } else if (mounted && widget.from == HouseholdOrigin.switcher) {
        context.go(invitePartnerPath);
      }
    } on HouseholdError catch (e) {
      if (mounted) {
        setState(() => _problem = e.problem);
      }
    } finally {
      if (mounted) {
        setState(() => _busy = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final problem = _problem;
    final independent = _independent;
    final nameError = _invalidName
        ? (independent ? l10n.flatNameError : l10n.householdNameInvalid)
        : null;
    final linked = context.select<Flags?, bool>(
      (f) => f?.isOn(openStoreAppFlag) ?? false,
    );
    return OnboardingPage(
      title: independent
          ? l10n.listNew
          : widget.from == HouseholdOrigin.switcher
          ? l10n.newHousehold
          : l10n.createHousehold,
      listKey: const ValueKey('create-household-screen'),
      controller: _scroll,
      onBack: _busy ? null : () => leaveStep(context),
      children: [
        if (independent) ...[
          Text(l10n.flatCreateHint),
          const SizedBox(height: 12),
        ],
        LabeledField(
          label: independent ? l10n.listNameLabel : l10n.householdName,
          field: Semantics(
            hint: nameError ?? '',
            child: TextField(
              autofillHints: null,
              key: const ValueKey('household-name'),
              controller: _name,
              focusNode: _nameFocus,
              autofocus: widget.from == HouseholdOrigin.switcher,
              enabled: !_busy,
              maxLength: independent ? 60 : maxHouseholdName,
              inputFormatters: const [HouseholdNameLimit()],
              textCapitalization: TextCapitalization.sentences,
              decoration: InputDecoration(
                error: nameError == null ? null : FieldError(nameError),
                hintText: independent
                    ? l10n.flatHint
                    : widget.from == HouseholdOrigin.switcher
                    ? l10n.householdNameHintFurther
                    : null,
              ),
              onChanged: (_) {
                if (_invalidName) {
                  setState(() => _invalidName = false);
                }
              },
              onSubmitted: (_) => unawaited(_create()),
            ),
          ),
        ),
        const SizedBox(height: 16),
        Text(l10n.storesChoice, style: theme.textTheme.titleSmall),
        const SizedBox(height: 4),
        if (!linked) ...[
          Text(l10n.onboardingStoresHint, style: theme.textTheme.bodyMedium),
          const SizedBox(height: 12),
        ] else
          const SizedBox(height: 8),
        NewStoresPicker(
          key: _picker,
          stores: _stores,
          onChanged: (stores) => setState(() => _stores = stores),
          linked: linked,
          enabled: !_busy,
        ),
        if (problem != null)
          ProblemText(
            householdProblemText(l10n, problem, independent: independent),
            key: const ValueKey('create-problem'),
          ),
        const SizedBox(height: 24),
        setupAction(
          key: const ValueKey('create-household'),
          onPressed: _busy ? null : () => unawaited(_create()),
          busyLabel: _busy ? l10n.loading : null,
          label: independent ? l10n.create : l10n.createHousehold,
        ),
        const SizedBox(height: 8),
        TextButton(
          key: const ValueKey('skip-stores'),
          onPressed: _busy ? null : () => unawaited(_create(skip: true)),
          child: Text(l10n.skipStores),
        ),
        if (!linked)
          Text(
            l10n.skipStoresHint,
            textAlign: TextAlign.center,
            style: theme.textTheme.bodySmall?.copyWith(
              color: theme.colorScheme.onSurfaceVariant,
            ),
          ),
      ],
    );
  }
}
