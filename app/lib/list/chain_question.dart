import 'package:family_groceries/core/pop_if_current.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/list/retailer.dart';
import 'package:material_ui/material_ui.dart';

/// [ChainQuestion]'s question, also announced where it appears without a
/// focus change.
String chainQuestionTitle(
  AppLocalizations l10n,
  String storeName,
  List<Retailer> chains, {
  required bool existing,
}) => switch (chains) {
  [final chain] =>
    existing
        ? l10n.chainQuestionOneExisting(
            storeName,
            chain.name,
            l10n.countryName(chain.country),
          )
        : l10n.chainQuestionOne(chain.name, l10n.countryName(chain.country)),
  _ =>
    existing
        ? l10n.chainQuestionWhichExisting(storeName)
        : l10n.chainQuestionWhich(storeName),
};

/// Asks once whether the store [storeName] is one of [chains] (job 313,
/// SS2 and SS5): „Ist das REWE (Deutschland)?“ with Ja and Nein, or, for a
/// name several chains carry, „Welches Aldi?“ with a button per chain and
/// „Keins davon“. [onAnswer] gets the chain picked, or null for no.
/// [existing] words it for a store the household already has (the list
/// card) rather than one just saved. Bare content: the caller frames it in
/// a card, sheet or dialog.
class const ChainQuestion({
  required final String storeName,
  required final List<Retailer> chains,
  required final bool existing,
  required final ValueChanged<Retailer?> onAnswer,
  final MarketColors? colors,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final text = Theme.of(context).textTheme;
    final t = SnacklistColors.of(Theme.of(context).brightness);
    final c = colors;
    final countries = {for (final chain in chains) chain.country};
    final single = chains.length == 1;
    // Keep an alias in the question. When the two names are identical
    // the country alone distinguishes the suggested chain.
    final sameName =
        c != null &&
        single &&
        storeName.trim().toLowerCase() == chains.first.name.toLowerCase();
    final title = chainQuestionTitle(
      l10n,
      storeName,
      chains,
      existing: existing && !sameName,
    );
    final line = switch (chains) {
      _ when existing => l10n.migrateBody,
      [final chain] when chain.apps.isNotEmpty => l10n.chainQuestionApp(
        chain.apps.first.name,
      ),
      _ => null,
    };
    Widget choice(Key key, String label, Retailer? chain) {
      void pick() => onAnswer(chain);
      if (c != null) {
        return MarketButton(
          key: key,
          colors: c,
          role: chain != null && single
              ? MarketRole.primary
              : MarketRole.secondary,
          label: label,
          onPressed: pick,
        );
      }
      if (chain == null) {
        return TextButton(key: key, onPressed: pick, child: Text(label));
      }
      return single
          ? FilledButton(key: key, onPressed: pick, child: Text(label))
          : OutlinedButton(key: key, onPressed: pick, child: Text(label));
    }

    final buttons = [
      if (single) ...[
        choice(
          const ValueKey('chain-question-yes'),
          l10n.chainQuestionYes,
          chains.first,
        ),
        choice(
          const ValueKey('chain-question-no'),
          existing ? l10n.chainQuestionNo : l10n.chainQuestionKeep,
          null,
        ),
      ] else ...[
        for (final chain in chains)
          choice(
            ValueKey('chain-question-${chain.chain}-${chain.country}'),
            countries.length > 1
                ? l10n.chainWithCountry(
                    chain.name,
                    l10n.countryName(chain.country),
                  )
                : chain.name,
            chain,
          ),
        choice(
          const ValueKey('chain-question-none'),
          l10n.chainQuestionNone,
          null,
        ),
      ],
    ];
    return Column(
      key: const ValueKey('chain-question'),
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        // Its own node: merged into the card's container, the whole card
        // became the header (a banner landmark on the web).
        Semantics(
          container: true,
          header: true,
          child: c == null
              ? Text(title, style: text.titleMedium)
              : HlWordWrapText(
                  title,
                  style: (existing ? MarketType.action : MarketType.section)
                      .copyWith(color: c.text),
                ),
        ),
        if (line != null)
          Padding(
            padding: const EdgeInsets.only(top: HlSpace.s1),
            child: Text(
              line,
              style: c == null
                  ? text.bodyMedium?.copyWith(color: t.textMuted)
                  : (existing ? MarketType.detail : MarketType.body).copyWith(
                      color: c.detail,
                    ),
            ),
          ),
        const SizedBox(height: HlSpace.s3),
        if (c != null && existing && single)
          Row(
            spacing: HlSpace.s3,
            children: [for (final button in buttons) Expanded(child: button)],
          )
        else if (c != null)
          Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: HlSpace.s2,
            children: buttons,
          )
        else
          Wrap(
            spacing: HlSpace.s2,
            runSpacing: HlSpace.s2,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: buttons,
          ),
      ],
    );
  }
}

/// Asks [chains]' question about [store], just saved, in a dialog: an
/// answer goes to [answer] (null: none of them). Closed without one, the
/// store stays unanswered, so the list may ask later.
Future<void> askChain(
  BuildContext context,
  Store store,
  List<Retailer> chains,
  Future<bool> Function(String storeId, Retailer? chain) answer, {
  MarketPalette? palette,
}) async {
  final picked = await showDialog<(Retailer?,)>(
    context: context,
    builder: (context) {
      final c = palette?.of(Theme.of(context).brightness);
      final content = ChainQuestion(
        storeName: store.name,
        chains: chains,
        existing: false,
        colors: c,
        onAnswer: (chain) => popIfCurrent(context, (chain,)),
      );
      const key = ValueKey('chain-question-dialog');
      return c == null
          ? AlertDialog(key: key, scrollable: true, content: content)
          : Dialog(
              key: key,
              insetPadding: const EdgeInsets.all(HlSpace.s4),
              backgroundColor: c.paper,
              elevation: 0,
              shape: RoundedRectangleBorder(
                borderRadius: marketCorners(
                  MarketTokens.round,
                  MarketTokens.tight,
                ),
                side: BorderSide(color: c.boundary),
              ),
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(HlSpace.s5),
                child: content,
              ),
            );
    },
  );
  if (picked case (final chain,)) {
    await answer(store.id, chain);
  }
}
