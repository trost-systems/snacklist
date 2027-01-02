import 'dart:async';

import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/analytics/onboarding_answers.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_form.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/household/invite_share.dart';
import 'package:family_groceries/household/invite_sheet.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/first_list.dart';
import 'package:family_groceries/onboarding/draft.dart';
import 'package:family_groceries/onboarding/onboarding_cubit.dart';
import 'package:family_groceries/purchases/premium_demo.dart';
import 'package:family_groceries/purchases/premium_page_cubit.dart';
import 'package:family_groceries/purchases/premium_screen.dart';
import 'package:family_groceries/purchases/purchase_cubit.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/settings/shopping_reminders.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

bool r2Enabled(BuildContext context) =>
    context.read<Analytics>().internalNow &&
    context.read<Flags>().isOn(obR2Flag);

String? _actor(Session session) => switch (session) {
  NeedsHousehold(:final userId) || InHousehold(:final userId) => userId,
  _ => null,
};

bool r2OwnerMatches(BuildContext context, String? id) =>
    _actor(context.watch<SessionCubit>().state) == id;

List<String> splitGroceries(String value) => {
  for (final line in value.split(RegExp(r'[,;\n]+')))
    if (line.replaceFirst(RegExp(r'^\s*[-•+*✓ ]+'), '').trim() case final name
        when name.isNotEmpty)
      name,
}.toList();

class const R2Screen({super.key}) extends StatefulWidget {
  @override
  State<R2Screen> createState() => _R2ScreenState();
}

class _R2ScreenState() extends State<R2Screen> {
  final _input = TextEditingController();
  late final _flow = context.read<OnboardingCubit>();
  late final _session = context.read<SessionCubit>();
  AccountPurpose? _prompt;
  String? _notice;
  DraftItem? _invalid;
  PendingReminder? _directChoice;
  var _busy = false;
  var _retry = false;
  var _pasted = false;
  var _previousLength = 0;
  var _preview = false;
  var _confirmDiscard = false;
  AppLocalizations get _t => AppLocalizations.of(context);

  @override
  void dispose() {
    _input.dispose();
    super.dispose();
  }

  void _go(R2Step step) {
    setState(() {
      _notice = null;
      _preview = false;
      _prompt = null;
    });
    _flow.update((d) => d.copyWith(r2: step));
  }

  void _account(AccountPurpose purpose) {
    if (_actor(_session.state) == null) {
      setState(() => _prompt = purpose);
      return;
    }
    _flow.update((d) => d.copyWith(purpose: () => purpose));
    _go(_flow.state!.r2 == R2Step.entry ? R2Step.partner : R2Step.labor);
  }

  void _enter({bool join = false}) {
    final items = splitGroceries(_input.text);
    _flow.method = items.isEmpty
        ? null
        : _pasted
        ? EntryMethod.pasted
        : EntryMethod.typed;
    items.forEach(_flow.addItem);
    _pasted = false;
    _previousLength = 0;
    _input.clear();
    if (join) {
      _account(AccountPurpose.join);
    } else {
      _go(R2Step.partner);
    }
  }

  Future<void> _consent(bool accept) async {
    if (_busy) {
      return;
    }
    setState(() => _busy = true);
    try {
      await _flow.answers.decide(
        accept: accept && r2Enabled(context),
        guest: _session.state is SignedOut,
        shopper: _flow.shopper,
        method: _flow.method,
      );
    } on Object {
      // A failed consent write cannot gate the list.
    } finally {
      _flow.forgetAnswers();
      if (mounted) {
        _busy = false;
        _go(R2Step.reminder);
      }
    }
  }

  bool get _remindersEnabled =>
      context.read<Flags>().isOn(shoppingRemindersFlag);

  // Guests only persist a draft. Delivery requires a configured push build.
  bool get _canChooseReminder =>
      _remindersEnabled &&
      (_session.state is SignedOut ||
          context.read<ShoppingReminders?>() != null);

  Future<void> _pick() async {
    final guest = _session.state is SignedOut;
    final slot = await pickShoppingReminder(
      context,
      guest ? _t.r2Save : _t.r2Remind,
    );
    if (!mounted || slot == null || guest != (_session.state is SignedOut)) {
      return;
    }
    final choice = (
      weekday: slot.weekday,
      offset: slot.offset.days,
      minute: slot.minute,
    );
    if (!guest) {
      _directChoice = choice;
      _go(R2Step.list);
      return;
    }
    _flow.update((d) => d.copyWith(reminder: () => choice, r2: R2Step.list));
    try {
      await _flow.saved;
      if (mounted) {
        setState(() => _notice = _t.r2Pending);
      }
    } on Object {
      if (mounted) {
        setState(() => _notice = _t.catalogSaveFailed);
      }
    }
  }

  Future<void> _complete() async {
    if (_busy || !mounted) {
      return;
    }
    final d = _flow.state;
    if (d == null) {
      return;
    }
    final owner = d.userId;
    bool live() =>
        mounted &&
        _flow.state?.requestId == d.requestId &&
        _flow.state?.userId == owner &&
        _actor(_session.state) == owner;
    if (!live()) {
      return;
    }
    final retrying = _retry;
    setState(() {
      _busy = true;
      _retry = false;
      _invalid = null;
    });
    try {
      if (retrying) {
        await _flow.persistAgain();
        if (!live()) {
          return;
        }
      }
      if (d.r2 == R2Step.labor) {
        await _flow.saved;
        if (!live()) {
          return;
        }
        if (owner == null) {
          await Future<void>.delayed(const Duration(milliseconds: 700));
        }
      }
      if (!mounted) {
        return;
      }
      if (owner != null && !d.imported) {
        await _flow.setUp(
          _session,
          context.read<OnboardingBackend>(),
          defaultName: _t.listMain,
        );
        if (!live() || _flow.state?.imported != true) {
          return;
        }
        if (mounted && _flow.linking && r2Enabled(context)) {
          _flow.answers.link(owner).ignore();
        }
      }
      if (!live()) {
        return;
      }
      if (d.r2 == R2Step.labor) {
        _go(R2Step.paywall);
        return;
      }
      if (d.r2 == R2Step.paywall) {
        // Account creation for a purchase returns to live store plans.
        return;
      }
      if (d.r2 == R2Step.reminder) {
        _go(R2Step.list);
        return;
      }
      if (!mounted) {
        return;
      }
      if (_directChoice ?? d.reminder case final choice?) {
        final service = context.read<ShoppingReminders?>();
        final result = service == null || !_remindersEnabled
            ? ReminderSaved.failed
            : (await service.save(
                ReminderSlot(
                  weekday: choice.weekday,
                  offset: ReminderOffset.of(choice.offset),
                  minute: choice.minute,
                ),
                Localizations.localeOf(context).languageCode,
                stillCurrent: live,
              )).$1;
        if (!live()) {
          return;
        }
        if (result != ReminderSaved.saved &&
            result != ReminderSaved.duplicate) {
          setState(() {
            _notice = result == ReminderSaved.pushBlocked
                ? _t.shoppingDayBlocked
                : _t.catalogSaveFailed;
            _retry = true;
          });
          return;
        }
        _flow.update((d) => d.copyWith(reminder: () => null));
      }
      if ((d.purpose, _session.state) case (
        AccountPurpose.share,
        InHousehold(:final households),
      )) {
        final destination = households
            .where((h) => h.id == _flow.state?.householdId)
            .firstOrNull;
        if (destination != null && mounted) {
          await showInviteSheet(
            context,
            destination,
            from: InviteContext.onboarding,
          );
        }
      }
      if (!live()) {
        return;
      }
      _flow.discard();
      if (mounted) {
        context.go(d.purpose == AccountPurpose.join ? joinCodePath : listPath);
      }
    } on Object catch (error) {
      if (live() && mounted) {
        setState(() {
          if (error is InvalidGuestItem) {
            _invalid = error.item;
          }
          _retry = true;
          _notice = _t.catalogSaveFailed;
        });
      }
    } finally {
      if (mounted) {
        setState(() => _busy = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) => MarketSurface(
    palette: MarketPreference.of(context),
    child: Builder(
      builder: (context) => Theme(
        data: Theme.of(
          context,
        ).copyWith(inputDecorationTheme: marketInputs(marketColors(context))),
        child: Builder(builder: _body),
      ),
    ),
  );

  Widget _body(BuildContext context) {
    final d = context.watch<OnboardingCubit>().state;
    final actor = _actor(context.watch<SessionCubit>().state);
    if (d == null || d.userId != null && actor != d.userId) {
      return const SizedBox.shrink();
    }
    final step = d.r2!;
    final t = AppLocalizations.of(context);
    final c = marketColors(context);
    Widget button(String label, VoidCallback action, {bool primary = false}) =>
        MarketButton(
          colors: c,
          label: label,
          onPressed: _busy ? null : action,
          role: primary ? MarketRole.primary : MarketRole.secondary,
        );
    Widget title(String value) => Semantics(
      header: true,
      child: Text(value, style: MarketType.cover.copyWith(color: c.text)),
    );
    Widget note(String value) =>
        Text(value, style: MarketType.body.copyWith(color: c.detail));
    Widget sharing({required bool afterSetup}) => Column(
      children: [
        MarketMenuRow(
          icon: Icons.text_snippet_outlined,
          label: t.r2Text,
          onTap: () =>
              afterSetup ? setState(() => _preview = true) : _go(R2Step.text),
        ),
        const Divider(height: 1),
        MarketMenuRow(
          icon: Icons.group_add_outlined,
          label: t.joinWithCode,
          onTap: () => _account(AccountPurpose.join),
        ),
        const Divider(height: 1),
        if (afterSetup)
          MarketMenuRow(
            icon: Icons.devices,
            label: t.r2Device,
            onTap: () => _account(AccountPurpose.device),
          )
        else
          MarketMenuRow(
            icon: Icons.schedule,
            label: t.r2Later,
            onTap: () => _go(R2Step.labor),
          ),
      ],
    );
    Widget page(List<Widget> children, {Widget? footer}) => Scaffold(
      bottomNavigationBar: step == R2Step.consent && !_scrollChoices(context)
          ? SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(20, 8, 20, 8),
                child: _choices(context),
              ),
            )
          : null,
      body: SafeArea(
        child: Align(
          alignment: Alignment.topCenter,
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 520),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Expanded(
                  child: SingleChildScrollView(
                    key: ValueKey((step, _prompt, _preview)),
                    padding: const EdgeInsets.all(20),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      spacing: 16,
                      children: [
                        Align(
                          alignment: Alignment.centerLeft,
                          child: MarketCharacter(MarketPreference.of(context)),
                        ),
                        if (_notice case final notice?)
                          Semantics(liveRegion: true, child: note(notice)),
                        ...children,
                      ],
                    ),
                  ),
                ),
                if (footer != null)
                  Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 20,
                      vertical: 8,
                    ),
                    child: footer,
                  ),
              ],
            ),
          ),
        ),
      ),
    );
    if (_prompt case final purpose?) {
      void authenticate({required bool create}) {
        _flow.requestAccount(purpose);
        openR2Account(context, create: create);
      }

      return page([
        title(switch (purpose) {
          AccountPurpose.share => t.r2Share,
          AccountPurpose.join => t.joinWithCode,
          AccountPurpose.device => t.r2Device,
          AccountPurpose.buy => t.r2Buy,
        }),
        note(purpose == AccountPurpose.share ? t.r2Sync : t.r2Account),
        button(t.signUp, () => authenticate(create: true), primary: true),
        button(t.signIn, () => authenticate(create: false)),
        button(t.cancel, () => setState(() => _prompt = null)),
      ]);
    }
    if (actor != null && d.userId == null) {
      return page([
        title(t.r2Import),
        button(t.onboardingNext, () => _flow.bindGuest(actor)),
        button(t.signOut, () => unawaited(_session.signOut())),
      ]);
    }
    if (_retry) {
      return page([
        if (_invalid case final item?) ...[
          note(item.text),
          button(t.delete, () {
            _flow.removeItem(item.text);
            unawaited(_complete());
          }),
        ],
        button(t.retry, () => unawaited(_complete())),
        if (d.imported && (d.reminder != null || _directChoice != null))
          button(t.skipStores, () {
            _directChoice = null;
            _flow.update((d) => d.copyWith(reminder: () => null));
            setState(() => _retry = false);
          }),
      ]);
    }
    if (step == R2Step.labor ||
        actor != null &&
            (step == R2Step.list || step == R2Step.paywall && !d.imported) ||
        step == R2Step.reminder && !_canChooseReminder) {
      if (!_busy) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted && _flow.state == d) {
            unawaited(_complete());
          }
        });
      }
      return page([
        title(t.r2Setup),
        const LinearProgressIndicator(),
        for (final item in d.items) note(item.text),
      ]);
    }
    if (step == R2Step.paywall) {
      void leave() => _go(R2Step.consent);
      return PopScope(
        canPop: false,
        onPopInvokedWithResult: (didPop, _) {
          if (!didPop) {
            leave();
          }
        },
        child: Scaffold(
          body: SafeArea(
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 600),
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      button(t.close, leave, primary: true),
                      Expanded(
                        child: actor == null
                            ? ListView(
                                padding: const EdgeInsets.symmetric(
                                  vertical: 20,
                                ),
                                children: [
                                  title(t.premiumTitle),
                                  const SizedBox(height: 16),
                                  note(t.premiumBenefitAi),
                                  const SizedBox(height: 16),
                                  note(t.r2Assistant),
                                  const SizedBox(height: 16),
                                  const MarketPremiumDemo(),
                                  const SizedBox(height: 24),
                                  button(
                                    t.r2Buy,
                                    () => _account(AccountPurpose.buy),
                                    primary: true,
                                  ),
                                  const SizedBox(height: 8),
                                  button(t.r2Free, leave),
                                ],
                              )
                            : BlocListener<PurchaseCubit, PurchaseState>(
                                listener: (context, state) {
                                  if (context
                                      .read<PurchaseCubit>()
                                      .confirmedBuy) {
                                    leave();
                                  }
                                },
                                child: const PremiumScreen(
                                  entry: PaywallEntry.onboarding,
                                ),
                              ),
                      ),
                      if (actor != null) ...[
                        note(t.r2Assistant),
                        button(t.r2Free, leave),
                      ],
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      );
    }
    final text = d.items.where((i) => !i.bought).map((i) => i.text).join('\n');
    if (step == R2Step.text || _preview) {
      final share = context.read<InviteSharer>();
      return page([
        title(t.r2Preview),
        SelectableText(text.isEmpty ? t.r2Empty : text),
        if (text.isNotEmpty)
          button(share.canShare ? t.share : t.copy, () {
            final box = context.findRenderObject()! as RenderBox;
            unawaited(
              share.canShare
                  ? share.share(
                      text,
                      origin: box.localToGlobal(Offset.zero) & box.size,
                    )
                  : share.copy(text),
            );
          }),
        button(
          t.onboardingNext,
          () => _go(_preview ? R2Step.list : R2Step.labor),
          primary: true,
        ),
        button(t.cancel, () => _go(_preview ? R2Step.list : R2Step.handoff)),
      ]);
    }
    final children = switch (step) {
      R2Step.entry => [
        title(t.r2Entry),
        note(t.r2Split),
        TextField(
          autofillHints: null,
          controller: _input,
          minLines: 3,
          maxLines: 6,
          decoration: InputDecoration(hintText: t.r2Hint),
          onChanged: (value) => setState(() {
            if (value.isEmpty) {
              _pasted = false;
            }
            if (value.length - _previousLength > 1) {
              _pasted = true;
            }
            _previousLength = value.length;
          }),
        ),
        for (final item in splitGroceries(_input.text)) note(item),
        button(t.joinWithCode, () => _enter(join: true)),
      ],
      R2Step.partner => [
        title(t.r2Who),
        for (final who in Shopper.values)
          button(
            switch (who) {
              Shopper.turns => t.r2Turns,
              Shopper.together => t.r2Together,
              Shopper.alone => t.r2Me,
            },
            () {
              _flow.shopper = who;
              _go(
                d.purpose == AccountPurpose.join
                    ? R2Step.labor
                    : R2Step.handoff,
              );
            },
          ),
      ],
      R2Step.handoff => [
        title(t.r2Handoff),
        note(text.isEmpty ? t.r2Empty : text),
        button(t.r2Live, () => _account(AccountPurpose.share), primary: true),
        sharing(afterSetup: false),
      ],
      R2Step.consent => [
        title(t.r2Title),
        note(t.r2Answers),
        note(t.r2Policy),
        note(t.r2Refusal),
        if (_scrollChoices(context)) _choices(context),
      ],
      R2Step.reminder => [
        title(t.r2Day),
        note(t.r2Want),
        if (actor == null) note(t.r2Guest),
        button(t.r2Pick, () => unawaited(_pick()), primary: true),
        button(t.skipStores, () => _go(R2Step.list)),
      ],
      R2Step.list => [
        title(d.name ?? t.listMain),
        Align(
          alignment: Alignment.centerLeft,
          child: TextButton.icon(
            icon: const Icon(Icons.edit_outlined),
            style: marketControl(c),
            label: Text(t.marketNameStores),
            onPressed: () => unawaited(_configure(d)),
          ),
        ),
        TextField(
          autofillHints: null,
          controller: _input,
          decoration: InputDecoration(
            hintText: t.tripItemName,
            suffixIcon: IconButton(
              tooltip: t.done,
              icon: const Icon(Icons.add),
              onPressed: _add,
            ),
          ),
          onSubmitted: (_) => _add(),
        ),
        if (d.items.isEmpty) note(t.r2Empty),
        for (final group in <String?>[
          if (d.stores.isEmpty) null,
          for (final store in d.stores) store.name,
        ]) ...[
          if (group != null)
            Text(group, style: MarketType.section.copyWith(color: c.text)),
          for (final item in d.items.where((item) => item.store == group))
            Row(
              children: [
                Checkbox(
                  semanticLabel: item.text,
                  value: item.bought,
                  onChanged: (value) =>
                      _flow.editGuestItem(item.change(checked: value)),
                ),
                Expanded(
                  child: Text(
                    item.text,
                    style: MarketType.row.copyWith(
                      color: item.bought ? c.detail : c.text,
                      decoration: item.bought
                          ? TextDecoration.lineThrough
                          : null,
                    ),
                  ),
                ),
                if (d.stores.length > 1)
                  PopupMenuButton<String>(
                    elevation: 0,
                    tooltip: t.storesTitle,
                    icon: const Icon(Icons.store_outlined),
                    onSelected: (name) =>
                        _flow.editGuestItem(item.change(move: () => name)),
                    itemBuilder: (_) => [
                      for (final store in d.stores)
                        PopupMenuItem(
                          value: store.name,
                          child: Text(store.name),
                        ),
                    ],
                  ),
                IconButton(
                  tooltip: t.delete,
                  icon: const Icon(Icons.delete_outline),
                  onPressed: () => _flow.removeItem(item.text),
                ),
              ],
            ),
        ],
        button(t.r2Live, () => _account(AccountPurpose.share), primary: true),
        sharing(afterSetup: true),
        ListenableBuilder(
          listenable: _flow.answers,
          builder: (context, _) => _flow.answers.granted
              ? button(t.r2Withdraw, _flow.answers.withdraw)
              : const SizedBox.shrink(),
        ),
        if (_confirmDiscard) ...[
          button(t.delete, () {
            _flow.answers.stopLinking();
            _flow.discard();
          }),
          button(t.cancel, () => setState(() => _confirmDiscard = false)),
        ] else
          button(t.r2Discard, () => setState(() => _confirmDiscard = true)),
      ],
      _ => const <Widget>[],
    };
    return page(
      children,
      footer: step == R2Step.entry
          ? button(t.onboardingNext, _enter, primary: true)
          : null,
    );
  }

  bool _scrollChoices(BuildContext context) =>
      MediaQuery.sizeOf(context).height < 380 ||
      MediaQuery.textScalerOf(context).scale(16) > 32;

  Widget _choices(BuildContext context) {
    final t = AppLocalizations.of(context);
    Widget choice(String label, bool value) => MarketButton(
      colors: marketColors(context),
      label: label,
      onPressed: _busy ? null : () => unawaited(_consent(value)),
    );
    final decline = choice(t.r2No, false);
    final accept = choice(t.r2Yes, true);
    if (MarketSign.compact(context) || MediaQuery.sizeOf(context).width < 320) {
      return Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 12,
        children: [decline, accept],
      );
    }
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 12,
        children: [
          Expanded(child: decline),
          Expanded(child: accept),
        ],
      ),
    );
  }

  Future<void> _configure(OnboardingDraft draft) async {
    final changed = await editFirstList(context, (
      name: draft.name ?? _t.listMain,
      stores: draft.stores,
    ));
    if (!mounted || changed == null || _flow.state != draft) {
      return;
    }
    final names = changed.stores.map((s) => s.name).toSet();
    _flow.update(
      (d) => d.copyWith(
        name: () => changed.name,
        stores: changed.stores,
        items: [
          for (final item in d.items)
            if (names.contains(item.store))
              item
            else
              item.change(move: () => changed.stores.firstOrNull?.name),
        ],
      ),
    );
  }

  void _add() {
    splitGroceries(_input.text).forEach(_flow.addItem);
    _input.clear();
  }
}
