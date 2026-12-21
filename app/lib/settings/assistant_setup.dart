import 'dart:async';

import 'package:family_groceries/core/copy_feedback.dart';
import 'package:family_groceries/core/environment.dart';
import 'package:family_groceries/core/legal_links.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_setup.dart';
import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/settings/chatgpt_listing.dart';
import 'package:material_ui/material_ui.dart';

/// A handoff to the assistant's own connection flow. Neither opening the
/// directory nor copying the public address grants access to any list.
class const AssistantSetupPage({
  required final MarketPalette palette,
  required final VoidCallback onFinish,
  final bool fromSettings = false,
  final bool showListing = chatgptBrandLive,
  super.key,
}) extends StatefulWidget {
  @override
  State<AssistantSetupPage> createState() => _AssistantSetupPageState();
}

class _AssistantSetupPageState() extends State<AssistantSetupPage> {
  var _other = false;

  void _back() {
    if (_other) {
      setState(() => _other = false);
    } else {
      widget.onFinish();
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final manual = _other || !widget.showListing;
    return PopScope(
      canPop: widget.fromSettings && !_other,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) {
          _back();
        }
      },
      child: MarketSetupPage(
        palette: widget.palette,
        title: manual ? t.agentManual : t.premiumTitle,
        onBack: _back,
        body: HlFadeSwitch(
          fadeInOnly: true,
          waitForEntry: true,
          child: Builder(
            key: ValueKey(manual),
            builder: (context) => _content(context, manual: manual),
          ),
        ),
      ),
    );
  }

  Widget _content(BuildContext context, {required bool manual}) {
    final c = marketColors(context);
    final t = AppLocalizations.of(context);
    final height = MediaQuery.sizeOf(context).height;
    final compact = marketScrollsLegal(context) || height < 720;
    final actions = Padding(
      padding: const EdgeInsets.symmetric(
        horizontal: HlSpace.s4,
        vertical: HlSpace.s2,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (manual) ...[
            MarketButton(
              key: const ValueKey('assistant-copy'),
              colors: c,
              label: t.agentCopyAddress,
              onPressed: () => unawaited(
                copyWithNotice(
                  context,
                  Environment.mcpUrl,
                  failure: AppLocalizations.of(context).agentCopyFailed,
                ),
              ),
            ),
            if (!widget.fromSettings)
              TextButton(
                onPressed: widget.onFinish,
                child: Text(t.agentBackToList),
              ),
          ] else ...[
            LegalLink(
              url: Uri.parse(chatgptListingUrl),
              builder: (context, open) => MarketButton(
                key: const ValueKey('assistant-open'),
                colors: c,
                label: t.agentOpen(t.accessChatGptLink),
                onPressed: open,
              ),
            ),
            TextButton(
              key: const ValueKey('assistant-other'),
              onPressed: () => setState(() => _other = true),
              child: HlWordWrapText(t.agentOther, textAlign: TextAlign.center),
            ),
          ],
        ],
      ),
    );
    return SafeArea(
      top: false,
      child: Align(
        alignment: Alignment.topCenter,
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 480),
          child: Column(
            children: [
              Expanded(
                child: SingleChildScrollView(
                  primary: false,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Padding(
                        padding: const EdgeInsets.all(HlSpace.s5),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            if (!compact) ...[
                              const AssistantConnectionArt(),
                              const SizedBox(height: HlSpace.s3),
                            ],
                            if (!manual)
                              Row(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  Icon(
                                    Icons.check_circle_rounded,
                                    color: c.success,
                                    size: 18,
                                  ),
                                  const SizedBox(width: HlSpace.s1),
                                  Flexible(
                                    child: Text(
                                      t.agentActive,
                                      style: MarketType.row.copyWith(
                                        color: c.success,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            // On a short screen the manual instructions
                            // already say where to find Snacklist. Keep the
                            // address and its copy action together.
                            if (!manual || !compact) ...[
                              const SizedBox(height: HlSpace.s2),
                              Semantics(
                                header: true,
                                child: HlWordWrapText(
                                  manual
                                      ? t.agentStartTitle
                                      : t.agentSetupTitle,
                                  style: MarketType.cover.copyWith(
                                    color: c.text,
                                  ),
                                  textAlign: TextAlign.center,
                                ),
                              ),
                              const SizedBox(height: HlSpace.s5),
                            ],
                            if (manual) ...[
                              Text(
                                t.agentDirectory,
                                style: MarketType.body.copyWith(color: c.text),
                              ),
                              const SizedBox(height: HlSpace.s3),
                              DecoratedBox(
                                decoration: BoxDecoration(
                                  color: c.field,
                                  borderRadius: BorderRadius.circular(
                                    MarketTokens.smallRound,
                                  ),
                                  border: Border.all(color: c.divider),
                                ),
                                child: Padding(
                                  padding: const EdgeInsets.all(HlSpace.s3),
                                  child: SelectionArea(
                                    child: Text(
                                      Environment.mcpUrl,
                                      style: MarketType.row.copyWith(
                                        color: c.text,
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                              const SizedBox(height: HlSpace.s3),
                              Text(
                                t.agentDirectoryHelp,
                                style: MarketType.detail.copyWith(
                                  color: c.detail,
                                ),
                              ),
                            ] else ...[
                              _step(c, 1, t.agentStartTitle, t.agentStartBody),
                              const SizedBox(height: HlSpace.s4),
                              _step(
                                c,
                                2,
                                t.agentChooseTitle,
                                t.agentChooseBody,
                              ),
                            ],
                          ],
                        ),
                      ),
                      if (compact) actions,
                    ],
                  ),
                ),
              ),
              if (!compact) actions,
            ],
          ),
        ),
      ),
    );
  }

  Widget _step(MarketColors c, int number, String title, String text) => Row(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      SizedBox.square(
        dimension:
            MediaQuery.textScalerOf(context).scale(MarketTokens.body) +
            HlSpace.s3,
        child: DecoratedBox(
          decoration: BoxDecoration(shape: BoxShape.circle, color: c.highlight),
          child: Center(
            child: Text(
              number.toString(),
              style: MarketType.action.copyWith(color: c.text),
            ),
          ),
        ),
      ),
      const SizedBox(width: HlSpace.s3),
      Expanded(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            HlWordWrapText(
              title,
              style: MarketType.action.copyWith(color: c.text),
            ),
            const SizedBox(height: HlSpace.s1),
            Text(text, style: MarketType.detail.copyWith(color: c.detail)),
          ],
        ),
      ),
    ],
  );
}

/// One illustration. The action fill and the small strokes follow the
/// active palette even when appearance changes while the page is open.
class const AssistantConnectionArt({final double? height, super.key})
    extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final c = marketColors(context);
    Widget part(String name, [Color? ink]) => Image.asset(
      'assets/market/connect-$name.png',
      color: ink,
      excludeFromSemantics: true,
      fit: BoxFit.contain,
    );
    return SizedBox(
      height: height ?? (MediaQuery.sizeOf(context).height < 740 ? 106 : 142),
      child: Stack(
        fit: StackFit.expand,
        children: [
          part('slip'),
          part('bubble', c.action),
          part('front'),
          part('rays', c.text),
        ],
      ),
    );
  }
}
