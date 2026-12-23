import 'dart:async';

import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_selection.dart';
import 'package:family_groceries/design/market_setup.dart';
import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:material_ui/material_ui.dart';

/// The independent-list MCP contract. Checking every row never implies all.
/// Only [all] follows memberships acquired after the shopper's approval.
enum AgentListAccess() {
  selected,
  create,
  all,
}

typedef ListGrant = ({AgentListAccess access, List<String> ids});

/// The authorizing browser may be a different device from the phone that
/// opened setup. The server decides availability. The theme is local.
class const ListPermissionPage({
  required final String client,
  required final String? uri,
  required final String? email,
  required final List<Household> lists,
  required final List<String> scopes,
  required final bool deciding,
  required final ValueChanged<ListGrant> onAllow,
  required final VoidCallback onDeny,
  super.key,
}) extends StatefulWidget {
  @override
  State<ListPermissionPage> createState() => _ListPermissionPageState();
}

class _ListPermissionPageState() extends State<ListPermissionPage> {
  final _selected = <String>{};
  var _all = false;
  var _create = false;
  var _review = false;
  var _ready = false;
  Timer? _guard;

  @override
  void initState() {
    super.initState();
    final only = widget.lists.singleOrNull;
    if (only != null && only.captureDefault) {
      _selected.add(only.listId!);
    }
  }

  @override
  void dispose() {
    _guard?.cancel();
    super.dispose();
  }

  AgentListAccess get _access => _all
      ? AgentListAccess.all
      : _create
      ? AgentListAccess.create
      : AgentListAccess.selected;

  List<Household> get _included => [
    for (final list in widget.lists)
      if (_all || _selected.contains(list.listId)) list,
  ];

  void _edit() {
    if (widget.deciding) {
      return;
    }
    _guard?.cancel();
    setState(() {
      _review = false;
      _ready = false;
    });
  }

  void _reviewAccess() {
    if (_review || _included.isEmpty || widget.deciding) {
      return;
    }
    setState(() => _review = true);
    // Ignore a second tap on Review even with animations off.
    _guard = Timer(const Duration(milliseconds: 400), () {
      setState(() => _ready = true);
    });
  }

  void _allow() {
    if (!_review || !_ready || widget.deciding || _included.isEmpty) {
      return;
    }
    _ready = false;
    widget.onAllow((
      access: _access,
      ids: [for (final h in _included) h.listId!],
    ));
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    // A standalone OAuth route reads the same opt-in as the app shell.
    // The component catalogue can scope this screen without a session.
    final palette =
        MarketScope.maybeOf(context) ?? MarketPreference.previewOf(context);
    final review = _review;
    final title = review ? t.consentTitle : t.agentAccess;
    final back = _review && !widget.deciding ? _edit : null;
    final body = HlFadeSwitch(
      fadeInOnly: true,
      waitForEntry: true,
      child: Builder(
        key: ValueKey(review),
        builder: (context) => _body(context, review: review),
      ),
    );
    return PopScope(
      canPop: !_review && !widget.deciding,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop && _review) {
          _edit();
        }
      },
      child: palette == null
          ? Scaffold(
              appBar: AppBar(
                title: Text(title),
                automaticallyImplyLeading: false,
                leading: back == null ? null : BackButton(onPressed: back),
              ),
              body: SafeArea(top: false, child: body),
            )
          : MarketSetupPage(
              palette: palette,
              title: title,
              onBack: back,
              body: body,
            ),
    );
  }

  Widget _body(BuildContext context, {required bool review}) {
    final t = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final colors = activeMarketColors(context);
    // On the review, show every scope and the recipient before Allow.
    final pinned = !review && !marketScrollsLegal(context);
    final canReview = _included.isNotEmpty && _included.length <= 20;
    final actions = Padding(
      padding: const EdgeInsets.fromLTRB(
        HlSpace.s4,
        HlSpace.s2,
        HlSpace.s4,
        HlSpace.s4,
      ),
      child: Row(
        children: [
          Expanded(
            flex: 2,
            child: TextButton(
              key: const ValueKey('agent-deny'),
              onPressed: widget.deciding ? null : widget.onDeny,
              child: HlWordWrapText(t.consentDeny, textAlign: TextAlign.center),
            ),
          ),
          const SizedBox(width: HlSpace.s2),
          Expanded(
            flex: 3,
            child: setupAction(
              key: ValueKey(review ? 'agent-allow' : 'agent-review'),
              label: review ? t.consentAllow : t.agentReview,
              busyLabel: widget.deciding ? t.consentTitle : null,
              onPressed: widget.deciding || !canReview
                  ? null
                  : review
                  ? (_ready ? _allow : null)
                  : _reviewAccess,
            ),
          ),
        ],
      ),
    );
    final contents = SingleChildScrollView(
      primary: false,
      padding: const EdgeInsets.symmetric(vertical: HlSpace.s3),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: HlSpace.s4),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Semantics(
                  header: true,
                  child: HlWordWrapText(
                    widget.client,
                    style: colors == null
                        ? theme.textTheme.titleLarge
                        : MarketType.item.copyWith(color: colors.text),
                  ),
                ),
                if (widget.uri case final uri?)
                  HlWordWrapText(uri, style: theme.textTheme.bodySmall),
                if (widget.email case final email?)
                  HlWordWrapText(
                    t.consentSignedInAs(email),
                    style: theme.textTheme.bodySmall,
                  ),
                const SizedBox(height: HlSpace.s4),
                if (review)
                  ..._summary(context)
                else
                  ..._choices(context, colors),
              ],
            ),
          ),
          if (!pinned) actions,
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
              Expanded(child: contents),
              if (pinned) actions,
            ],
          ),
        ),
      ),
    );
  }

  Iterable<Widget> _choices(BuildContext context, MarketColors? colors) {
    final t = AppLocalizations.of(context);
    Widget mode(bool all, String label) {
      final key = ValueKey(all ? 'agent-all' : 'agent-selected');
      if (colors != null) {
        return MarketRadioRow(
          key: key,
          colors: colors,
          label: label,
          value: all,
        );
      }
      return FocusRingTile(
        child: RadioListTile<bool>(
          key: key,
          contentPadding: EdgeInsets.zero,
          title: HlWordWrapText(label),
          value: all,
        ),
      );
    }

    Widget toggle(
      String id,
      String label,
      String hint,
      bool value,
      ValueChanged<bool> change,
    ) {
      final key = ValueKey(id);
      if (colors != null) {
        return MarketToggleRow(
          key: key,
          colors: colors,
          label: label,
          subtitle: HlWordWrapText(hint),
          value: value,
          onChanged: change,
          background: colors.field,
        );
      }
      return FocusRingTile(
        child: CheckboxListTile(
          key: key,
          contentPadding: EdgeInsets.zero,
          title: HlWordWrapText(label),
          subtitle: HlWordWrapText(hint),
          value: value,
          onChanged: (v) => change(v ?? false),
        ),
      );
    }

    Widget createLists() => toggle(
      'agent-create',
      t.agentCreatePrivate,
      t.agentCreateHint,
      _create,
      (checked) => setState(() => _create = checked),
    );

    // Show creation before a long list or on a short screen. Otherwise it
    // can be below the fold while Review is already available.
    final creationFirst =
        widget.lists.length > 3 ||
        MediaQuery.sizeOf(context).height < 720 ||
        marketScrollsLegal(context);
    return [
      RadioGroup<bool>(
        groupValue: _all,
        onChanged: (value) => setState(() => _all = value ?? false),
        child: Column(
          children: [mode(false, t.agentChoose), mode(true, t.agentAll)],
        ),
      ),
      const Divider(),
      HlFadeSwitch(
        fadeInOnly: true,
        waitForEntry: true,
        alignment: Alignment.topCenter,
        child: Column(
          key: ValueKey(_all),
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (_all) ...[
              Text(t.agentFuture),
              const SizedBox(height: HlSpace.s3),
              _heading(context, t.agentAllNow),
              for (final list in widget.lists) _listLine(t, list),
            ] else ...[
              if (creationFirst) ...[
                createLists(),
                const Divider(height: HlSpace.s5),
              ],
              Text(
                t.agentChooseHelp,
                style: Theme.of(context).textTheme.bodySmall,
              ),
              for (final list in widget.lists) ...[
                const SizedBox(height: HlSpace.s2),
                toggle(
                  'agent-list-${list.listId}',
                  list.label(t),
                  list.pickerDetail(t, widget.lists) ??
                      (list.memberCount == 1
                          ? t.flatPrivate
                          : t.flatPeople(list.memberCount)),
                  _selected.contains(list.listId),
                  (checked) => setState(() {
                    if (checked) {
                      _selected.add(list.listId!);
                    } else {
                      _selected.remove(list.listId);
                    }
                  }),
                ),
              ],
              if (!creationFirst) ...[
                const Divider(height: HlSpace.s5),
                createLists(),
              ],
            ],
          ],
        ),
      ),
    ];
  }

  Iterable<Widget> _summary(BuildContext context) {
    final t = AppLocalizations.of(context);
    final text = Theme.of(context).textTheme.bodySmall;
    return [
      _heading(context, switch (_access) {
        AgentListAccess.selected => t.agentSelected,
        AgentListAccess.create => t.agentCreate,
        AgentListAccess.all => t.agentAll,
      }),
      Text(switch (_access) {
        AgentListAccess.all => t.agentReviewAll,
        AgentListAccess.create => t.agentReviewCreate,
        AgentListAccess.selected => t.agentReviewOnly,
      }),
      const SizedBox(height: HlSpace.s2),
      for (final list in _included) _listLine(t, list),
      const SizedBox(height: HlSpace.s3),
      _heading(context, t.appCanTitle(widget.client)),
      for (final permission in [t.agentItems, t.agentManage, ...widget.scopes])
        _line(permission, Icons.check),
      const SizedBox(height: HlSpace.s3),
      Text(t.agentRecipient(widget.client), style: text),
    ];
  }

  Widget _heading(BuildContext context, String title) {
    final c = activeMarketColors(context);
    return Semantics(
      header: true,
      child: Padding(
        padding: const EdgeInsets.only(bottom: HlSpace.s2),
        child: HlWordWrapText(
          title,
          style: c == null
              ? Theme.of(context).textTheme.titleMedium
              : MarketType.section.copyWith(color: c.text),
        ),
      ),
    );
  }

  Widget _listLine(AppLocalizations t, Household list) {
    final detail = list.pickerDetail(t, widget.lists);
    final shared = list.memberCount > 1;
    final label = [
      list.label(t),
      if (shared) t.flatPeople(list.memberCount),
      if (detail != null &&
          (!shared || detail != t.flatPeople(list.memberCount)))
        detail,
    ].join(' · ');
    return _line(
      label,
      shared ? Icons.group_outlined : Icons.list_alt_outlined,
    );
  }

  Widget _line(String text, IconData icon) => Padding(
    padding: const EdgeInsets.symmetric(vertical: HlSpace.s1 / 2),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 20),
        const SizedBox(width: HlSpace.s2),
        Expanded(child: HlWordWrapText(text)),
      ],
    ),
  );
}
