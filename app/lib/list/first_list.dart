import 'dart:async';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/pop_if_current.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_first.dart';
import 'package:family_groceries/design/market_form.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/entry.dart';
import 'package:family_groceries/list/first_list_picker.dart';
import 'package:family_groceries/list/new_stores_picker.dart';
import 'package:family_groceries/session/list_title.dart';
import 'package:family_groceries/session/new_store.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

// The regular guided start also needs the store picker on its own.
export 'package:family_groceries/list/new_stores_picker.dart'
    show NewStoresPicker, NewStoresPickerState;

typedef FirstListOptions = ({String name, List<NewStore> stores});

/// Shared by the guided setup and the editable guest list.
Future<FirstListOptions?> editFirstList(
  BuildContext context,
  FirstListOptions current,
) => showMarketForm<FirstListOptions>(
  context,
  _Settings(
    initial: current,
    linked: context.read<Flags?>()?.isOn(openStoreAppFlag) ?? false,
  ),
);

/// A local shopping list, never a sample account. The caller owns the
/// durable draft and chooses when it can be transferred after sign-in.
class const FirstList({
  required final List<String> items,
  required final ValueChanged<String> add,
  required final ValueChanged<String> remove,
  required final Widget actions,
  final FirstListOptions? options,
  final ValueChanged<FirstListOptions>? configure,
  super.key,
}) extends StatelessWidget {
  Future<void> _pick(BuildContext context) async {
    final choice = await showMarketForm<String>(
      context,
      SafeArea(top: false, child: FirstListPicker(items: items)),
    );
    if (context.mounted && choice != null) {
      add(choice);
    }
  }

  Future<void> _settings(BuildContext context, FirstListOptions current) async {
    final changed = await editFirstList(context, current);
    if (context.mounted && changed != null) {
      configure?.call(changed);
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = marketColors(context);
    final t = AppLocalizations.of(context);
    final compact =
        MediaQuery.sizeOf(context).height < 675 && !MarketSign.compact(context);
    final footer = Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        TextButton(
          key: const ValueKey('first-field'),
          style: marketControl(c).copyWith(
            minimumSize: const WidgetStatePropertyAll(Size(0, 56)),
            padding: const WidgetStatePropertyAll(EdgeInsets.all(HlSpace.s3)),
          ),
          onPressed: () => unawaited(_pick(context)),
          child: Row(
            spacing: HlSpace.s2,
            children: [
              Icon(Icons.search, color: c.detail),
              Expanded(
                child: Text(
                  t.addFieldHint,
                  style: MarketType.row.copyWith(color: c.detail),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: HlSpace.s3),
        actions,
      ],
    );
    final body = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        if (options case final current?) ...[
          MarketMenuRow(
            key: const ValueKey('first-options'),
            icon: Icons.tune_rounded,
            label: current.name,
            detail: current.stores.isEmpty
                ? t.marketNameStores
                : current.stores.map((s) => s.name).join(' · '),
            chevron: true,
            onTap: () => unawaited(_settings(context, current)),
          ),
          if (current.name.runes.length > 60)
            Text(
              t.flatNameError,
              style: MarketType.detail.copyWith(color: c.error),
            ),
          Divider(color: c.divider),
        ],
        if (items.isEmpty)
          Padding(
            padding: EdgeInsets.symmetric(
              vertical: compact ? HlSpace.s2 : HlSpace.s5,
            ),
            child: MarketStarters(onPick: add, compact: compact),
          )
        else ...[
          Padding(
            padding: const EdgeInsets.symmetric(vertical: HlSpace.s3),
            child: Semantics(
              header: true,
              liveRegion: true,
              child: Text(
                t.needListTitle(items.length),
                style: MarketType.section.copyWith(color: c.text),
              ),
            ),
          ),
          for (final item in items.reversed)
            _DraftRow(
              key: ValueKey('onboarding-need-item-$item'),
              item: item,
              remove: () => remove(item),
            ),
        ],
        if (options != null)
          Padding(
            padding: EdgeInsets.only(top: compact ? HlSpace.s1 : HlSpace.s3),
            child: Text(
              items.isEmpty ? t.marketLocalInfo : t.marketLocalDraft,
              style: MarketType.detail.copyWith(color: c.detail),
              textAlign: TextAlign.center,
            ),
          ),
      ],
    );
    return SafeArea(
      top: false,
      child: LayoutBuilder(
        builder: (_, bounds) {
          final pin =
              bounds.maxHeight >= 436 &&
              MediaQuery.textScalerOf(context).scale(17) <= 23;
          return Center(
            child: SizedBox(
              width: 452,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: HlSpace.s4),
                child: Column(
                  children: [
                    Expanded(
                      child: SingleChildScrollView(
                        padding: const EdgeInsets.only(
                          top: HlSpace.s2,
                          bottom: HlSpace.s4,
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            body,
                            if (!pin) ...[
                              const SizedBox(height: HlSpace.s5),
                              footer,
                            ],
                          ],
                        ),
                      ),
                    ),
                    if (pin)
                      Padding(
                        padding: const EdgeInsets.symmetric(
                          vertical: HlSpace.s3,
                        ),
                        child: footer,
                      ),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}

class const _DraftRow({
  required final String item,
  required final VoidCallback remove,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final c = marketColors(context);
    return DecoratedBox(
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: c.divider)),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: HlSpace.s1),
        child: Row(
          spacing: HlSpace.s3,
          children: [
            MarketProduct(parseEntry(item).name),
            Expanded(
              child: Text(item, style: MarketType.item.copyWith(color: c.text)),
            ),
            IconButton(
              style: marketControl(c, title: true).copyWith(
                minimumSize: const WidgetStatePropertyAll(
                  Size.square(HlSize.target),
                ),
              ),
              tooltip: AppLocalizations.of(context).needRemove(item),
              icon: const Icon(Icons.close, size: 20),
              onPressed: remove,
            ),
          ],
        ),
      ),
    );
  }
}

class const _Settings({
  required final FirstListOptions initial,
  required final bool linked,
}) extends StatefulWidget {
  @override
  State<_Settings> createState() => _SettingsState();
}

class _SettingsState() extends State<_Settings> {
  late final _name = TextEditingController(text: widget.initial.name);
  late var _stores = widget.initial.stores;
  final _picker = GlobalKey<NewStoresPickerState>();
  final _focus = FocusNode();
  var _invalid = false;

  @override
  void dispose() {
    _name.dispose();
    _focus.dispose();
    super.dispose();
  }

  var _choosing = false;

  Future<void> _save() async {
    if (_choosing) {
      return;
    }
    final name = _name.text.trim();
    if (!validListTitle(name)) {
      setState(() => _invalid = true);
      _focus.requestFocus();
      return;
    }
    _picker.currentState?.addTyped();
    _choosing = true;
    final stores = await NewStoresPicker.reviewApps(
      context,
      _stores,
      previous: widget.initial.stores,
    );
    _choosing = false;
    if (mounted && stores != null) {
      popIfCurrent<FirstListOptions>(context, (name: name, stores: stores));
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = marketColors(context);
    final t = AppLocalizations.of(context);
    return MarketFormSheet(
      header: Padding(
        padding: const EdgeInsets.only(top: HlSpace.s3),
        child: Semantics(
          header: true,
          child: Text(
            t.marketNameStores,
            style: MarketType.sheet.copyWith(color: c.onCover),
          ),
        ),
      ),
      form: Padding(
        padding: const EdgeInsets.all(HlSpace.s4),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            MarketLabel(
              label: t.listNameLabel,
              message: _invalid ? t.flatNameError : null,
              child: TextField(
                autofillHints: null,
                key: const ValueKey('onboarding-name-field'),
                controller: _name,
                focusNode: _focus,
                maxLength: 60,
                inputFormatters: const [ListTitleLimit()],
                textCapitalization: TextCapitalization.sentences,
                style: MarketType.row.copyWith(color: c.text),
                onChanged: (_) {
                  if (_invalid) {
                    setState(() => _invalid = false);
                  }
                },
                onSubmitted: (_) => unawaited(_save()),
              ),
            ),
            const SizedBox(height: HlSpace.s3),
            Text(
              t.storesStepTitle,
              style: MarketType.section.copyWith(color: c.text),
            ),
            const SizedBox(height: HlSpace.s2),
            Text(
              t.onboardingStoresHint,
              style: MarketType.body.copyWith(color: c.detail),
            ),
            const SizedBox(height: HlSpace.s3),
            NewStoresPicker(
              key: _picker,
              stores: _stores,
              onChanged: (value) => setState(() => _stores = value),
              linked: widget.linked,
            ),
          ],
        ),
      ),
      cancel: MarketButton(
        key: const ValueKey('first-options-cancel'),
        colors: c,
        label: t.cancel,
        role: MarketRole.secondary,
        onPressed: () => Navigator.pop(context),
      ),
      done: MarketButton(
        key: const ValueKey('first-options-done'),
        colors: c,
        label: t.done,
        onPressed: () => unawaited(_save()),
      ),
    );
  }
}
