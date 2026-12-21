import 'dart:async';

import 'package:family_groceries/core/environment.dart';
import 'package:family_groceries/core/legal_links.dart';
import 'package:family_groceries/core/notices.dart';
import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/inline_link.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_confirm.dart';
import 'package:family_groceries/design/market_setup.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/purchases/premium_server.dart';
import 'package:family_groceries/purchases/store_prices.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// Opens where the yearly plan is managed and cancelled (H-83): StoreKit's
/// own sheet on iOS, else Apple's page; Google Play's page for the plan on
/// Android. Snacklist itself never cancels or refunds it.
Future<void> openManageSubscriptions(BuildContext context) async {
  final reader = context.read<StorePriceReader>();
  if (await reader.manageSubscriptions()) {
    return;
  }
  await openLegalPage(switch (defaultTargetPlatform) {
    TargetPlatform.android => googleSubscriptionUrl,
    _ => appleSubscriptionsUrl,
  });
}

/// [text] with its one `[label]` part as a link that calls [onTap]; the
/// brackets are not shown. Legal Review's strings mark the link this way,
/// so the sentence stays word for word. Market provides a keyboard stop for
/// the link and leaves the rest of the sentence as non-interactive text.
class const LinkedText(
  final String text, {
  required final VoidCallback onTap,
  super.key,
}) extends StatefulWidget {
  @override
  State<LinkedText> createState() => _LinkedTextState();
}

class _LinkedTextState() extends State<LinkedText> {
  late final _tap = TapGestureRecognizer()..onTap = () => widget.onTap();

  @override
  void dispose() {
    _tap.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final match = RegExp(r'\[([^\]]+)\]').firstMatch(widget.text);
    if (match == null) {
      return Text(widget.text);
    }
    final theme = Theme.of(context);
    final market = activeMarketColors(context);
    return Text.rich(
      TextSpan(
        children: [
          TextSpan(text: widget.text.substring(0, match.start)),
          if (market != null)
            WidgetSpan(
              alignment: PlaceholderAlignment.middle,
              child: InlineLink(
                text: match.group(1)!,
                color: market.focus,
                onTap: widget.onTap,
                style: MarketType.body.copyWith(
                  color: market.text,
                  decoration: TextDecoration.underline,
                ),
              ),
            )
          else
            TextSpan(
              text: match.group(1),
              recognizer: _tap,
              style: TextStyle(
                color: theme.colorScheme.primary,
                decoration: TextDecoration.underline,
              ),
            ),
          TextSpan(text: widget.text.substring(match.end)),
        ],
      ),
    );
  }
}

/// Before Lifetime while a yearly plan is still billed (H-84): it keeps
/// running and being billed, and only its subscriber can cancel it. True
/// when the user still wants to buy; RevenueCat starts only after that
/// (H-67).
Future<bool> confirmLifetimeWhileYearly(
  BuildContext context, {
  required bool subscriber,
}) async {
  final l10n = AppLocalizations.of(context);
  final buy = await showDialog<bool>(
    context: context,
    builder: (dialog) {
      final warning = LinkedText(
        subscriber
            ? l10n.premiumLifetimeWhileYearlySubscriber
            : l10n.premiumLifetimeWhileYearly,
        key: const ValueKey('premium-lifetime-warning-manage'),
        onTap: () => unawaited(openManageSubscriptions(dialog)),
      );
      const key = ValueKey('premium-lifetime-warning');
      const cancel = ValueKey('premium-lifetime-warning-cancel');
      const buy = ValueKey('premium-lifetime-warning-buy');
      void close() => Navigator.of(dialog).pop(false);
      void confirm() => Navigator.of(dialog).pop(true);
      if (activeMarketColors(dialog) case final c?) {
        return MarketDecision(
          key: key,
          colors: c,
          question: l10n.premiumBillingTitle,
          confirm: l10n.premiumBuyAnyway,
          confirmKey: buy,
          confirmAfterContent: true,
          onConfirm: confirm,
          cancel: l10n.cancel,
          cancelKey: cancel,
          onCancel: close,
          child: warning,
        );
      }
      return AlertDialog(
        key: key,
        content: warning,
        actions: [
          TextButton(key: cancel, onPressed: close, child: Text(l10n.cancel)),
          FilledButton(
            key: buy,
            onPressed: confirm,
            child: Text(l10n.premiumBuyAnyway),
          ),
        ],
      );
    },
  );
  return buy ?? false;
}

/// Before deleting the account ([account]) or leaving, deleting or
/// archiving the household (H-85): a yearly plan keeps being billed, and
/// none of these cancels it. The subscriber is told so, with the store's
/// manage page; other members of a household with such a plan get the
/// short line. True to go on. Nothing to say, or the server can't be asked:
/// true, the flow goes on as before.
///
/// [household]: the one being left (job 169b); null asks about the default.
Future<bool> confirmBillingContinues(
  BuildContext context, {
  required bool account,
  String? household,
}) async {
  final l10n = AppLocalizations.of(context);
  final MyYearlyPlan mine;
  try {
    mine = await context.read<PremiumServer>().myYearlyPlan(
      household: household,
    );
  } on Object {
    return true;
  }
  final subscriber =
      (mine.subscriber && mine.renewing) || (account && mine.elsewhere);
  // The server's answer, not the rows on this phone: a plan bought a moment
  // ago may not have reached them yet.
  if ((!subscriber && !mine.householdBilled) || !context.mounted) {
    return true;
  }
  final goOn = await showDialog<bool>(
    context: context,
    builder: (dialog) {
      final key = ValueKey(
        subscriber ? 'premium-billing-continues' : 'premium-billing-other',
      );
      final content = Text(
        subscriber
            ? l10n.premiumBillingContinues
            : l10n.premiumBillingContinuesOther,
      );
      final cancel = ValueKey(
        subscriber ? 'premium-billing-manage' : 'premium-billing-cancel',
      );
      final label = subscriber ? l10n.premiumManageSubscription : l10n.cancel;
      const proceed = ValueKey('premium-billing-continue');
      void stop() {
        Navigator.of(dialog).pop(false);
        if (subscriber) {
          unawaited(openManageSubscriptions(context));
        }
      }

      void confirm() => Navigator.of(dialog).pop(true);
      if (activeMarketColors(dialog) case final c?) {
        return MarketDecision(
          key: key,
          colors: c,
          question: l10n.premiumBillingTitle,
          confirm: l10n.premiumContinueAnyway,
          confirmKey: proceed,
          confirmAfterContent: true,
          onConfirm: confirm,
          cancel: label,
          cancelKey: cancel,
          onCancel: stop,
          child: content,
        );
      }
      return AlertDialog(
        key: key,
        content: content,
        actions: [
          TextButton(key: cancel, onPressed: stop, child: Text(label)),
          FilledButton(
            key: proceed,
            onPressed: confirm,
            child: Text(l10n.premiumContinueAnyway),
          ),
        ],
      );
    },
  );
  return goOn ?? false;
}

Future<void> showYearlyDetails(BuildContext context, String price) {
  final l10n = AppLocalizations.of(context);
  return _details(
    context,
    l10n.premiumBillingTitle,
    Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(price, style: Theme.of(context).textTheme.titleMedium),
        const SizedBox(height: 8),
        Text(l10n.premiumYearlyTerms),
      ],
    ),
  );
}

Future<void> _details(BuildContext context, String title, Widget body) {
  final palette = MarketScope.maybeOf(context);
  final market = activeMarketColors(context);
  return showDialog<void>(
    context: context,
    builder: (context) {
      final dialog = AlertDialog(
        scrollable: true,
        backgroundColor: market?.paper,
        shape: market == null
            ? null
            : RoundedRectangleBorder(
                side: BorderSide(color: market.text, width: HlBorder.width),
                borderRadius: marketCorners(
                  MarketTokens.round,
                  MarketTokens.tight,
                ),
              ),
        insetPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 20),
        title: Text(title, style: Theme.of(context).textTheme.titleMedium),
        content: body,
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: Text(AppLocalizations.of(context).done),
          ),
        ],
      );
      return palette == null
          ? dialog
          : MarketSurface(
              palette: palette,
              child: MarketSetupForm(child: dialog),
            );
    },
  );
}

/// Only a public endpoint goes into the clipboard, never a token or list.
Future<void> showPremiumHelp(BuildContext context, {required bool api}) {
  final l10n = AppLocalizations.of(context);
  final prompt = l10n.premiumPrompt(Environment.mcpUrl);
  return _details(
    context,
    l10n.premiumCheckTitle,
    Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(l10n.premiumCheckBody),
        const SizedBox(height: 12),
        SelectableText(prompt),
        const SizedBox(height: 12),
        setupAction(
          key: const ValueKey('premium-copy'),
          onPressed: () async {
            final notices = Notices.of(context);
            try {
              await Clipboard.setData(ClipboardData(text: prompt));
              notices.showSnackBar(SnackBar(content: Text(l10n.premiumCopied)));
            } on PlatformException {
              notices.showSnackBar(
                SnackBar(content: Text(l10n.premiumCopyFailed)),
              );
            }
          },
          label: l10n.premiumCopy,
        ),
        const SizedBox(height: 16),
        Text(l10n.premiumWho, style: Theme.of(context).textTheme.titleMedium),
        Text(l10n.premiumHousehold, key: const ValueKey('premium-household')),
        if (api)
          FocusRingTile(
            child: ExpansionTile(
              key: const ValueKey('premium-api'),
              tilePadding: EdgeInsets.zero,
              title: Text(l10n.premiumMore),
              children: [Text(l10n.premiumBenefitApi)],
            ),
          ),
      ],
    ),
  );
}
