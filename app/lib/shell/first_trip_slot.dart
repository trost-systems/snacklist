import 'dart:async';

import 'package:family_groceries/analytics/events.dart';
import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_setup.dart';
import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/guides/model.dart';
import 'package:family_groceries/household/switcher_sheet.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/onboarding/first_trip.dart';
import 'package:family_groceries/onboarding/first_trip_view.dart';
import 'package:family_groceries/onboarding/onboarding_cubit.dart';
import 'package:family_groceries/purchases/entitlements.dart';
import 'package:family_groceries/purchases/premium_dialogs.dart';
import 'package:family_groceries/purchases/premium_server.dart';
import 'package:family_groceries/purchases/purchase_cubit.dart';
import 'package:family_groceries/session/onboarding_paywall_seen.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/session/social_sign_in.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

/// The optional invitation sits under actual groceries. Shopping, Quick Add
/// and the list menu work as usual without touching it.
class const FirstTripSlot({required final FirstTrip trip, super.key})
    extends StatefulWidget {
  static Widget? maybeOf(BuildContext context) {
    final trip = context.select<OnboardingCubit?, FirstTrip?>(
      (c) => c?.firstTrip,
    );
    if (trip == null || !context.select<Flags?, bool>(firstTripEnabled)) {
      return null;
    }
    return FirstTripSlot(key: ObjectKey(trip), trip: trip);
  }

  @override
  State<FirstTripSlot> createState() => _FirstTripSlotState();
}

bool _current(BuildContext context, FirstTrip trip, ListCubit list) =>
    !list.isClosed &&
    list.userId == trip.userId &&
    list.state.shownList?.id == trip.listId &&
    firstTripEnabled(context.read<Flags?>()) &&
    context.read<OnboardingCubit>().firstTrip == trip &&
    trip.matches(context.read<SessionCubit>().state) &&
    !trip.dismissed;

Iterable<Item> _open(ListState state) =>
    state.items.values.where((i) => i.status == ItemStatus.active);

Set<Ingredient> _listed(ListState state) =>
    _open(state)
        .map((i) => Ingredient.match(i.name))
        .whereType<Ingredient>()
        .toSet();

bool _started(FirstTrip trip, ListState state) =>
    state.resynced &&
    _open(state).any((item) => trip.itemIds.contains(item.id));

class _FirstTripSlotState() extends State<FirstTripSlot> {
  void _dismiss({DinnerReceipt? showPlans}) {
    setState(() {
      context.read<OnboardingCubit>().endFirstTrip(
        widget.trip,
        showPlans: showPlans,
      );
    });
  }

  Future<void> _openExample({
    required bool dinner,
    required bool toothpaste,
  }) async {
    final list = context.read<ListCubit>();
    final trip = widget.trip;
    if (!_current(context, trip, list)) {
      return;
    }
    final palette = marketPalette(context);
    final outcome = await showGeneralDialog<_Exit>(
      context: context,
      transitionDuration: MediaQuery.reduceMotionOf(context)
          ? Duration.zero
          : hlMotion(context, HlDuration.short),
      pageBuilder: (_, _, _) => _Example(
        list: list,
        trip: trip,
        palette: palette,
        dinner: dinner,
        toothpaste: toothpaste,
      ),
    );
    if (!mounted || !_current(context, trip, list)) {
      return;
    }
    if (outcome != null) {
      _dismiss(showPlans: outcome.receipt);
      if (outcome.guide case final guide?) {
        await context.push<void>(guide.path);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final list = context.watch<ListCubit>();
    final trip = widget.trip;
    if (!_current(context, trip, list) || !_started(trip, list.state)) {
      return const SizedBox.shrink();
    }
    final dinner = _listed(list.state).isNotEmpty;
    final toothpaste = _open(list.state).any(
      (i) => const {
        'toothpaste',
        'zahnpasta',
        'zahncreme',
      }.contains(i.name.trim().toLowerCase()),
    );
    return FirstTripPrompt(
      dinner: dinner,
      onTry: () =>
          unawaited(_openExample(dinner: dinner, toothpaste: toothpaste)),
      onDismiss: _dismiss,
      onInvite: () {
        if (_current(context, trip, list)) {
          unawaited(
            showSwitcherSheet(context, initial: InvitePage(trip.householdId)),
          );
          _dismiss();
        }
      },
    );
  }
}

/// Back from the first screen leaves the invitation in place. All explicit
/// exits finish it and may continue into a guide or the existing store offer.
class const _Exit({final GuideRef? guide, final DinnerReceipt? receipt});

enum _Stage() {
  voice,
  menu,
  pantry,
  preview,
  result,
}

/// Hold on to the original cubit. A root dialog can outlive a tab or
/// account. Check the destination on every change and again at the tap.
class const _Example({
  required final ListCubit list,
  required final FirstTrip trip,
  required final MarketPalette palette,
  required final bool dinner,
  required final bool toothpaste,
}) extends StatefulWidget {
  @override
  State<_Example> createState() => _ExampleState();
}

class _ExampleState() extends State<_Example> {
  late var _stage = widget.dinner ? _Stage.menu : _Stage.voice;
  var _speaker = true;
  var _meal = Dinner.toast;
  final _home = <Ingredient>{};
  var _proposal = <Ingredient>[];
  final _added = <Ingredient, String>{};
  var _changed = false;
  // Initialized once and only after all the new rows are acknowledged.
  late final Future<bool> _available = _checkOffer();

  bool get _valid => _current(context, widget.trip, widget.list);
  bool get _top => ModalRoute.of(context)?.isCurrent ?? false;

  void _exit([_Exit? outcome]) {
    if (_top) {
      Navigator.of(context)
          .pop(outcome ?? (_stage == _Stage.result ? const _Exit() : null));
    }
  }

  void _back() {
    switch (_stage) {
      case _Stage.voice || _Stage.menu || _Stage.result:
        _exit();
      case _Stage.pantry:
        setState(() => _stage = _Stage.menu);
      case _Stage.preview:
        setState(() => _stage = _Stage.pantry);
    }
  }

  void _reviewAgain() {
    setState(() {
      _changed = true;
      _stage = _Stage.pantry;
    });
  }

  void _add() {
    if (!_top || !_valid || _stage != _Stage.preview || _proposal.isEmpty) {
      return;
    }
    final list = widget.list;
    final t = AppLocalizations.of(context);
    final missing = _meal.missing(_listed(list.state), _home);
    if (!listEquals(missing, _proposal) || !_started(widget.trip, list.state)) {
      _reviewAgain();
      return;
    }
    // No await between checking the exact proposal and enqueuing it.
    // These are normal, idempotent optimistic adds with the usual retry.
    for (final ingredient in _proposal) {
      final result = list.addParsed(
        ParsedEntry(name: ingredient.label(t)),
        autoCategory: true,
        source: AddSource.suggestion,
      );
      if (result case Added(:final item)) {
        _added[ingredient] = item.id;
      }
    }
    if (_added.isEmpty) {
      _reviewAgain();
      return;
    }
    setState(() => _stage = _Stage.result);
  }

  /// Keep the free result usable while the server switch is checked. Only
  /// opening the existing paywall may load prices or count as a view.
  Future<bool> _checkOffer() async {
    final already = await OnboardingPaywallSeen(
      context.read<SocialSignIn>().auth,
      context.read<OnboardingPaywallCache>(),
    ).seen(widget.trip.userId);
    if (already || !mounted || !_valid) {
      return false;
    }
    return await context.read<PremiumServer>().offerSwitch() == OfferSwitch.on;
  }

  Widget _body(BuildContext context, ListState state) {
    final t = AppLocalizations.of(context);
    final listed = _listed(state);
    final needed = _meal.missing(listed, _home);
    final here = _meal.listed(listed);
    final pantry = _home.difference(listed);
    switch (_stage) {
      case _Stage.voice:
        return VoiceExample(
          item: widget.toothpaste ? t.marketStarterPaste : t.marketStarterMilk,
          speaker: _speaker,
          onDevice: (speaker) => setState(() => _speaker = speaker),
          onGuide: () {
            final de = Localizations.localeOf(context).languageCode == 'de';
            _exit(
              _Exit(
                guide: GuideRef(
                  de ? GuideLocale.de : GuideLocale.en,
                  _speaker
                      ? 'alexa'
                      : (de ? 'siri-kurzbefehl' : 'siri-shortcut'),
                ),
              ),
            );
          },
          onLeave: () => _exit(const _Exit()),
        );
      case _Stage.menu:
        return DinnerMenu(
          listed: listed,
          onPick: (meal) => setState(() {
            if (_meal != meal) {
              _home.clear();
            }
            _meal = meal;
            _changed = false;
            _stage = _Stage.pantry;
          }),
          onLeave: _exit,
        );
      case _Stage.pantry:
        return CheckKitchen(
          meal: _meal,
          listed: listed,
          home: pantry,
          needed: needed,
          changed: _changed,
          onToggle: (item) => setState(() {
            if (!_home.remove(item)) {
              _home.add(item);
            }
          }),
          onNext: needed.isEmpty
              ? () => _exit(const _Exit())
              : () => setState(() {
                  _proposal = needed;
                  _stage = _Stage.preview;
                }),
          onBack: _back,
        );
      case _Stage.preview:
        return DinnerPreview(
          meal: _meal,
          home: pantry,
          listed: here,
          proposal: _proposal,
          changed: !listEquals(needed, _proposal),
          onAdd: _add,
          onLeave: () => _exit(const _Exit()),
        );
      case _Stage.result:
        final active = state.items;
        final changed = _added.entries.any((e) {
          final row = active[e.value];
          return row == null ||
              row.status != ItemStatus.active ||
              Ingredient.match(row.name) != e.key;
        });
        final pending = state.pending.any(
          (op) => _added.containsValue(op.itemId),
        );
        final eligible =
            !kIsWeb &&
            !changed &&
            !pending &&
            context.watch<Entitlements>().ownPremium is NoPremium &&
            context.watch<PurchaseCubit>().state.noSale == null;
        final receipt = (meal: _meal, added: _added.keys.toList());
        return FutureBuilder<bool>(
          future: eligible ? _available : null,
          builder: (_, offer) => DinnerResult(
            checking:
                eligible && offer.connectionState == ConnectionState.waiting,
            receipt: receipt,
            listed: here.where((i) => !_added.containsKey(i)).toList(),
            changed: changed,
            pending: pending,
            onPlans: eligible && offer.data == true
                ? () => _exit(_Exit(receipt: receipt))
                : null,
            onHelp: (target) => unawaited(
              showPremiumHelp(
                target,
                api: context.read<Flags>().isOn(publicApiFlag),
              ),
            ),
            onLeave: _exit,
          ),
        );
    }
  }

  @override
  Widget build(BuildContext context) {
    context
      ..watch<SessionCubit>()
      ..select<Flags?, bool>(firstTripEnabled);
    return BlocBuilder<ListCubit, ListState>(
      bloc: widget.list,
      builder: (context, state) {
        if (!_valid ||
            (_stage != _Stage.result && !_started(widget.trip, state))) {
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (mounted) {
              _exit();
            }
          });
          return const SizedBox.shrink();
        }
        final t = AppLocalizations.of(context);
        return PopScope<_Exit>(
          canPop: false,
          onPopInvokedWithResult: (didPop, _) {
            if (!didPop) {
              _back();
            }
          },
          child: MarketSetupPage(
            palette: widget.palette,
            title: switch (_stage) {
              _Stage.voice => t.firstVoice,
              _Stage.result => t.firstSaved,
              _ => t.firstExample,
            },
            onBack: _stage == _Stage.result ? null : _back,
            body: HlFadeSwitch(
              waitForEntry: true,
              child: KeyedSubtree(
                key: ValueKey(_stage),
                child: _body(context, state),
              ),
            ),
          ),
        );
      },
    );
  }
}
