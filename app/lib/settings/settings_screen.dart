import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/language.dart';
import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/group_card.dart';
import 'package:family_groceries/design/hex_radio.dart';
import 'package:family_groceries/design/hex_segmented.dart';
import 'package:family_groceries/design/hex_switch.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/market_selection.dart';
import 'package:family_groceries/design/section_label.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/feedback/shake.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/settings/market_picker.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

/// More's Einstellungen (`/more/settings`): the theme as one segmented
/// control, System, Hell or Dunkel; the language, a row that opens
/// [LanguageScreen]; on phones with the `feedback-fb2` flag, whether a
/// shake opens feedback (job 267). All are kept on the device and apply at
/// once. The push switches have their own page since job 463
/// (`NotificationsPage`).
class const SettingsScreen({
  super.key,

  /// The shell's trip detection section (job 352); none without it.
  final Widget? tripDetection,
}) extends StatelessWidget {
  /// A section overline over its group, at the group's inset.
  static const _labelPadding = EdgeInsets.fromLTRB(20, HlSpace.s5, 20, 0);

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = context.watch<ThemeCubit>();
    final t = SnacklistColors.of(Theme.of(context).brightness);
    final shake = context.watch<ShakeSetting?>();
    final fb2 = context.select<Flags?, bool>(
      (flags) => flags?.isOn(feedbackFb2Flag) ?? false,
    );
    final c = activeMarketColors(context);
    final languageLabel = switch (context.watch<LanguageCubit>().state) {
      final picked? => picked.nativeName,
      null => l10n.languageSystemPicked(deviceLanguage(context).nativeName),
    };
    final appearance = HexSegmented<ThemeMode>(
      colors: c,
      key: const ValueKey('theme-mode'),
      label: l10n.appearance,
      stackWhenTight: true,
      value: theme.state,
      onChanged: theme.pick,
      segments: [
        HexSegment(
          key: const ValueKey('theme-system'),
          value: ThemeMode.system,
          label: l10n.themeSystem,
          icon: Icons.brightness_auto_outlined,
        ),
        HexSegment(
          key: const ValueKey('theme-light'),
          value: ThemeMode.light,
          label: l10n.themeLight,
          icon: Icons.light_mode_outlined,
        ),
        HexSegment(
          key: const ValueKey('theme-dark'),
          value: ThemeMode.dark,
          label: l10n.themeDark,
          icon: Icons.dark_mode_outlined,
        ),
      ],
    );
    return ListView(
      key: const ValueKey('settings-screen'),
      padding: EdgeInsets.only(
        bottom: HlSpace.s5 + MediaQuery.paddingOf(context).bottom,
      ),
      children: [
        if (c != null) ...[
          MarketSectionTitle(l10n.appearance),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: HlSpace.s4),
            child: appearance,
          ),
        ] else ...[
          HlSectionLabel(l10n.appearance, padding: _labelPadding),
          HlGroup(
            top: HlSpace.s2,
            children: [
              Padding(
                padding: const EdgeInsets.all(HlSpace.s3),
                child: appearance,
              ),
            ],
          ),
        ],
        if (context.select<Flags?, bool>(marketEnabled)) ...[
          if (c != null)
            MarketSectionTitle(l10n.marketTheme)
          else
            HlSectionLabel(l10n.marketTheme, padding: _labelPadding),
          const MarketThemePicker(),
        ],
        if (c != null)
          Padding(
            padding: const EdgeInsets.only(top: HlSpace.s3),
            child: MarketMenuRow(
              key: const ValueKey('settings-language'),
              icon: Icons.language,
              label: l10n.language,
              detail: languageLabel,
              chevron: true,
              onTap: () => context.go(languagePath),
            ),
          )
        else ...[
          HlSectionLabel(l10n.language, padding: _labelPadding),
          HlGroup(
            top: HlSpace.s2,
            children: [
              FocusRingTile(
                key: const ValueKey('settings-language'),
                child: ListTile(
                  minTileHeight: 56,
                  contentPadding: const EdgeInsets.symmetric(
                    horizontal: HlSpace.s3,
                  ),
                  leading: HlRowHex(Icons.language, face: t.surfaceSunken),
                  title: HlWordWrapText(l10n.language),
                  subtitle: HlWordWrapText(languageLabel),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => context.go(languagePath),
                ),
              ),
            ],
          ),
        ],
        ?tripDetection,
        if (shake != null && fb2 && shakeHere) ...[
          if (c != null)
            MarketPreferenceToggle(
              controlKey: const ValueKey('settings-shake'),
              section: l10n.settingsFeedback,
              label: l10n.shakeToFeedback,
              detail: l10n.shakeToFeedbackHint,
              value: shake.state,
              onChanged: (on) => shake.set(on: on),
            )
          else ...[
            HlSectionLabel(l10n.settingsFeedback, padding: _labelPadding),
            HlGroup(
              top: HlSpace.s2,
              children: [
                HexSwitchTile(
                  key: const ValueKey('settings-shake'),
                  leading: HlRowHex(Icons.vibration, face: t.surfaceSunken),
                  title: HlWordWrapText(l10n.shakeToFeedback),
                  subtitle: HlWordWrapText(l10n.shakeToFeedbackHint),
                  isThreeLine: true,
                  value: shake.state,
                  onChanged: (on) => shake.set(on: on),
                ),
              ],
            ),
          ],
        ],
      ],
    );
  }
}

/// The language list (`/more/settings/language`): the device's language
/// first, then every language the app speaks, each in its own name. A list
/// page rather than a dropdown or segments: it takes any number of
/// languages, shows the pick and what the device gives at a glance, and
/// reads well to a screen reader (DECISIONS 29e).
class const LanguageScreen({super.key}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final c = activeMarketColors(context);
    Widget option(AppLanguage? language) {
      final key = ValueKey('language-${language?.code ?? 'system'}');
      final label = language?.nativeName ?? l10n.languageSystem;
      final hint = language == null
          ? l10n.languageSystemNow(deviceLanguage(context).nativeName)
          : null;
      if (c != null) {
        return MarketRadioRow<AppLanguage?>(
          key: key,
          colors: c,
          label: label,
          value: language,
          subtitle: hint == null ? null : HlWordWrapText(hint),
        );
      }
      return HexRadioTile<AppLanguage?>(
        key: key,
        value: language,
        title: HlWordWrapText(label),
        subtitle: hint == null ? null : HlWordWrapText(hint),
      );
    }

    return RadioGroup<AppLanguage?>(
      groupValue: context.watch<LanguageCubit>().state,
      onChanged: (language) => context.read<LanguageCubit>().pick(language),
      child: ListView(
        key: const ValueKey('language-screen'),
        padding: EdgeInsets.fromLTRB(
          c == null ? 0 : HlSpace.s3,
          HlSpace.s2,
          c == null ? 0 : HlSpace.s3,
          HlSpace.s2 + MediaQuery.paddingOf(context).bottom,
        ),
        children: [
          option(null),
          const Divider(indent: 16, endIndent: 16),
          for (final language in AppLanguage.values) option(language),
        ],
      ),
    );
  }
}

/// The language the app speaks when it follows the device.
AppLanguage deviceLanguage(BuildContext context) => AppLanguage.byCode(
  resolveLocale(View.of(context).platformDispatcher.locales, null).languageCode,
)!;
