import 'dart:async';

import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/core/guides.dart';
import 'package:family_groceries/core/legal_links.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/design/inline_link.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_setup.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// Asked once per install, right after the first sign-in and before
/// onboarding or the list: may Snacklist send usage data and error reports?
/// Both answers are one tap and equally prominent; the router moves on as
/// soon as one is stored. Peter approved the wording on 2026-10-30.
class const AnalyticsConsentScreen({super.key}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final palette = MarketPreference.previewOf(context);
    final signOut = IconButton(
      tooltip: l10n.signOut,
      icon: const Icon(Icons.logout),
      onPressed: () => unawaited(context.read<SessionCubit>().signOut()),
    );
    // Keep both equally weighted answers on the same scroll path as the
    // approved text. Pinning them broke focus on the next web page (19.20).
    final body = Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 420),
        child: ListView(
          key: const ValueKey('analytics-consent'),
          padding: const EdgeInsets.all(HlSpace.s5),
          shrinkWrap: true,
          children: const [ConsentQuestion()],
        ),
      ),
    );
    if (palette != null) {
      return MarketSetupPage(
        palette: palette,
        title: l10n.analyticsSection,
        actions: [signOut],
        body: SafeArea(top: false, child: body),
      );
    }
    return Scaffold(
      // Screen readers start on the title rather than the sign-out action.
      appBar: AppBar(title: Text(l10n.analyticsSection), actions: [signOut]),
      body: body,
    );
  }
}

/// The question as a sheet, for switching analytics on under Mehr (Legal
/// N-298): true only after „Erlauben“; „Nicht erlauben“ or closing the sheet is
/// false and decides nothing.
Future<bool> askAnalyticsConsent(BuildContext context) async =>
    await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      useRootNavigator: true,
      showDragHandle: true,
      builder: (context) => SafeArea(
        child: Scrollbar(
          thumbVisibility: activeMarketColors(context) != null,
          child: SingleChildScrollView(
            primary: true,
            key: const ValueKey('analytics-consent-sheet'),
            padding: const EdgeInsets.fromLTRB(24, 0, 24, 24),
            child: ConsentQuestion(
              onAnswer: (granted) => Navigator.pop(context, granted),
            ),
          ),
        ),
      ),
    ) ??
    false;

/// The question itself, the same words on the consent screen, as the guided
/// start's first step (job 168b) and in [askAnalyticsConsent]: icon, title,
/// text with the privacy link, and both answers, equally prominent. Without
/// [onAnswer] an answer is the decision.
class const ConsentQuestion({super.key, final ValueChanged<bool>? onAnswer})
    extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final c = activeMarketColors(context);
    void answer(bool granted) => switch (onAnswer) {
      final onAnswer? => onAnswer(granted),
      null => unawaited(context.read<Analytics>().decide(granted: granted)),
    };
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (c == null) ...[
          Icon(
            Icons.query_stats_outlined,
            size: 48,
            color: theme.colorScheme.primary,
          ),
          const SizedBox(height: 16),
        ],
        // Own nodes: one list item on its own, the web merged the title and
        // the text into one block that screen readers read at once.
        Semantics(
          container: true,
          header: true,
          child: c != null
              ? HlWordWrapText(
                  l10n.analyticsConsentTitle,
                  style:
                      (MarketSign.compact(context)
                              ? MarketType.row
                              : MarketType.sheet)
                          .copyWith(color: c.text),
                  textAlign: MarketSign.compact(context)
                      ? TextAlign.start
                      : TextAlign.center,
                )
              : Text(
                  l10n.analyticsConsentTitle,
                  style: theme.textTheme.headlineSmall,
                  textAlign: TextAlign.center,
                ),
        ),
        const SizedBox(height: 16),
        Semantics(
          container: true,
          // The paragraph's own semantics drop out of the web tree once the
          // text is this long, so the approved words are the node's name.
          // The link stays a child and is still a link.
          label:
              '${l10n.analyticsConsentBody} '
              '${l10n.analyticsConsentPrivacyLink}.',
          child: Text.rich(
            TextSpan(
              children: [
                TextSpan(text: '${l10n.analyticsConsentBody} '),
                WidgetSpan(
                  alignment: PlaceholderAlignment.baseline,
                  baseline: TextBaseline.alphabetic,
                  child: LegalLink(
                    key: const ValueKey('analytics-consent-privacy'),
                    url: privacyPolicyUrl(
                      Localizations.localeOf(context).languageCode,
                    ),
                    builder: (context, open) => InlineLink(
                      text: l10n.analyticsConsentPrivacyLink,
                      onTap: open,
                      color: c?.focus,
                      style: TextStyle(
                        color: theme.colorScheme.primary,
                        decoration: TextDecoration.underline,
                      ),
                    ),
                  ),
                ),
                const TextSpan(text: '.'),
              ],
            ),
          ),
        ),
        const SizedBox(height: 24),
        Builder(
          builder: (context) {
            final style = c == null ? null : marketSetupControl(context, c);
            final decline = FilledButton.tonal(
              style: style,
              key: const ValueKey('analytics-consent-decline'),
              onPressed: () => answer(false),
              child: Text(l10n.analyticsDecline),
            );
            final accept = FilledButton.tonal(
              style: style,
              key: const ValueKey('analytics-consent-accept'),
              onPressed: () => answer(true),
              child: Text(l10n.analyticsAccept),
            );
            final width = MediaQuery.sizeOf(context).width;
            if (c == null
                ? width < 400
                : width < 320 || MarketSign.compact(context)) {
              return Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  decline,
                  const SizedBox(height: HlSpace.s3),
                  accept,
                ],
              );
            }
            final row = Row(
              crossAxisAlignment: c == null
                  ? CrossAxisAlignment.center
                  : CrossAxisAlignment.stretch,
              children: [
                Expanded(child: decline),
                const SizedBox(width: HlSpace.s3),
                Expanded(child: accept),
              ],
            );
            return c == null ? row : IntrinsicHeight(child: row);
          },
        ),
      ],
    );
  }
}
