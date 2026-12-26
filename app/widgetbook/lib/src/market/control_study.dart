import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_confirm.dart';
import 'package:family_groceries/design/market_form.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/market_setup.dart';
import 'package:family_groceries/design/preferences.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/settings/delete_account_dialog.dart';
import 'package:material_ui/material_ui.dart';
import 'package:snacklist_widgetbook/src/market/item_form.dart';

/// One palette per exercise keeps the bilingual light/dark matrix small.
enum MarketExercise(final String title, final MarketPalette palette) {
  decision('Konto · Bestätigung und Fehler', MarketPalette.berry),
  reminders('Mitteilungen · Datenschutz und Wochentag', MarketPalette.pickle),
  sharedItem('Zusagen · Menge und Preis', MarketPalette.lemon),
}

/// A reset discards the entire draft, including focus and any open form.
class const MarketControlStudy({
  required final MarketExercise example,
  super.key,
}) extends StatefulWidget {
  @override
  State<MarketControlStudy> createState() => _MarketControlStudyState();
}

class _MarketControlStudyState() extends State<MarketControlStudy> {
  var _round = 0;

  @override
  Widget build(BuildContext context) {
    final de = Localizations.localeOf(context).languageCode == 'de';
    final example = widget.example;
    final c = example.palette.of(Theme.of(context).brightness);
    final hint = switch (example) {
      MarketExercise.decision =>
        de
            ? 'Beispiel ohne Konto. Der erste Versuch schlägt fehl.'
            : 'No account is connected. The first attempt will fail.',
      MarketExercise.reminders =>
        de
            ? 'Dieses Beispiel verschickt keine Mitteilungen.'
            : 'This example won’t send notifications.',
      MarketExercise.sharedItem =>
        de
            ? 'Tippe zum Zusagen auf den Namen oder bearbeite den Preis.'
            : 'Tap the item to claim it, or tap the price to change it.',
    };
    return MarketSurface(
      palette: example.palette,
      child: Material(
        color: c.paper,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.all(HlSpace.s4),
              child: HlWordWrapText(
                hint,
                style: MarketType.detail.copyWith(color: c.detail),
              ),
            ),
            KeyedSubtree(
              key: ValueKey((example, de, _round)),
              child: switch (example) {
                MarketExercise.decision => const _Decision(),
                MarketExercise.reminders => const _Reminders(),
                MarketExercise.sharedItem => MarketItemForm(
                  palette: example.palette,
                  shared: true,
                ),
              },
            ),
            Padding(
              padding: const EdgeInsets.all(HlSpace.s3),
              child: MarketAction(
                key: const ValueKey('study-reset'),
                icon: Icons.restart_alt,
                label: de ? 'Beispiel zurücksetzen' : 'Reset example',
                onPressed: () => setState(() => _round++),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Exercise the app's confirmation guard and dialog in place. There is no
/// account repository, session, subscription or route to dismiss.
class const _Decision() extends StatefulWidget {
  @override
  State<_Decision> createState() => _DecisionState();
}

class _DecisionState() extends State<_Decision> {
  final _scroll = ScrollController();
  final _message = GlobalKey();
  var _valid = false;
  var _failed = false;
  var _closed = false;

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  void _confirm() {
    if (_failed) {
      setState(() => _closed = true);
      return;
    }
    setState(() => _failed = true);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_message.currentContext case final message?) {
        revealMarketChoice(message);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final c = marketColors(context);
    if (_closed) {
      return MarketMenuRow(
        label: t.localeName.startsWith('de')
            ? 'Beispiel beendet. Es wurde nichts gelöscht.'
            : 'Example closed. Nothing was deleted.',
        icon: Icons.info_outline,
      );
    }
    return PrimaryScrollController(
      controller: _scroll,
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxHeight: 568),
        child: ColoredBox(
          color: c.highlight,
          child: MarketDecision(
            colors: c,
            question: t.accountDeleteTitle,
            destructive: true,
            confirmAfterContent: true,
            confirm: t.accountDeleteConfirm,
            cancel: t.cancel,
            onCancel: () => setState(() => _closed = true),
            onConfirm: _valid ? _confirm : null,
            child: MarketSetupForm(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                mainAxisSize: MainAxisSize.min,
                spacing: HlSpace.s3,
                children: [
                  HlWordWrapText(t.accountDeleteWhat),
                  MarketLabel(
                    label: t.accountDeleteConfirmLabel,
                    child: TextField(
                      key: const ValueKey('study-word'),
                      autofillHints: null,
                      autocorrect: false,
                      enableSuggestions: false,
                      textCapitalization: TextCapitalization.characters,
                      onChanged: (word) =>
                          setState(() => _valid = isDeleteConfirmation(word)),
                    ),
                  ),
                  if (_failed)
                    Semantics(
                      key: _message,
                      liveRegion: true,
                      child: HlWordWrapText(
                        t.accountDeleteOffline,
                        style: TextStyle(color: c.error),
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

/// The privacy switches take effect here immediately. The weekday has a
/// draft and Save. Only its section needs to recover from a failed read.
class const _Reminders() extends StatefulWidget {
  @override
  State<_Reminders> createState() => _RemindersState();
}

class _RemindersState() extends State<_Reminders> {
  var _notify = true;
  var _hideName = false;
  var _loaded = false;
  var _editing = false;
  int? _saved;
  int? _draft;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final c = marketColors(context);
    final de = t.localeName.startsWith('de');
    final days = de
        ? const [
            'Montag',
            'Dienstag',
            'Mittwoch',
            'Donnerstag',
            'Freitag',
            'Samstag',
            'Sonntag',
          ]
        : const [
            'Monday',
            'Tuesday',
            'Wednesday',
            'Thursday',
            'Friday',
            'Saturday',
            'Sunday',
          ];
    String weekday(int day) => days[day - 1];
    if (_editing) {
      return ConstrainedBox(
        constraints: const BoxConstraints(maxHeight: 480),
        child: MarketFormSheet(
          header: MarketFormTitle(t.reminderShoppingDay),
          form: Padding(
            padding: const EdgeInsets.all(HlSpace.s4),
            child: WeekdayChoices(
              keyPrefix: 'study-day',
              short: (day) => weekday(day).substring(0, de ? 2 : 3),
              long: weekday,
              selected: (day) => day == _draft,
              choose: (day) => setState(() => _draft = day),
            ),
          ),
          cancel: MarketButton(
            key: const ValueKey('study-cancel'),
            colors: c,
            role: MarketRole.secondary,
            label: t.cancel,
            onPressed: () => setState(() => _editing = false),
          ),
          done: MarketButton(
            key: const ValueKey('study-save'),
            colors: c,
            label: t.save,
            onPressed: _draft == null
                ? null
                : () => setState(() {
                    _saved = _draft;
                    _editing = false;
                  }),
          ),
        ),
      );
    }
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        MarketSectionTitle(t.settingsPush),
        PreferenceGroup(
          children: [
            preferenceSwitch(
              context,
              key: const ValueKey('study-notify'),
              title: t.pushHouseholdAdd,
              hint: t.pushHouseholdAddHint,
              value: _notify,
              onChanged: (on) => setState(() => _notify = on),
            ),
            preferenceSwitch(
              context,
              key: const ValueKey('study-hide-name'),
              title: t.pushNameHidden,
              value: _hideName,
              onChanged: (hide) => setState(() => _hideName = hide),
            ),
          ],
        ),
        MarketSectionTitle(t.remindersTitle),
        if (_loaded)
          MarketMenuRow(
            key: const ValueKey('study-reminder'),
            label: t.reminderShoppingDay,
            detail: switch (_saved) {
              final day? => weekday(day),
              null => t.remindersEmpty,
            },
            icon: Icons.today_outlined,
            chevron: true,
            onTap: () => setState(() {
              _draft = _saved;
              _editing = true;
            }),
          )
        else
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: HlSpace.s5),
            child: MarketRetryLine(
              message: t.feedbackLoadFailed,
              retryKey: const ValueKey('study-retry'),
              retry: () => setState(() => _loaded = true),
            ),
          ),
      ],
    );
  }
}
