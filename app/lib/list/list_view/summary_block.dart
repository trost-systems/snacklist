import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/list_view/price_views.dart'
    show TotalBar, moneyLocale;
import 'package:family_groceries/list/pricing.dart';
import 'package:family_groceries/list/subtotals.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

const _figures = [FontFeature.tabularFigures()];

/// Where the amount goes in [_qualified]'s answer.
const _slot = '\u{E000}';

/// [amount] with [sum]'s marks, or for screen readers when [spoken]:
/// „mind.“ with items unpriced when [floor], „≈“ with an estimate in it.
String _qualified(
  AppLocalizations l10n,
  Sum sum,
  String amount, {
  required bool floor,
  required bool spoken,
}) {
  var text = amount;
  if (sum.estimate) {
    text = spoken ? l10n.moneyEstimateSpoken(text) : l10n.moneyEstimate(text);
  }
  if (floor && sum.floor) {
    text = spoken ? l10n.moneyAtLeastSpoken(text) : l10n.moneyAtLeast(text);
  }
  return text;
}

/// [sum]'s amount as shown, or for screen readers when [spoken]. Null when
/// nothing in it has a price.
String? sumText(
  BuildContext context,
  Sum sum, {
  required String currency,
  bool floor = true,
  bool spoken = false,
}) => sum.empty
    ? null
    : _qualified(
        AppLocalizations.of(context),
        sum,
        formatMoney(
          sum.cents,
          currency: currency,
          locale: moneyLocale(context),
        ),
        floor: floor,
        spoken: spoken,
      );

/// [span]'s width on one line in [style], as a [Text] would lay it out.
double _width(BuildContext context, TextSpan span, TextStyle style) {
  final painter = TextPainter(
    text: TextSpan(
      style: DefaultTextStyle.of(context).style.merge(style),
      children: [span],
    ),
    textDirection: Directionality.of(context),
    textScaler: MediaQuery.textScalerOf(context),
    locale: Localizations.maybeLocaleOf(context),
    maxLines: 1,
  )..layout();
  final width = painter.width;
  painter.dispose();
  return width;
}

/// A line's amount at most this share of its width: a long store name
/// keeps the rest.
const _amountShare = 0.55;

/// [name] and [sum]'s amount on one line, the amount right and only as
/// wide as it needs, up to [_amountShare]; „mind.“ and „≈“ in [marks]. When
/// [stacks] and the amount needs more, it goes under the name, whole
/// (TE-Q9): at the largest text it broke inside the number („6,3 / 8 €“).
class const _Line({
  required final bool stacks,
  required final Widget name,
  required final Sum sum,
  required final String currency,
  required final TextStyle style,
  required final Key amountKey,
  final TextStyle? marks,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final marked = _qualified(l10n, sum, _slot, floor: true, spoken: false);
    final at = marked.indexOf(_slot);
    final (before, after) = at < 0
        ? ('', '')
        : (marked.substring(0, at), marked.substring(at + _slot.length));
    final money = formatMoney(
      sum.cents,
      currency: currency,
      locale: moneyLocale(context),
    );
    final amountStyle = style.copyWith(fontFeatures: _figures);
    final span = TextSpan(
      children: [
        if (before.isNotEmpty) TextSpan(text: before, style: marks),
        TextSpan(text: money),
        if (after.isNotEmpty) TextSpan(text: after, style: marks),
      ],
    );
    final amount = Text.rich(
      span,
      key: amountKey,
      textAlign: TextAlign.end,
      style: amountStyle,
    );
    return LayoutBuilder(
      builder: (context, constraints) {
        final share = constraints.maxWidth * _amountShare;
        // A short amount can still leave too little room for a title
        // like Einkaufssumme. Preserve its full reading width at large text.
        final large =
            (stacks || activeMarketColors(context) != null) &&
            MarketSign.compact(context);
        if (!sum.empty &&
            (large || (stacks && _width(context, span, amountStyle) > share))) {
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [name, amount],
          );
        }
        return Row(
          spacing: HlSpace.s3,
          children: [
            Expanded(child: name),
            if (!sum.empty)
              ConstrainedBox(
                constraints: BoxConstraints(maxWidth: share),
                child: amount,
              ),
          ],
        );
      },
    );
  }
}

/// ST3 (job 237, flag `list-declutter`): where job 229's total row was,
/// „Einkaufssumme“, a line per store (name, „2 ohne Preis“, subtotal; a tap
/// scrolls to its section) and „Gesamt“. One store: „Gesamt“ alone. While a
/// trip runs on the list, each line splits bought and open.
class const SummaryBlock({
  required final Summary summary,
  required final String currency,

  /// Scrolls to the section of the store line's key.
  required final ValueChanged<String> onJump,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final t = SnacklistColors.of(Theme.of(context).brightness);
    final market = activeMarketColors(context);
    if (summary.total.priced > 0) {
      final cubit = context.read<ListCubit>();
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (context.mounted) {
          cubit.totalViewed();
        }
      });
    }
    return Container(
      key: const ValueKey('summary-block'),
      // Inset as the rows' text, the line as wide as theirs.
      margin: const EdgeInsets.fromLTRB(HlSpace.s4, HlSpace.s3, HlSpace.s4, 0),
      padding: const EdgeInsets.symmetric(horizontal: HlSpace.s1),
      decoration: BoxDecoration(
        border: Border(
          top: BorderSide(color: market?.text ?? t.text, width: 2),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (summary.perStore) ...[
            Padding(
              padding: const EdgeInsets.only(
                top: HlSpace.s3,
                bottom: HlSpace.s1,
              ),
              child: Semantics(
                header: true,
                label: l10n.tripTotal,
                excludeSemantics: true,
                child: Text(
                  l10n.tripTotal.toUpperCase(),
                  style: market == null
                      ? TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 1.2,
                          color: t.textMuted,
                        )
                      : MarketType.hint.copyWith(
                          color: market.detail,
                          fontWeight: FontWeight.w800,
                        ),
                ),
              ),
            ),
            for (final tally in summary.lines)
              _StoreLine(
                tally: tally,
                currency: currency,
                stacks: summary.pricedOnly,
                unpriced: summary.pricedOnly
                    ? 0
                    : (tally.bought ?? Sum.zero).unpriced + tally.open.unpriced,
                onJump: tally.allBought ? null : () => onJump(tally.key),
              ),
            Divider(
              height: HlSpace.s2,
              thickness: HlBorder.width,
              color: t.border,
            ),
          ],
          _TotalLine(summary: summary, currency: currency),
        ],
      ),
    );
  }
}

/// What a line says under its name: while a trip runs bought and open (or
/// „alles gekauft“), then how many have no price ([unpriced], none for 0).
/// [spoken] for screen readers.
List<String> _details(
  BuildContext context,
  Sum? bought,
  Sum open,
  String currency, {
  required bool allBought,
  required int unpriced,

  /// Bought and open also when nothing was bought yet (Gesamt).
  bool split = false,
  bool spoken = false,
}) {
  final l10n = AppLocalizations.of(context);
  String part(Sum sum) =>
      sumText(context, sum, currency: currency, floor: false, spoken: spoken) ??
      formatMoney(0, currency: currency, locale: moneyLocale(context));
  // Items but no price among them: the count says so, not „0,00 € offen“.
  bool shows(Sum sum) => !sum.empty || !sum.floor;
  return [
    if (allBought)
      l10n.subtotalsAllBought
    else if (bought != null && (split || !bought.empty || bought.floor)) ...[
      if (shows(bought)) l10n.subtotalsBought(part(bought)),
      if (shows(open)) l10n.subtotalsOpen(part(open)),
    ],
    if (unpriced > 0) l10n.subtotalsUnpriced(unpriced),
  ];
}

class const _StoreLine({
  required final StoreTally tally,
  required final String currency,
  required final bool stacks,
  required final int unpriced,

  /// Null for a store bought in full: it has no section to go to.
  required final VoidCallback? onJump,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final t = SnacklistColors.of(Theme.of(context).brightness);
    final market = activeMarketColors(context);
    final name = tally.store?.name ?? l10n.noStore;
    List<String> details({bool spoken = false}) => _details(
      context,
      tally.bought,
      tally.open,
      currency,
      allBought: tally.allBought,
      unpriced: unpriced,
      spoken: spoken,
    );
    final shown = details();
    final line = Container(
      constraints: const BoxConstraints(minHeight: HlSize.target),
      padding: const EdgeInsets.symmetric(vertical: HlSpace.s1),
      child: _Line(
        stacks: stacks,
        amountKey: ValueKey('subtotal-amount-${tally.key}'),
        sum: tally.sum,
        currency: currency,
        style: market == null
            ? TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w800,
                color: t.text,
              )
            : MarketType.row.copyWith(color: market.text),
        name: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              name,
              style: market == null
                  ? TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w800,
                      color: t.text,
                    )
                  : MarketType.row.copyWith(color: market.text),
            ),
            if (shown.isNotEmpty)
              Text.rich(
                TextSpan(
                  children: [
                    if (tally.allBought)
                      WidgetSpan(
                        alignment: PlaceholderAlignment.middle,
                        child: Padding(
                          padding: const EdgeInsetsDirectional.only(end: 2),
                          child: Icon(
                            Icons.check,
                            size: 14,
                            color: market?.detail ?? t.textMuted,
                          ),
                        ),
                      ),
                    TextSpan(text: shown.join(' · ')),
                  ],
                ),
                style:
                    (market == null
                            ? const TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w500,
                              )
                            : MarketType.hint)
                        .copyWith(
                          color: market?.detail ?? t.textMuted,
                          fontFeatures: _figures,
                        ),
              ),
          ],
        ),
      ),
    );
    return Semantics(
      key: ValueKey('subtotal-${tally.key}'),
      container: true,
      button: onJump != null,
      label: [
        name,
        ?sumText(context, tally.sum, currency: currency, spoken: true),
        ...details(spoken: true),
      ].join(', '),
      hint: onJump == null ? null : l10n.subtotalsJump,
      onTap: onJump,
      excludeSemantics: true,
      child: onJump == null
          ? line
          : FocusRingInkWell(
              color: market?.focus,
              outline: (rect, outset) => Path()..addRect(rect.inflate(outset)),
              excludeFromSemantics: true,
              onTap: onJump,
              child: line,
            ),
    );
  }
}

class const _TotalLine({
  required final Summary summary,
  required final String currency,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final t = SnacklistColors.of(Theme.of(context).brightness);
    final market = activeMarketColors(context);
    final total = summary.total;
    final title = summary.perStore ? l10n.subtotalsTotal : l10n.tripTotal;
    // TE1 counts a price in another currency as none (TE-Q10).
    final unpriced = summary.pricedOnly
        ? total.unpriced + total.foreign
        : total.unpriced;
    // Without a trip the store lines' „ohne Preis“ (Peter's ST-Q6 answer,
    // job 242), never „offen“ or a zero count; with one „offen“ names the
    // open amount. TE1 drops „mit Preis“: the amount says it (TE-Q5).
    List<String> details({bool spoken = false}) => summary.split
        ? _details(
            context,
            summary.bought,
            summary.open,
            currency,
            allBought: false,
            unpriced: unpriced,
            split: true,
            spoken: spoken,
          )
        : [
            if (total.priced > 0 && !summary.pricedOnly)
              l10n.subtotalsPriced(total.priced),
            if (unpriced > 0) l10n.subtotalsUnpriced(unpriced),
          ];
    return Semantics(
      key: const ValueKey('total-bar'),
      container: true,
      label: [
        title,
        ?sumText(context, total, currency: currency, spoken: true),
        ...details(spoken: true),
      ].join(', '),
      excludeSemantics: true,
      child: Container(
        constraints: const BoxConstraints(minHeight: TotalBar.height),
        padding: const EdgeInsets.symmetric(vertical: HlSpace.s1),
        // The counts under the whole row: at large text the amount would
        // squeeze them into a narrow column.
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            _Line(
              stacks: summary.pricedOnly,
              amountKey: const ValueKey('total-amount'),
              sum: total,
              currency: currency,
              style: market == null
                  ? TextStyle(
                      fontFamily: HlFont.display,
                      fontSize: 24,
                      fontWeight: FontWeight.w800,
                      color: t.text,
                    )
                  : MarketType.item.copyWith(color: market.text),
              marks: market == null
                  ? TextStyle(
                      fontFamily: HlFont.sans,
                      fontSize: 15,
                      color: t.textMuted,
                    )
                  : MarketType.detail.copyWith(color: market.detail),
              name: market == null
                  ? Text(
                      title,
                      style: TextStyle(
                        fontSize: summary.perStore ? 17 : 15,
                        fontWeight: FontWeight.w800,
                        color: t.text,
                      ),
                    )
                  : HlWordWrapText(
                      title,
                      style: MarketType.row.copyWith(color: market.text),
                    ),
            ),
            if (details() case final shown when shown.isNotEmpty)
              Text(
                shown.join(' · '),
                key: const ValueKey('total-counts'),
                style:
                    (market == null
                            ? const TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w500,
                              )
                            : MarketType.hint)
                        .copyWith(
                          color: market?.detail ?? t.textMuted,
                          fontFeatures: _figures,
                        ),
              ),
          ],
        ),
      ),
    );
  }
}
