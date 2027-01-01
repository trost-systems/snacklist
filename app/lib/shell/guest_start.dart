import 'dart:async';
import 'dart:convert';

import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/device_cache.dart';
import 'package:family_groceries/core/legal_links.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/household/invite_share.dart';
import 'package:family_groceries/household/join_code_screen.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/onboarding/guest_grouping.dart';
import 'package:family_groceries/onboarding/onboarding_cubit.dart';
import 'package:family_groceries/onboarding/start_screen.dart';
import 'package:family_groceries/purchases/premium_screen.dart';
import 'package:family_groceries/session/new_store.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

class const GuestStart({super.key}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final enabled = context.select<Flags?, bool>(
      (f) => f?.isOn(obWFlag) ?? false,
    );
    if (!enabled ||
        !context.watch<Analytics>().internalNow ||
        context.read<OnboardingCubit>().state != null) {
      return const StartScreen();
    }
    return MarketSurface(
      palette: MarketPreference.of(context),
      child: const _Flow(),
    );
  }
}

enum _Page() {
  loading,
  entry,
  join,
  ingredients,
  goals,
  building,
  preview,
  list,
  more,
  plans,
}

enum _Meal() {
  pasta,
  toast,
}

class const _Flow() extends StatefulWidget {
  @override
  State<_Flow> createState() => _FlowState();
}

class _FlowState() extends State<_Flow> {
  late final _cache = context.read<DeviceCache>();
  final _input = TextEditingController();
  var _page = _Page.loading;
  _Meal? _meal;
  bool? _family;
  final _stores = <String>{};
  final _picked = <String>{};
  final _items = <String, String>{};
  final _checked = <String>{};
  String? _moving;
  bool? _saved;
  var _dismissed = false;
  var _failed = false;
  var _saving = false;
  var _prefError = false;
  Future<void> _writes = Future.value();
  final _timers = <Timer>[];
  var _phase = 0;

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  Future<void> _load() async {
    try {
      _failed = false;
      final raw = await _cache.guestList();
      if (raw != null) {
        final data = jsonDecode(raw) as Map<String, dynamic>;
        _items.addAll(Map<String, String>.from(data['items'] as Map));
        _checked.addAll(List<String>.from(data['checked'] as List));
        _stores.addAll(List<String>.from(data['stores'] as List));
        _saved = await _cache.guestSuggestions() != null;
      }
      if (mounted) {
        setState(() => _page = raw == null ? _Page.entry : _Page.list);
      }
    } on Object {
      if (mounted) {
        setState(() => _failed = true);
      }
    }
  }

  @override
  void dispose() {
    for (final timer in _timers) {
      timer.cancel();
    }
    _input.dispose();
    super.dispose();
  }

  void _go(_Page page) {
    _input.clear();
    FocusScope.of(context).unfocus();
    setState(() {
      _moving = null;
      _page = page;
    });
  }

  void _write() {
    final payload = jsonEncode({
      'items': _items,
      'stores': _stores.toList(),
      'checked': _checked.toList(),
    });
    _writes = _writes.then((_) async {
      try {
        await _cache.saveGuestList(payload);
        if (mounted && _failed) {
          setState(() => _failed = false);
        }
      } on Object {
        if (mounted) {
          setState(() => _failed = true);
        }
      }
    });
  }

  Future<void> _remember(bool yes) async {
    setState(() => _saving = true);
    try {
      await _cache.saveGuestSuggestions(
        yes
            ? jsonEncode({
                'stores': _stores.toList(),
                'family': _family,
                'starterMeal': ?_meal?.name,
              })
            : null,
      );
      _saved = yes;
      _prefError = false;
    } on Object {
      _prefError = true;
    } finally {
      if (mounted) {
        setState(() => _saving = false);
      }
    }
  }

  void _buildList(List<String> recipe) {
    _go(_Page.building);
    _phase = 0;
    _items.clear();
    for (final name
        in _meal == null
            ? _picked
            : recipe.where((n) => !_picked.contains(n))) {
      _items[name] = '';
    }
    _timers.add(
      Timer(const Duration(milliseconds: 450), () {
        _items.updateAll((name, _) => guestStoreFor(name, _stores));
        setState(() => _phase = 1);
      }),
    );
    _timers.add(
      Timer(const Duration(milliseconds: 900), () {
        _write();
        setState(() => _phase = 2);
      }),
    );
    _timers.add(
      Timer(const Duration(milliseconds: 1400), () => _go(_Page.preview)),
    );
  }

  void _finish(_Page page) {
    _family = null;
    _meal = null;
    _picked.clear();
    _go(page);
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final c = marketColors(context);
    final recipe = [
      if (_meal == _Meal.toast) ...[
        t.firstBread,
        t.obAvocado,
      ] else ...[
        t.obPasta,
        t.premiumDemoTomatoes,
      ],
      t.marketStarterOil,
      t.obSalt,
    ];
    final staples = [
      t.marketStarterMilk,
      t.firstBread,
      t.firstEggs,
      t.firstBananas,
      t.marketStarterPaste,
    ];
    Widget heading(String text) => Semantics(
      header: true,
      child: Text(text, style: MarketType.cover.copyWith(color: c.text)),
    );
    Widget next(VoidCallback? tap) =>
        MarketButton(colors: c, label: t.onboardingNext, onPressed: tap);
    Widget field(String hint, String button, void Function(String) submit) {
      void add() {
        final name = _input.text.trim();
        if (name.isNotEmpty) {
          setState(() => submit(name));
          _input.clear();
        }
      }

      return Row(
        children: [
          Expanded(
            child: TextField(
              controller: _input,
              autofillHints: null,
              maxLength: 80,
              decoration: InputDecoration(hintText: hint, counterText: ''),
              onSubmitted: (_) => add(),
            ),
          ),
          TextButton(onPressed: add, child: Text(button)),
        ],
      );
    }

    Widget choices(Iterable<String> names, Set<String> selected) => Wrap(
      spacing: 8,
      runSpacing: 6,
      children: [
        for (final name in names)
          FilterChip(
            label: Text(name),
            selected: selected.contains(name),
            onSelected: (yes) => setState(() {
              if (yes) {
                selected.add(name);
              } else {
                selected.remove(name);
              }
            }),
          ),
      ],
    );
    Widget entry(String art, String title, _Meal? meal) => OutlinedButton.icon(
      icon: Image.asset(
        'assets/market/$art.png',
        height: 58,
        width: 58,
        excludeFromSemantics: true,
      ),
      label: Text(title, style: MarketType.section.copyWith(color: c.text)),
      onPressed: () {
        _meal = meal;
        _picked.clear();
        _go(_Page.ingredients);
      },
    );
    void backup() {
      context.read<OnboardingCubit>().backUpList(
        _items,
        _stores.map(NewStore.new).toList(),
        _checked,
      );
      goToSignIn(context);
    }

    final sign = TextButton(onPressed: backup, child: Text(t.obBackup));
    final plans = OutlinedButton(
      onPressed: _saving ? null : () => _finish(_Page.plans),
      child: Text(t.obPlans),
    );
    final preview = _page == _Page.preview;
    final back = switch (_page) {
      _Page.ingredients || _Page.join => _Page.entry,
      _Page.goals => _Page.ingredients,
      _Page.more || _Page.plans => _Page.list,
      _ => null,
    };
    if (_page == _Page.join) {
      return JoinCodeScreen(onBack: () => _go(_Page.entry));
    }
    final content = <Widget>[
      if (_failed) ...[
        Text(t.obWriteError),
        TextButton(
          onPressed: _page == _Page.loading ? () => unawaited(_load()) : _write,
          child: Text(t.retry),
        ),
      ],
      if (_prefError) Text(t.obError),
      ...switch (_page) {
        _Page.join || _Page.loading => const <Widget>[],
        _Page.entry => [
          heading(t.obStart),
          Text(t.obFree),
          Text(t.obDinner, style: MarketType.section),
          entry('pasta', t.obTomatoPasta, _Meal.pasta),
          entry('bread', t.obToast, _Meal.toast),
          entry('bag', t.obGroceries, null),
          TextButton(onPressed: () => _go(_Page.join), child: Text(t.obJoin)),
          TextButton(
            onPressed: () => goToSignIn(context),
            child: Text(t.signInTitle),
          ),
          const LegalFooter(),
        ],
        _Page.ingredients => [
          if (_meal == null) ...[
            heading(t.addFieldHint),
            choices({...staples, ..._picked}, _picked),
            field(t.addFieldHint, t.addButton, _picked.add),
          ] else ...[
            heading(t.obHome),
            Text(t.obCross),
            for (final name in recipe)
              OutlinedButton.icon(
                icon: MarketProduct(name),
                label: Text(
                  name,
                  style: TextStyle(
                    decoration: _picked.contains(name)
                        ? TextDecoration.lineThrough
                        : null,
                  ),
                ),
                onPressed: () => setState(() {
                  if (!_picked.remove(name)) {
                    _picked.add(name);
                  }
                }),
              ),
          ],
          next(
            _meal == null && _picked.isEmpty ? null : () => _go(_Page.goals),
          ),
        ],
        _Page.goals => [
          heading(t.obWhere),
          choices({...t.obStores.split(','), ..._stores}, _stores),
          Text(t.obOther),
          field(t.obStore, t.storeAdd, _stores.add),
          Text(t.obWho, style: MarketType.section),
          for (final family in [false, true])
            ChoiceChip(
              label: Text(family ? t.obFamily : t.obSolo),
              selected: _family == family,
              onSelected: (_) => setState(() => _family = family),
            ),
          if (_family ?? false) Text(t.marketInviteSync),
          next(_family == null ? null : () => _buildList(recipe)),
        ],
        _Page.building => [
          Image.asset('assets/market/bag.png', height: 128),
          heading(t.listMain),
          Text(_meal != null && _picked.isNotEmpty ? t.obRemove : t.obPrepare),
          if (_phase >= 1) Text(_stores.isEmpty ? t.obNone : t.obGrouping),
          if (_phase >= 2) Text(t.obBuild),
        ],
        _Page.preview || _Page.list => [
          heading(preview ? t.firstSaved : t.listMain),
          if (!preview && !_dismissed)
            Wrap(
              children: [
                sign,
                TextButton(
                  onPressed: () => setState(() => _dismissed = true),
                  child: Text(t.later),
                ),
              ],
            ),
          Text(
            _stores.isEmpty ? t.obNone : t.obGroup,
            style: MarketType.section,
          ),
          if (_items.isEmpty) Text(t.obEmpty),
          for (final store in _stores.isEmpty ? {''} : _stores) ...[
            if (store.isNotEmpty)
              Text(store, style: MarketType.section.copyWith(color: c.detail)),
            for (final name in _items.keys.where(
              (name) => _items[name] == store,
            )) ...[
              Row(
                children: [
                  if (!preview)
                    Checkbox(
                      value: _checked.contains(name),
                      onChanged: (yes) {
                        setState(() {
                          if (yes ?? false) {
                            _checked.add(name);
                          } else {
                            _checked.remove(name);
                          }
                        });
                        _write();
                      },
                    ),
                  MarketProduct(name),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      name,
                      style: TextStyle(
                        decoration: _checked.contains(name)
                            ? TextDecoration.lineThrough
                            : null,
                      ),
                    ),
                  ),
                  IconButton(
                    tooltip: t.delete,
                    icon: const Icon(Icons.close),
                    onPressed: () {
                      setState(() {
                        _items.remove(name);
                        _checked.remove(name);
                      });
                      _write();
                    },
                  ),
                ],
              ),
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: TextButton.icon(
                  icon: const Icon(Icons.storefront_outlined),
                  label: Text(t.obMove),
                  onPressed: () => setState(() {
                    _moving = _moving == name ? null : name;
                    _input.clear();
                  }),
                ),
              ),
              if (_moving == name) ...[
                Wrap(
                  children: [
                    for (final target in _stores)
                      ActionChip(
                        label: Text(target),
                        onPressed: () {
                          setState(() {
                            _items[name] = target;
                            _moving = null;
                          });
                          _write();
                        },
                      ),
                  ],
                ),
                field(t.obStore, t.storeAdd, (target) {
                  _stores.add(target);
                  _items.updateAll(
                    (key, value) =>
                        value.isEmpty || key == name ? target : value,
                  );
                  _moving = null;
                  _write();
                }),
              ],
            ],
          ],
          if (_moving == null)
            field(t.addFieldHint, t.addButton, (name) {
              _items.putIfAbsent(name, () => guestStoreFor(name, _stores));
              _write();
            }),
          if (!preview &&
              _items.isNotEmpty &&
              context.read<InviteSharer>().canShare) ...[
            Text(t.obCopy),
            Builder(
              builder: (button) => OutlinedButton.icon(
                icon: const Icon(Icons.share_outlined),
                label: Text(t.obShare),
                onPressed: () {
                  final box = button.findRenderObject()! as RenderBox;
                  unawaited(
                    button.read<InviteSharer>().share(
                      _items.keys.join('\n'),
                      origin: box.localToGlobal(Offset.zero) & box.size,
                    ),
                  );
                },
              ),
            ),
          ],
          if (preview) ...[
            const Divider(),
            Text(t.obSave),
            Wrap(
              spacing: 12,
              children: [
                for (final yes in [true, false])
                  ChoiceChip(
                    label: Text(yes ? t.save : t.obSkip),
                    selected: _saved == yes,
                    onSelected: _saving
                        ? null
                        : (_) => unawaited(_remember(yes)),
                  ),
              ],
            ),
            plans,
            MarketButton(
              colors: c,
              label: t.premiumContinueFree,
              onPressed: _saving ? null : () => _finish(_Page.list),
            ),
          ],
        ],
        _Page.more => [
          heading(t.tabMore),
          sign,
          plans,
          const GuestRestore(),
          if (_saved ?? false)
            TextButton(
              onPressed: _saving ? null : () => unawaited(_remember(false)),
              child: Text(t.obClear),
            ),
          const LegalFooter(),
        ],
        _Page.plans => [GuestPlans(onFree: () => _go(_Page.list))],
      },
    ];
    return PopScope(
      canPop: back == null,
      onPopInvokedWithResult: (popped, _) {
        if (!popped && back != null) {
          _go(back);
        }
      },
      child: Scaffold(
        backgroundColor: c.paper,
        body: SafeArea(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 520),
              child: Column(
                children: [
                  if (back != null || _page == _Page.list)
                    Row(
                      children: [
                        if (back != null)
                          BackButton(onPressed: () => _go(back)),
                        const Spacer(),
                        if (_page == _Page.list)
                          TextButton.icon(
                            onPressed: () => _go(_Page.more),
                            icon: const Icon(Icons.more_horiz),
                            label: Text(t.tabMore),
                          ),
                      ],
                    ),
                  Expanded(
                    child: SingleChildScrollView(
                      key: ValueKey(_page),
                      padding: const EdgeInsets.all(20),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        spacing: 12,
                        children: content,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
