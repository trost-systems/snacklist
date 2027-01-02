import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/market_selection.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/onboarding/first_trip.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

class const FirstTripPrompt({
  required final bool dinner,
  required final VoidCallback onTry,
  required final VoidCallback onInvite,
  required final VoidCallback onDismiss,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final flags = context.watch<Flags?>();
    final c = marketColors(context);
    return Padding(
      padding: const EdgeInsets.symmetric(
        horizontal: HlSpace.s3,
        vertical: HlSpace.s4,
      ),
      child: _Paper(
        inset: HlSpace.s1,
        children: [
          Padding(
            padding: const EdgeInsetsDirectional.only(start: HlSpace.s4),
            child: Row(
              children: [
                Expanded(
                  child: Semantics(
                    header: true,
                    child: Text(
                      t.firstHelp,
                      style: MarketType.section.copyWith(color: c.text),
                    ),
                  ),
                ),
                IconButton(
                  key: const ValueKey('first-trip-dismiss'),
                  tooltip: t.close,
                  style: marketControl(c, title: true).copyWith(
                    minimumSize: const WidgetStatePropertyAll(
                      Size.square(HlSize.target),
                    ),
                  ),
                  icon: const Icon(Icons.close_rounded, size: 20),
                  onPressed: onDismiss,
                ),
              ],
            ),
          ),
          MarketMenuRow(
            key: const ValueKey('first-trip-try'),
            label: dinner ? t.firstDinner : t.firstVoice,
            icon: dinner ? Icons.chat_outlined : Icons.graphic_eq_rounded,
            detail: dinner ? t.firstTry : t.firstFullHands,
            onTap: onTry,
            chevron: true,
          ),
          Divider(
            height: 1,
            color: c.divider,
            indent: HlSpace.s4,
            endIndent: HlSpace.s4,
          ),
          MarketMenuRow(
            key: const ValueKey('first-trip-invite'),
            label: t.firstInvite,
            detail: (flags?.sharingPending ?? false)
                ? null
                : (flags?.sharingRequiresPremium ?? false)
                ? t.firstTogetherPremium
                : t.firstTogether,
            icon: Icons.person_add_alt_1_outlined,
            onTap: onInvite,
            chevron: true,
          ),
          MarketButton(
            key: const ValueKey('first-trip-list'),
            colors: c,
            label: t.firstJustList,
            role: MarketRole.secondary,
            onPressed: onDismiss,
          ),
        ],
      ),
    );
  }
}

/// Reserve the bottom buttons on ordinary phones. On a short screen or
/// with large type the whole page scrolls as one, including the buttons.
class const _Page({
  required final List<Widget> children,
  required final String leave,
  required final VoidCallback onLeave,
  final String? action,
  final VoidCallback? onAction,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final c = marketColors(context);
    final footer = Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (action case final label?)
          MarketButton(
            key: const ValueKey('first-trip-next'),
            colors: c,
            label: label,
            onPressed: onAction,
          ),
        MarketButton(
          key: const ValueKey('first-trip-back'),
          colors: c,
          label: leave,
          role: MarketRole.secondary,
          onPressed: onLeave,
        ),
      ],
    );
    return SafeArea(
      top: false,
      child: Center(
        child: SizedBox(
          width: 472,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: HlSpace.s4),
            child: LayoutBuilder(
              builder: (context, size) {
                final pin =
                    size.maxHeight >= 515 &&
                    MediaQuery.textScalerOf(context).scale(17) <= 23;
                return Column(
                  children: [
                    Expanded(
                      child: SingleChildScrollView(
                        padding: const EdgeInsets.symmetric(
                          vertical: HlSpace.s4,
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          spacing: HlSpace.s3,
                          children: [...children, if (!pin) footer],
                        ),
                      ),
                    ),
                    if (pin)
                      Padding(
                        padding: const EdgeInsets.symmetric(
                          vertical: HlSpace.s2,
                        ),
                        child: footer,
                      ),
                  ],
                );
              },
            ),
          ),
        ),
      ),
    );
  }
}

class const _Heading(final String title, {final String? overline})
    extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final c = marketColors(context);
    return Semantics(
      header: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: HlSpace.s2,
        children: [
          if (overline case final label?)
            Text(label, style: MarketType.row.copyWith(color: c.detail)),
          HlWordWrapText(
            title,
            style: MarketType.cover.copyWith(color: c.text),
          ),
        ],
      ),
    );
  }
}

class const _Paper({
  required final List<Widget> children,
  final double inset = HlSpace.s4,
  final double spacing = 0,
  final bool highlight = false,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final c = marketColors(context);
    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: marketCorners(MarketTokens.round, MarketTokens.tight),
        color: highlight ? c.highlight : c.field,
        border: Border.all(color: c.boundary, width: HlBorder.width),
      ),
      child: Padding(
        padding: EdgeInsets.all(inset),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: spacing,
          children: children,
        ),
      ),
    );
  }
}

class const VoiceExample({
  required final String item,
  required final bool speaker,
  required final ValueChanged<bool> onDevice,
  required final VoidCallback onGuide,
  required final VoidCallback onLeave,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final c = marketColors(context);
    final example = t.localeName == 'de' ? item : item.toLowerCase();
    return _Page(
      action: t.firstSetupVoice,
      onAction: onGuide,
      leave: t.firstBack,
      onLeave: onLeave,
      children: [
        Center(
          child: SizedBox.square(
            dimension: 80,
            child: FittedBox(child: MarketProduct(item)),
          ),
        ),
        _Heading(t.firstVoiceTitle),
        Row(
          spacing: HlSpace.s2,
          children: [
            for (final home in [true, false])
              Expanded(
                child: Semantics(
                  selected: speaker == home,
                  child: TextButton(
                    key: ValueKey(
                      home ? 'first-trip-speaker' : 'first-trip-phone',
                    ),
                    style: marketControl(c, selected: speaker == home),
                    onPressed: () => onDevice(home),
                    child: Text(home ? t.firstSpeaker : t.siriHeader),
                  ),
                ),
              ),
          ],
        ),
        _Paper(
          spacing: HlSpace.s3,
          children: [
            Text(
              speaker ? t.firstSpeakerPhrase(example) : t.siriSayHint,
              style: MarketType.item.copyWith(color: c.text),
            ),
            Text(
              speaker ? t.firstSpeakerHint : t.firstPhoneHint(item),
              style: MarketType.body.copyWith(color: c.detail),
            ),
          ],
        ),
      ],
    );
  }
}

String _names(
  AppLocalizations t,
  Iterable<Ingredient> entries, {
  bool sentence = false,
}) {
  final names = entries.map((i) => i.label(t)).toList();
  if (t.localeName != 'de') {
    for (var i = sentence ? 0 : 1; i < names.length; i++) {
      names[i] = names[i].toLowerCase();
    }
  }
  if (names.length < 2) {
    return names.join();
  }
  final last = names.removeLast();
  return t.firstJoin(names.join(', '), last);
}

class const DinnerMenu({
  required final Set<Ingredient> listed,
  required final ValueChanged<Dinner> onPick,
  required final VoidCallback onLeave,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final c = marketColors(context);
    return _Page(
      leave: t.firstBack,
      onLeave: onLeave,
      children: [
        Image.asset(
          'assets/market/dinner.png',
          height: MarketSign.compact(context) ? 76 : 112,
          excludeFromSemantics: true,
        ),
        _Heading(t.firstTonight),
        Text(
          t.firstChooseMeal,
          style: MarketType.body.copyWith(color: c.detail),
        ),
        Column(
          children: [
            for (final meal in Dinner.forList(listed)) ...[
              Divider(color: c.divider, height: 1),
              MarketMenuRow(
                key: ValueKey('first-meal-${meal.name}'),
                icon: Icons.restaurant,
                illustration: MarketProduct(meal.ingredients.first.label(t)),
                label: meal.label(t),
                chevron: true,
                detail: meal.listed(listed).isNotEmpty
                    ? t.firstAlready(_names(t, meal.listed(listed)))
                    : _names(t, meal.ingredients),
                onTap: () => onPick(meal),
              ),
            ],
            Divider(color: c.divider, height: 1),
          ],
        ),
      ],
    );
  }
}

class const CheckKitchen({
  required final Dinner meal,
  required final Set<Ingredient> listed,
  required final Set<Ingredient> home,
  required final List<Ingredient> needed,
  required final bool changed,
  required final ValueChanged<Ingredient> onToggle,
  required final VoidCallback onNext,
  required final VoidCallback onBack,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final c = marketColors(context);
    return _Page(
      action: needed.isEmpty ? t.firstBack : t.firstPreview(needed.length),
      onAction: onNext,
      leave: t.firstAnother,
      onLeave: onBack,
      children: [
        _Heading(t.firstHome, overline: meal.label(t)),
        Text(
          changed ? t.firstChange : t.firstTap,
          style: MarketType.body.copyWith(color: c.detail),
        ),
        Column(
          spacing: HlSpace.s2,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            for (final item in meal.ingredients)
              if (listed.contains(item))
                _Grocery(item, note: t.firstOnList)
              else
                _Paper(
                  inset: HlBorder.width,
                  highlight: home.contains(item),
                  children: [
                    MarketToggleRow(
                      key: ValueKey('first-home-${item.name}'),
                      colors: c,
                      background: home.contains(item) ? c.highlight : c.field,
                      label: item.label(t),
                      illustration: MarketProduct(item.label(t)),
                      value: home.contains(item),
                      onChanged: (_) => onToggle(item),
                    ),
                  ],
                ),
          ],
        ),
        Semantics(
          liveRegion: true,
          child: Text(
            needed.isEmpty
                ? t.firstNothing
                : t.firstStillNeed(_names(t, needed)),
            textAlign: TextAlign.center,
            style: MarketType.detail.copyWith(
              color: needed.isEmpty ? c.success : c.detail,
            ),
          ),
        ),
      ],
    );
  }
}

class const _Grocery(final Ingredient ingredient, {required final String note})
    extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final c = marketColors(context);
    final name = ingredient.label(AppLocalizations.of(context));
    final compact = MarketSign.compact(context);
    final status = Text(
      note,
      style: MarketType.detail.copyWith(color: c.detail),
    );
    return Padding(
      padding: const EdgeInsets.all(HlSpace.s3),
      child: Row(
        spacing: HlSpace.s3,
        children: [
          MarketProduct(name),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                HlWordWrapText(
                  name,
                  style: MarketType.row.copyWith(color: c.text),
                ),
                if (compact) status,
              ],
            ),
          ),
          if (!compact) status,
        ],
      ),
    );
  }
}

class const DinnerPreview({
  required final Dinner meal,
  required final Set<Ingredient> home,
  required final List<Ingredient> listed,
  required final List<Ingredient> proposal,
  required final bool changed,
  required final VoidCallback onAdd,
  required final VoidCallback onLeave,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final c = marketColors(context);
    return _Page(
      action: changed ? t.firstHome : t.firstAdd(proposal.length),
      onAction: onAdd,
      leave: t.firstLeave,
      onLeave: onLeave,
      children: [
        _Heading(t.firstOnly, overline: meal.label(t)),
        Align(
          alignment: AlignmentDirectional.centerEnd,
          child: FractionallySizedBox(
            widthFactor: .9,
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: c.notice,
                borderRadius: marketCorners(
                  MarketTokens.round,
                  MarketTokens.tight,
                ),
              ),
              child: Padding(
                padding: const EdgeInsets.all(HlSpace.s4),
                child: Text(
                  home.isEmpty
                      ? t.firstAsk(meal.label(t))
                      : t.firstHave(
                          meal.label(t),
                          _names(t, home, sentence: true),
                        ),
                  style: MarketType.row.copyWith(color: c.onNotice),
                ),
              ),
            ),
          ),
        ),
        if (changed)
          Semantics(
            liveRegion: true,
            child: Text(
              t.firstChange,
              style: MarketType.row.copyWith(color: c.pending),
            ),
          )
        else ...[
          _Paper(
            inset: HlSpace.s2,
            children: [
              for (final item in proposal) ...[
                _Grocery(item, note: t.newItem),
                if (item != proposal.last || listed.isNotEmpty)
                  Divider(color: c.divider, height: 1),
              ],
              if (listed.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.all(HlSpace.s3),
                  child: Text(
                    t.firstAlready(_names(t, listed)),
                    style: MarketType.detail.copyWith(color: c.detail),
                  ),
                ),
            ],
          ),
          Text(
            t.firstFree,
            textAlign: TextAlign.center,
            style: MarketType.detail.copyWith(color: c.detail),
          ),
        ],
      ],
    );
  }
}

class const DinnerResult({
  required final DinnerReceipt receipt,
  required final List<Ingredient> listed,
  required final bool pending,
  required final bool checking,
  required final bool changed,
  required final VoidCallback? onPlans,
  required final ValueChanged<BuildContext> onHelp,
  required final VoidCallback onLeave,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final c = marketColors(context);
    final flags = context.watch<Flags?>();
    return _Page(
      action: onPlans == null ? null : t.firstPlans,
      onAction: onPlans,
      leave: onPlans == null ? t.firstBack : t.premiumContinueFree,
      onLeave: onLeave,
      children: [
        if (changed)
          Semantics(liveRegion: true, child: _Heading(t.firstRecheck))
        else ...[
          _Paper(
            spacing: HlSpace.s3,
            children: [
              Semantics(
                liveRegion: true,
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  spacing: HlSpace.s2,
                  children: [
                    Icon(
                      pending ? Icons.sync : Icons.check_rounded,
                      color: pending ? c.pending : c.success,
                    ),
                    Flexible(
                      child: Text(
                        pending
                            ? t.marketSyncPending
                            : t.firstAdded(receipt.added.length),
                        style: MarketType.row.copyWith(
                          color: pending ? c.pending : c.success,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              _Drawings(receipt.added),
              HlWordWrapText(
                _names(t, receipt.added),
                textAlign: TextAlign.center,
                style: MarketType.row.copyWith(color: c.text),
              ),
              if (listed.isNotEmpty) ...[
                Divider(color: c.divider, height: 1),
                Text(
                  t.firstAlready(_names(t, listed)),
                  textAlign: TextAlign.center,
                  style: MarketType.detail.copyWith(color: c.detail),
                ),
              ],
            ],
          ),
          if (!pending && !checking) ...[
            const SizedBox(height: HlSpace.s1),
            _Heading(onPlans == null ? t.firstKept : t.firstChat),
            if (onPlans != null || !(flags?.sharingPending ?? false))
              Text(
                onPlans == null
                    ? (flags?.sharingRequiresPremium ?? false)
                          ? t.firstKeptSharing
                          : t.firstKeptInfo
                    : t.firstConnect,
                style: MarketType.body.copyWith(color: c.text),
              ),
            if (onPlans != null)
              MarketMenuRow(
                key: const ValueKey('first-trip-help'),
                icon: Icons.help_outline_rounded,
                label: t.premiumLearn,
                onTap: () => onHelp(context),
                chevron: true,
              ),
          ],
        ],
      ],
    );
  }
}

class const _Drawings(final List<Ingredient> items, {final double size = 48})
    extends StatelessWidget {
  @override
  Widget build(BuildContext context) => Wrap(
    alignment: WrapAlignment.center,
    spacing: HlSpace.s1,
    children: [
      for (final item in items)
        SizedBox.square(
          dimension: size,
          child: FittedBox(
            child: MarketProduct(item.label(AppLocalizations.of(context))),
          ),
        ),
    ],
  );
}

/// Carry the exact free result into the existing paid offer instead of
/// replaying the generic pizza demonstration.
class const DinnerRecap(final DinnerReceipt receipt, {super.key})
    extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final c = marketColors(context);
    return _Paper(
      highlight: true,
      spacing: HlSpace.s1,
      inset: HlSpace.s3,
      children: [
        _Drawings(receipt.added, size: 32),
        Text(
          receipt.meal.label(t),
          style: MarketType.row.copyWith(color: c.text),
          textAlign: TextAlign.center,
        ),
        Text(
          t.firstAdded(receipt.added.length),
          style: MarketType.detail.copyWith(color: c.detail),
          textAlign: TextAlign.center,
        ),
      ],
    );
  }
}
