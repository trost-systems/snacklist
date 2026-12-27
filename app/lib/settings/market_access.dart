import 'dart:async';

import 'package:family_groceries/core/copy_feedback.dart';
import 'package:family_groceries/core/environment.dart';
import 'package:family_groceries/core/legal_links.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/settings/access_cubit.dart';
import 'package:family_groceries/settings/access_repository.dart';
import 'package:family_groceries/settings/chatgpt_listing.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// Copy the setup message first. Keep the manual steps available as a fallback.
/// An active API or MCP key always stays in sight.
class const MarketAccessBody({
  required final Widget? lock,
  required final List<Widget> voice,
  required final List<Widget> address,
  required final List<Widget> keys,
  required final Widget Function(ConnectedApp) tile,

  required final bool canSetUp,
  required final bool showChatGpt,
  super.key,
}) extends StatefulWidget {
  @override
  State<MarketAccessBody> createState() => _MarketAccessBodyState();
}

class _MarketAccessBodyState() extends State<MarketAccessBody> {
  late final AppLifecycleListener _lifecycle;
  var _manual = false;
  var _expanded = false;
  var _visible = false;
  var _resumePending = false;

  @override
  void initState() {
    super.initState();
    _lifecycle = AppLifecycleListener(onResume: _returned);
  }

  // Switching tabs retains this route. Read grants once on coming back,
  // even when a different tab was active when the external app returned.
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _visible =
        TickerMode.valuesOf(context).enabled &&
        ModalRoute.isCurrentOf(context) == true;
    if (_visible && _resumePending) {
      _resumePending = false;
      WidgetsBinding.instance.addPostFrameCallback((_) => _returned());
    }
  }

  void _returned() {
    if (!mounted) {
      return;
    }
    _resumePending = !_visible;
    if (_visible) {
      _refresh();
    }
  }

  @override
  void dispose() {
    _lifecycle.dispose();
    super.dispose();
  }

  void _refresh() => unawaited(context.read<AccessCubit>().refreshApps());

  String get _prompt {
    final t = AppLocalizations.of(context);
    return t.agentSetupPrompt(Environment.mcpUrl);
  }

  void _copyPrompt() => unawaited(copyWithNotice(context, _prompt));

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final state = context.watch<AccessCubit>().state;
    final c = marketColors(context);
    final busy = state.apps is SectionLoading || state.refreshingApps;
    final empty = switch (state.apps) {
      SectionLoaded(value: []) => true,
      _ => false,
    };
    final showKeys = switch (state.tokens) {
      SectionLoaded(:final value) => value.any(
        (key) => key.kind != AccessKind.siri,
      ),
      SectionFailed() => true,
      SectionLoading() => false,
    };
    // Short settings page: keep Advanced and keys built so a scroll can
    // find them after the setup prompt and optional manual steps above.
    return ListView(
      key: const ValueKey('access-screen'),
      scrollCacheExtent: const ScrollCacheExtent.pixels(4000),
      padding: EdgeInsets.only(
        bottom: HlSpace.s5 + MediaQuery.paddingOf(context).bottom,
      ),
      children: [
        if (empty) ?widget.lock,
        if (widget.canSetUp) ...[
          MarketSectionTitle(t.agentConnect),
          Padding(
            padding: const EdgeInsets.fromLTRB(
              HlSpace.s4,
              HlSpace.s2,
              HlSpace.s4,
              HlSpace.s1,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: HlSpace.s3,
              children: [
                Text(
                  t.agentPasteSetup,
                  style: MarketType.body.copyWith(color: c.text),
                ),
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
                        _prompt,
                        key: const ValueKey('assistant-setup-prompt'),
                        style: MarketType.detail.copyWith(color: c.text),
                      ),
                    ),
                  ),
                ),
                MarketButton(
                  key: const ValueKey('assistant-setup'),
                  colors: c,
                  label: t.agentCopySetup,
                  onPressed: _copyPrompt,
                ),
              ],
            ),
          ),
          MarketDisclosureRow(
            key: const ValueKey('assistant-manual'),
            expanded: _manual,
            label: t.agentManualSetup,
            onTap: () => setState(() => _manual = !_manual),
          ),
          AnimatedSize(
            alignment: Alignment.topCenter,
            duration: hlMotion(context, HlDuration.medium),
            curve: HlEasing.standard,
            child: _manual
                ? Padding(
                    padding: const EdgeInsets.fromLTRB(
                      HlSpace.s4,
                      HlSpace.s1,
                      HlSpace.s4,
                      HlSpace.s2,
                    ),
                    child: Column(
                      key: const ValueKey('oauth-guide'),
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      spacing: HlSpace.s4,
                      children: [
                        _GuideStep(
                          1,
                          t.agentGuideStep1Title,
                          t.agentGuideStep1Body,
                          action: widget.showChatGpt
                              ? LegalLink(
                                  url: Uri.parse(chatgptListingUrl),
                                  builder: (context, open) => MarketButton(
                                    key: const ValueKey(
                                      'assistant-open-listing',
                                    ),
                                    colors: c,
                                    role: MarketRole.secondary,
                                    label: t.agentOpen(t.accessChatGptLink),
                                    onPressed: open,
                                  ),
                                )
                              : null,
                        ),
                        _GuideStep(
                          2,
                          t.agentGuideStep2Title,
                          t.agentGuideStep2Body,
                        ),
                        _GuideStep(
                          3,
                          t.agentGuideStep3Title,
                          t.agentGuideStep3Body,
                        ),
                      ],
                    ),
                  )
                : const SizedBox.shrink(),
          ),
        ],
        MarketSectionTitle(
          t.connectedApps,
          badge: IconButton(
            key: const ValueKey('apps-refresh'),
            style: marketMenuIcon(c, quiet: true),
            tooltip: t.agentRefresh,
            onPressed: busy ? null : _refresh,
            icon: busy
                ? SizedBox.square(
                    dimension: 20,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: c.detail,
                    ),
                  )
                : Icon(Icons.refresh_rounded, color: c.text),
          ),
        ),
        switch (state.apps) {
          SectionFailed() => Padding(
            padding: const EdgeInsets.symmetric(horizontal: HlSpace.s4),
            child: MarketRetryLine(
              message: t.agentReadFailed,
              retryKey: const ValueKey('apps-retry'),
              retry: _refresh,
            ),
          ),
          SectionLoaded(value: []) => Padding(
            padding: const EdgeInsets.fromLTRB(
              HlSpace.s5,
              HlSpace.s2,
              HlSpace.s5,
              HlSpace.s2,
            ),
            child: Semantics(
              liveRegion: true,
              child: Text(
                t.noConnectedApps,
                textAlign: TextAlign.center,
                style: MarketType.row.copyWith(color: c.detail),
              ),
            ),
          ),
          SectionLoaded(:final value) => Column(
            children: [
              for (final (index, app) in value.indexed) ...[
                if (index != 0)
                  const Divider(indent: HlSpace.s5, endIndent: HlSpace.s5),
                widget.tile(app),
              ],
            ],
          ),
          SectionLoading() => const SizedBox.shrink(),
        },
        if (!empty) ?widget.lock,
        ...widget.voice,
        const Divider(indent: HlSpace.s5, endIndent: HlSpace.s5),
        if (showKeys)
          MarketSectionTitle(t.agentAdvanced)
        else
          MarketDisclosureRow(
            key: const ValueKey('access-advanced'),
            expanded: _expanded,
            label: t.agentAdvanced,
            detail: t.agentAdvancedHint,
            icon: Icons.key_outlined,
            onTap: () => setState(() => _expanded = !_expanded),
          ),
        AnimatedSize(
          alignment: Alignment.topCenter,
          duration: hlMotion(context, HlDuration.medium),
          curve: HlEasing.standard,
          child: _expanded || showKeys
              ? Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [...widget.address, ...widget.keys],
                )
              : const SizedBox.shrink(),
        ),
      ],
    );
  }
}

class const _GuideStep(
  final int number,
  final String title,
  final String body, {
  final Widget? action,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final c = marketColors(context);
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox.square(
          dimension:
              MediaQuery.textScalerOf(context).scale(MarketTokens.body) +
              HlSpace.s3,
          child: DecoratedBox(
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: c.highlight,
            ),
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
              Text(body, style: MarketType.detail.copyWith(color: c.detail)),
              if (action case final link?) ...[
                const SizedBox(height: HlSpace.s2),
                link,
              ],
            ],
          ),
        ),
      ],
    );
  }
}

/// The same permission readback appears in the catalogue and the app.
class const MarketAppSheet({
  required final MarketPalette palette,
  required final Widget child,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) => MarketMenuSheet(
    title: AppLocalizations.of(context).agentAppDetails,
    closeKey: const ValueKey('app-details-close'),
    palette: palette,
    child: child,
  );
}

/// Keep review and revoke independent targets, even on a compact phone.
/// The list names a shopper picked are more useful here than the date.
class const MarketAppRow({
  required final ConnectedApp app,
  required final bool paused,
  required final VoidCallback review,
  required final bool showOrigin,
  required final VoidCallback disconnect,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final c = marketColors(context);
    final names = app.grantedLists;
    final access = app.listAccess;
    final summary = switch ((access, names)) {
      ('all', _) => t.agentAll,
      ('selected' || 'create', final List<String> lists) => switch (lists) {
        [] => t.agentNoLists,
        [final name] => name,
        [final first, final second] => '$first · $second',
        _ => t.agentPartialNames(lists.first, lists.length - 1),
      },
      ('selected', null) => t.connectedOn(app.grantedAt),
      _ => t.agentUnknown,
    };
    final notes = [
      if (showOrigin) [?app.device, t.connectedOn(app.grantedAt)].join(' · '),
      if (access == 'create') t.agentCreates,
      if (paused) t.integrationPaused,
    ];
    return MarketMenuRow(
      key: ValueKey('app-${app.clientId}'),
      label: app.name,
      detail: summary,
      chevron: true,
      extra: notes.isEmpty
          ? null
          : HlWordWrapText(
              notes.join('\n'),
              style: MarketType.detail.copyWith(color: c.detail),
            ),
      onTap: review,
      action: IconButton(
        key: ValueKey('disconnect-${app.clientId}'),
        style: marketMenuIcon(c, quiet: true),
        tooltip: t.disconnectApp(app.name),
        icon: Icon(Icons.link_off_rounded, color: c.detail),
        onPressed: disconnect,
      ),
    );
  }
}
