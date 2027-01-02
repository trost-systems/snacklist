import 'dart:async';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/design/field_border.dart';
import 'package:family_groceries/design/market_setup.dart';
import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/household/invite_repository.dart';
import 'package:family_groceries/household/onboarding_page.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/new_stores_picker.dart';
import 'package:family_groceries/session/list_title.dart';
import 'package:family_groceries/session/new_store.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

class const CreateListScreen({
  super.key,
  final HouseholdOrigin from = HouseholdOrigin.onboarding,
}) extends StatefulWidget {
  @override
  State<CreateListScreen> createState() => _CreateListScreenState();
}

class _CreateListScreenState() extends State<CreateListScreen> {
  late final _name = TextEditingController(
    text: widget.from == HouseholdOrigin.switcher
        ? ''
        : AppLocalizations.of(context).listMain,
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
    if (!validListTitle(name)) {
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
    setState(() {
      _busy = true;
      _invalidName = false;
      _problem = null;
    });
    try {
      await session.createShoppingList(name, stores: stores, from: widget.from);
      if (mounted) {
        leaveStep(context);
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
    final nameError = _invalidName ? (l10n.flatNameError) : null;
    final linked = context.select<Flags?, bool>(
      (f) => f?.isOn(openStoreAppFlag) ?? false,
    );
    return OnboardingPage(
      title: l10n.listNew,
      listKey: const ValueKey('create-household-screen'),
      controller: _scroll,
      onBack: _busy ? null : () => leaveStep(context),
      children: [
        ...[Text(l10n.flatCreateHint), const SizedBox(height: 12)],
        LabeledField(
          label: l10n.listNameLabel,
          field: Semantics(
            hint: nameError ?? '',
            child: TextField(
              autofillHints: null,
              key: const ValueKey('household-name'),
              controller: _name,
              focusNode: _nameFocus,
              autofocus: widget.from == HouseholdOrigin.switcher,
              enabled: !_busy,
              maxLength: 60,
              inputFormatters: const [ListTitleLimit()],
              textCapitalization: TextCapitalization.sentences,
              decoration: InputDecoration(
                error: nameError == null ? null : FieldError(nameError),
                hintText: l10n.flatHint,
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
            householdProblemText(
              l10n,
              problem,
              paidSharing:
                  context.watch<Flags?>()?.sharingRequiresPremium ?? false,
            ),
            key: const ValueKey('create-problem'),
          ),
        const SizedBox(height: 24),
        setupAction(
          key: const ValueKey('create-household'),
          onPressed: _busy ? null : () => unawaited(_create()),
          busyLabel: _busy ? l10n.loading : null,
          label: l10n.create,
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
