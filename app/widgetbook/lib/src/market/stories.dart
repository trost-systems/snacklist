import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';
import 'package:snacklist_widgetbook/src/interaction.dart';
import 'package:snacklist_widgetbook/src/market/access.dart';
import 'package:snacklist_widgetbook/src/market/control_study.dart';
import 'package:snacklist_widgetbook/src/market/editor.dart';
import 'package:snacklist_widgetbook/src/market/entry.dart';
import 'package:snacklist_widgetbook/src/market/feedback.dart';
import 'package:snacklist_widgetbook/src/market/first.dart';
import 'package:snacklist_widgetbook/src/market/item_form.dart';
import 'package:snacklist_widgetbook/src/market/navigation.dart';
import 'package:snacklist_widgetbook/src/market/palette.g.dart';
import 'package:snacklist_widgetbook/src/market/selection.dart';
import 'package:snacklist_widgetbook/src/market/selection_study.dart';
import 'package:snacklist_widgetbook/src/market/sharing.dart';
import 'package:snacklist_widgetbook/src/market/stores.dart';
import 'package:snacklist_widgetbook/src/market/type_study.dart';
import 'package:snacklist_widgetbook/src/story.dart';

String _label(MarketDepth depth) =>
    depth == MarketDepth.primary ? 'A · Primary' : 'B · All';

String _selection(SelectionFill fill) =>
    fill == SelectionFill.ink ? 'A · Ink' : 'B · Colour';

/// The real form comes first. Retain the earlier comparisons below it.
final marketComponents = [
  for (final palette in MarketPalette.values)
    component('Studio/Market', palette.label, [
      for (final lang in ['de', 'en'])
        plain(
          'Artikel bearbeiten · $lang',
          (context) => Localizations.override(
            context: context,
            locale: Locale(lang),
            child: _Frame(child: MarketItemForm(palette: palette)),
          ),
        ),
      for (final lang in ['de', 'en'])
        plain(
          'Produktfoto · $lang',
          (context) => Localizations.override(
            context: context,
            locale: Locale(lang),
            child: _Frame(child: MarketItemForm(palette: palette, photo: true)),
          ),
        ),
      for (final lang in ['de', 'en'])
        plain(
          'Rückmeldungen · $lang',
          (context) => Localizations.override(
            context: context,
            locale: Locale(lang),
            child: _Frame(child: MarketFeedbackStudy(palette: palette)),
          ),
        ),
      for (final lang in ['de', 'en'])
        plain(
          'Listen teilen · $lang',
          (context) => Localizations.override(
            context: context,
            locale: Locale(lang),
            child: _Frame(child: MarketSharingStudy(palette: palette)),
          ),
        ),
      for (final lang in ['de', 'en'])
        plain(
          'Läden sortieren · $lang',
          (context) => Localizations.override(
            context: context,
            locale: Locale(lang),
            child: _Frame(
              child: SizedBox(
                height: 699,
                child: MarketStoresStudy(palette: palette),
              ),
            ),
          ),
        ),
      for (final lang in ['de', 'en'])
        plain(
          'Listenzugriff · $lang',
          (context) => Localizations.override(
            context: context,
            locale: Locale(lang),
            child: _Frame(
              child: SizedBox(
                height: 699,
                child: MarketAccessStudy(palette: palette),
              ),
            ),
          ),
        ),
      for (final lang in ['de', 'en'])
        plain(
          'Erster Artikel · $lang',
          (context) => Localizations.override(
            context: context,
            locale: Locale(lang),
            child: _Frame(child: MarketFirstStudy(palette: palette)),
          ),
        ),
      for (final depth in MarketDepth.values)
        for (final lang in ['de', 'en'])
          plain(
            '${_label(depth)} · $lang',
            (context) => Localizations.override(
              context: context,
              locale: Locale(lang),
              child: _Frame(
                child: MarketEditor(palette: palette, depth: depth),
              ),
            ),
          ),
      plain(
        'Fehler und Wiederholung',
        (context) => _Frame(
          child: MarketEditor(
            palette: palette,
            depth: MarketDepth.primary,
            failFirst: true,
          ),
        ),
      ),
      plain('Aktionen', (context) => _Frame(child: _Actions(palette))),
      for (final lang in ['de', 'en'])
        plain(
          'Schrift · $lang',
          (context) => Localizations.override(
            context: context,
            locale: Locale(lang),
            child: _Frame(child: MarketTypeStudy(palette: palette)),
          ),
        ),
      for (final fill in SelectionFill.values)
        for (final lang in ['de', 'en'])
          plain(
            'Auswahl · ${_selection(fill)} · $lang',
            (context) => Localizations.override(
              context: context,
              locale: Locale(lang),
              child: _Frame(
                child: MarketSelectionStudy(palette: palette, fill: fill),
              ),
            ),
          ),
      plain(
        'Auswahl · Deaktiviert',
        (context) => _Frame(
          child: MarketSelectionStudy(
            palette: palette,
            fill: SelectionFill.colour,
            disabled: true,
          ),
        ),
      ),
      for (final history in [false, true])
        for (final lang in ['de', 'en'])
          plain(
            'Navigation${history ? ' · Verlauf' : ''} · $lang',
            (context) => Localizations.override(
              context: context,
              locale: Locale(lang),
              child: _Frame(
                child: MarketNavigationStudy(
                  palette: palette,
                  history: history,
                ),
              ),
            ),
          ),
      for (final language in ['en', 'de'])
        plain(
          'Quick Add · Mobile · $language',
          (context) => Localizations.override(
            context: context,
            locale: Locale(language),
            child: _Frame(child: MarketEntryStudy(palette: palette)),
          ),
        ),
      // Retain the earlier label comparison.
      for (final style in EntryStyle.values)
        for (final language in ['en', 'de'])
          plain(
            'Quick Add · ${style.name} · $language',
            (context) => Localizations.override(
              context: context,
              locale: Locale(language),
              child: _Frame(
                child: MarketEntryStudy(palette: palette, comparison: style),
              ),
            ),
          ),
    ]),
  component('Studio/Market', 'Interaktive Bausteine', [
    for (final example in MarketExercise.values)
      for (final lang in ['de', 'en'])
        plain(
          '${example.title} · $lang',
          (context) => Localizations.override(
            context: context,
            locale: Locale(lang),
            child: _Frame(child: MarketControlStudy(example: example)),
          ),
        ),
  ]),
];

class const _Frame({required final Widget child}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) =>
      SingleChildScrollView(child: SizedBox(width: 358, child: child));
}

/// Pointer and focus states use the button from the editor.
class const _Actions(final MarketPalette palette) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final c = palette.of(Theme.of(context).brightness);
    return ColoredBox(
      color: c.paper,
      child: Padding(
        padding: const EdgeInsets.all(HlSpace.s4),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          spacing: HlSpace.s4,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            for (final interaction in Interaction.values)
              InteractionDriver(
                interaction: interaction,
                child: MarketButton(
                  colors: c,
                  label: switch (interaction) {
                    Interaction.rest => t.done,
                    Interaction.hover => t.switcherInvite,
                    Interaction.focused => t.inviteStepFlat,
                    Interaction.pressed => t.storeAdd,
                  },
                  onPressed: () {},
                ),
              ),
            MarketButton(colors: c, label: t.save, onPressed: null),
            MarketButton(
              colors: c,
              label: t.save,
              busyLabel: 'Wird gespeichert',
              onPressed: null,
            ),
            MarketButton(
              colors: c,
              role: MarketRole.secondary,
              label: t.cancel,
              onPressed: () {},
            ),
            MarketButton(
              colors: c,
              role: MarketRole.destructive,
              label: t.accountDelete,
              onPressed: () {},
            ),
          ],
        ),
      ),
    );
  }
}
