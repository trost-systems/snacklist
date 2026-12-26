import 'dart:async';

import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/notices.dart';
import 'package:family_groceries/design/look.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/design/pointy_hex.dart';
import 'package:family_groceries/design/sticker.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/household/household_kind.dart';
import 'package:family_groceries/household/switcher_sheet.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/add_sheet/add_sheet_cubit.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/list_holds.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:family_groceries/tips/checklist.dart';
import 'package:family_groceries/tips/hint_host.dart';
import 'package:family_groceries/tips/hints.dart';
import 'package:family_groceries/tips/hints_cubit.dart';
import 'package:family_groceries/tips/usage_log.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

/// Provides the List tab's [HintsCubit] for [list] around [child], below
/// its [AddSheetCubit]. Without a [HintStore] the log starts fresh each
/// session.
class const ProvideHints({
  required final ListCubit list,
  required final Widget child,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) => BlocProvider(
    key: ObjectKey(list),
    create: (context) {
      final session = context.read<SessionCubit?>()?.state;
      final cubit = HintsCubit(
        context.read<HintStore?>() ?? const _NoHintStore(),
        list,
        platform: HintPlatform.current(
          web: kIsWeb,
          platform: defaultTargetPlatform,
        ),
        kind: session is InHousehold ? session.household.kind : null,
        host: context.read<HintHost?>() ?? const HintHost(),
        analytics: context.read<Analytics?>(),
        flags: context.read<Flags?>(),
      );
      unawaited(cubit.load());
      return cubit;
    },
    child: _HintScreen(child: child),
  );
}

class const _NoHintStore() implements HintStore {
  @override
  Future<String?> hintLog(String userId) async => null;

  @override
  Future<void> saveHintLog(String userId, String json) async {}
}

/// Tells the hints what is on screen: the add sheet, a dialog or sheet on
/// the root navigator, the keyboard, another tab or a page over the list,
/// and the household's kind.
class const _HintScreen({required final Widget child}) extends StatefulWidget {
  @override
  State<_HintScreen> createState() => _HintScreenState();
}

class _HintScreenState() extends State<_HintScreen> {
  Popups? _popups;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final popups = Popups.maybeOf(context);
    if (popups != _popups) {
      _popups?.removeListener(_tell);
      _popups = popups?..addListener(_tell);
    }
  }

  @override
  void dispose() {
    _popups?.removeListener(_tell);
    super.dispose();
  }

  void _tell() => WidgetsBinding.instance.addPostFrameCallback((_) {
    if (mounted) {
      setState(() {});
    }
  });

  @override
  Widget build(BuildContext context) {
    final session = context.watch<SessionCubit?>()?.state;
    final covered =
        (_popups?.open ?? false) ||
        MediaQuery.viewInsetsOf(context).bottom > 0 ||
        context.select<AddSheetCubit, bool>((c) => c.state.open);
    final listHidden =
        !TickerMode.valuesOf(context).enabled ||
        !(ModalRoute.of(context)?.isCurrent ?? true);
    final kind = session is InHousehold ? session.household.kind : null;
    final cubit = context.read<HintsCubit>();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        cubit.screen(covered: covered, listHidden: listHidden, kind: kind);
      }
    });
    return widget.child;
  }
}

/// The list’s help slot: the checklist while it is open, else a
/// card hint or the callout under Anpassen. Empty without a [HintsCubit].
class const ListHints({
  final bool hideChecklist = false,
  final Set<String> leaving = const {},
  super.key,
}) extends StatelessWidget {
  /// Only the first-time checklist belongs below groceries. A contextual
  /// hint such as the one pointing to Edit stays next to its target.
  static bool hasChecklist(BuildContext context) =>
      context.select<HintsCubit?, bool>((c) => c?.state.checklist != null);

  @override
  Widget build(BuildContext context) {
    final state = context.watch<HintsCubit?>()?.state;
    // The empty list stays clean: its own text says what to do, and at
    // large text the card pushed it under the add field.
    final hasItems = context.select<ListCubit, bool>(
      (c) => c.state.items.values.any(
        (i) => i.status == ItemStatus.active && !leaving.contains(i.id),
      ),
    );
    final shown = switch (state) {
      HintsState(checklist: final checklist?) when hasItems && !hideChecklist =>
        (
          const ValueKey('list-hint'),
          ChecklistCard(
            checklist: checklist,
            onDismiss: context.read<HintsCubit>().dismissChecklist,
          ),
        ),
      HintsState(hint: final hint?) when hint.place == HintPlace.card => (
        ValueKey('tip-${hint.id.wire}'),
        HintCard(
          hint: hint,
          onDismiss: () => dismissHint(context),
          onAct: () => actOnHint(context, hint),
        ),
      ),
      HintsState(hint: final hint?) when hint.place == HintPlace.belowEdit => (
        ValueKey('tip-${hint.id.wire}'),
        Align(
          alignment: AlignmentDirectional.centerEnd,
          child: HintCallout(
            hint: hint,
            onDismiss: () => dismissHint(context),
            onAct: () => actOnHint(context, hint),
          ),
        ),
      ),
      _ => null,
    };
    final switcher = AnimatedSwitcher(
      duration: hlMotion(context, HlDuration.short),
      switchInCurve: HlEasing.standard,
      switchOutCurve: HlEasing.exit,
      layoutBuilder: (current, previous) => Stack(
        alignment: Alignment.topCenter,
        children: [...previous, ?current],
      ),
      child: switch (shown) {
        (final key, final child) => Padding(
          key: key,
          padding: const EdgeInsets.symmetric(
            horizontal: HlSpace.s3,
            vertical: HlSpace.s2,
          ),
          child: child,
        ),
        null => const SizedBox(width: double.infinity),
      },
    );
    final resize = hlMotion(context, HlDuration.medium);
    // A zero-length AnimatedSize finishes inside its own layout and asserts
    // when the checklist changes height with reduced motion.
    return resize == Duration.zero
        ? switcher
        : AnimatedSize(
            duration: resize,
            curve: HlEasing.standard,
            alignment: Alignment.topCenter,
            child: switcher,
          );
  }
}

/// X on the List tab's hint: hidden for good, and where to read it again.
void dismissHint(BuildContext context) {
  context.read<HintsCubit>().dismiss();
  Notices.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(
      SnackBar(
        content: Text(AppLocalizations.of(context).hintDismissedNotice),
        duration: const Duration(seconds: 3),
        persist: false,
      ),
    );
}

/// The List tab's hint's button.
void actOnHint(BuildContext context, Hint hint) {
  context.read<HintsCubit>().act();
  if (hint.action case final action?) {
    openHintAction(context, action);
  }
}

/// Opens what [action] is about.
void openHintAction(BuildContext context, HintAction action) =>
    switch (action) {
      HintAction.invite => openInvite(context),
      HintAction.access => context.go(accessPath),
      HintAction.addHousehold => context.read<HintHost?>()?.addHousehold?.call(
        context,
      ),
    };

/// Open the invite sheet wherever the list scope is available, including
/// More in the signed-in shell. Fall back to the List tab without that scope.
/// The classic household flow still has a separate invitations page.
void openInvite(BuildContext context) {
  final session = context.read<SessionCubit?>()?.state;
  final declutter = context.read<Flags?>()?.isOn(listDeclutterFlag) ?? false;
  if (!declutter && !(session is InHousehold && session.independent)) {
    context.go(invitesPath);
    return;
  }
  if (session is InHousehold && context.read<ListHolds?>() != null) {
    unawaited(
      showSwitcherSheet(context, initial: InvitePage(session.household.id)),
    );
  } else {
    context.go(listPath);
  }
}

/// One hint as a flat card: icon, title, text, its button if it has one,
/// and an X that hides it for good. Flat: only the X and the button are
/// tappable, so it does not stand off the page like a button.
class const HintCard({
  required final Hint hint,
  required final VoidCallback onAct,

  /// Null for no X (More → Tipps).
  final VoidCallback? onDismiss,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    child: _hintFrame(
      context,
      _HintContent(hint: hint, onAct: onAct, onDismiss: onDismiss),
      inline: onDismiss != null,
    ),
  );
}

Widget _hintFrame(BuildContext context, Widget content, {bool inline = true}) {
  final c = activeMarketColors(context);
  if (c == null) {
    return HlSticker(depth: StickerDepth.flat, child: content);
  }
  if (!inline) {
    // More presents a reading list. Only actual buttons have a frame.
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 640),
        child: DecoratedBox(
          decoration: BoxDecoration(
            border: Border(bottom: BorderSide(color: c.divider)),
          ),
          child: content,
        ),
      ),
    );
  }
  return DecoratedBox(
    decoration: BoxDecoration(
      color: c.field,
      border: Border.all(color: c.boundary),
      borderRadius: marketCorners(MarketTokens.round, MarketTokens.tight),
    ),
    child: content,
  );
}

/// One hint as a flat callout whose tip points up at the control it is
/// about, Anpassen.
class const HintCallout({
  required final Hint hint,
  required final VoidCallback onAct,
  required final VoidCallback onDismiss,
  super.key,
}) extends StatelessWidget {
  /// From the callout's end edge to its tip's middle, under Anpassen.
  static const tipFromEnd = 52.0;

  @override
  Widget build(BuildContext context) {
    final t = SnacklistColors.of(Theme.of(context).brightness);
    final market = activeMarketColors(context);
    return Semantics(
      container: true,
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 340),
        child: DecoratedBox(
          decoration: ShapeDecoration(
            color: market?.field ?? t.surfaceRaised,
            shape: CalloutBorder(
              side: BorderSide(
                color: market?.boundary ?? t.border,
                width: market == null ? HlBorder.width : 1,
              ),
              // Keep the tip on the straight edge, clear of the corner.
              tipFromEnd: market == null
                  ? tipFromEnd
                  : HlSize.target / 2 + HlSpace.s2,
            ),
          ),
          child: Padding(
            padding: const EdgeInsets.only(top: CalloutBorder.tipHeight),
            child: _HintContent(hint: hint, onAct: onAct, onDismiss: onDismiss),
          ),
        ),
      ),
    );
  }
}

/// A rounded box with a small tip on its top edge,
/// [tipFromEnd] from its end edge.
@immutable
class const CalloutBorder({
  required final BorderSide side,
  required final double tipFromEnd,
}) extends ShapeBorder {
  static const tipHeight = 8.0;
  static const _tipHalfWidth = 9.0;

  @override
  EdgeInsetsGeometry get dimensions => EdgeInsets.all(side.width);

  @override
  Path getInnerPath(Rect rect, {TextDirection? textDirection}) =>
      getOuterPath(rect.deflate(side.width), textDirection: textDirection);

  @override
  Path getOuterPath(Rect rect, {TextDirection? textDirection}) {
    final box = Rect.fromLTRB(
      rect.left,
      rect.top + tipHeight,
      rect.right,
      rect.bottom,
    );
    final x = textDirection == TextDirection.rtl
        ? rect.left + tipFromEnd
        : rect.right - tipFromEnd;
    return Path()
      ..addRRect(RRect.fromRectAndRadius(box, Radius.circular(cardRadius)))
      ..moveTo(x - _tipHalfWidth, box.top)
      ..lineTo(x, rect.top)
      ..lineTo(x + _tipHalfWidth, box.top)
      ..close();
  }

  @override
  void paint(Canvas canvas, Rect rect, {TextDirection? textDirection}) {
    final outline = Path.combine(
      PathOperation.union,
      Path()..addRRect(
        RRect.fromRectAndRadius(
          Rect.fromLTRB(
            rect.left,
            rect.top + tipHeight,
            rect.right,
            rect.bottom,
          ),
          Radius.circular(cardRadius),
        ),
      ),
      getOuterPath(rect, textDirection: textDirection),
    );
    canvas.drawPath(outline, side.toPaint()..strokeJoin = StrokeJoin.round);
  }

  @override
  ShapeBorder scale(double t) =>
      CalloutBorder(side: side.scale(t), tipFromEnd: tipFromEnd);
}

/// The close control shares a line with the heading. The body and action
/// get the full width even when the heading wraps.
Widget _hintHeading(
  BuildContext context, {
  required IconData icon,
  required String title,
  required String dismissLabel,
  required Key dismissKey,
  required VoidCallback? onDismiss,
  String? progress,
}) {
  final c = activeMarketColors(context);
  final t = SnacklistColors.of(Theme.of(context).brightness);
  final compact = c != null && MarketSign.compact(context);
  return Row(
    spacing: c == null ? HlSpace.s3 : HlSpace.s2,
    crossAxisAlignment: compact
        ? CrossAxisAlignment.start
        : CrossAxisAlignment.center,
    children: [
      if (!compact) Icon(icon, size: 22, color: c?.detail ?? t.brand),
      Expanded(
        child: ConstrainedBox(
          constraints: BoxConstraints(
            minHeight: onDismiss == null ? 0 : HlSize.target,
          ),
          child: MergeSemantics(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Semantics(
                  header: true,
                  child: c == null
                      ? Text(
                          title,
                          style: TextStyle(
                            fontSize: 14,
                            height: 1.3,
                            fontWeight: FontWeight.w700,
                            color: t.text,
                          ),
                        )
                      : HlWordWrapText(
                          title,
                          style: (compact ? MarketType.row : MarketType.section)
                              .copyWith(color: c.text),
                        ),
                ),
                if (progress != null)
                  Text(
                    progress,
                    style: c == null
                        ? TextStyle(
                            fontSize: 12,
                            height: 1.3,
                            color: t.textMuted,
                          )
                        : MarketType.detail.copyWith(color: c.detail),
                  ),
              ],
            ),
          ),
        ),
      ),
      if (onDismiss != null)
        IconButton(
          key: dismissKey,
          onPressed: onDismiss,
          tooltip: dismissLabel,
          constraints: c == null
              ? const BoxConstraints.tightFor(width: 48, height: 48)
              : null,
          style: c == null ? null : marketMenuIcon(c, quiet: true),
          icon: c == null
              ? Icon(Icons.close, size: 20, color: t.textMuted)
              : const Icon(Icons.close),
        ),
    ],
  );
}

class const _HintContent({
  required final Hint hint,
  required final VoidCallback onAct,
  required final VoidCallback? onDismiss,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    if (activeMarketColors(context) case final c?) {
      final inline = onDismiss != null;
      return Padding(
        padding: EdgeInsetsDirectional.fromSTEB(
          inline ? HlSpace.s3 : 0,
          inline ? HlSpace.s2 : 0,
          0,
          HlSpace.s3,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            _hintHeading(
              context,
              icon: hint.icon,
              title: hint.title(l10n),
              onDismiss: onDismiss,
              dismissKey: const ValueKey('tip-dismiss'),
              dismissLabel: l10n.tipDismiss,
            ),
            Padding(
              padding: EdgeInsetsDirectional.only(
                top: HlSpace.s1,
                end: inline ? HlSpace.s3 : 0,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                spacing: HlSpace.s2,
                children: [
                  HlWordWrapText(
                    hint.body(l10n),
                    style: MarketType.body.copyWith(color: c.detail),
                  ),
                  if (hint.action case final action?)
                    MarketAction(
                      key: ValueKey('tip-action-${hint.id.wire}'),
                      label: action.label(l10n),
                      onPressed: onAct,
                    ),
                ],
              ),
            ),
          ],
        ),
      );
    }
    final t = SnacklistColors.of(Theme.of(context).brightness);
    return Padding(
      padding: EdgeInsetsDirectional.only(
        start: HlSpace.s3,
        end: onDismiss == null ? HlSpace.s3 : 0,
        top: HlSpace.s1,
        bottom: HlSpace.s1,
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: HlSpace.s3,
        children: [
          Padding(
            padding: const EdgeInsets.only(top: HlSpace.s3),
            child: Icon(hint.icon, size: 22, color: t.brand),
          ),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: HlSpace.s3),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                spacing: HlSpace.s1,
                children: [
                  MergeSemantics(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      spacing: HlSpace.s1,
                      children: [
                        Text(
                          hint.title(l10n),
                          style: TextStyle(
                            fontSize: 14,
                            height: 1.3,
                            fontWeight: FontWeight.w700,
                            color: t.text,
                          ),
                        ),
                        Text(
                          hint.body(l10n),
                          style: TextStyle(
                            fontSize: 13,
                            height: 1.35,
                            color: t.text,
                          ),
                        ),
                      ],
                    ),
                  ),
                  if (hint.action case final action?)
                    Padding(
                      padding: const EdgeInsets.only(top: HlSpace.s2),
                      child: OutlinedButton(
                        key: ValueKey('tip-action-${hint.id.wire}'),
                        onPressed: onAct,
                        child: Text(action.label(l10n)),
                      ),
                    ),
                ],
              ),
            ),
          ),
          if (onDismiss case final dismiss?)
            IconButton(
              key: const ValueKey('tip-dismiss'),
              onPressed: dismiss,
              tooltip: l10n.tipDismiss,
              constraints: const BoxConstraints.tightFor(width: 48, height: 48),
              icon: Icon(Icons.close, size: 20, color: t.textMuted),
            ),
        ],
      ),
    );
  }
}

/// „Erste Schritte“: what is done and what is open, an X that hides it for
/// the household. The first shop explains the checkbox and the item name.
class const ChecklistCard({
  required final Checklist checklist,
  required final VoidCallback onDismiss,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    // Mixed accounts may contain both household and single-list grants.
    // Describe what the shopper actually joined on this destination.
    final singleList = context.select<SessionCubit?, bool>(
      (c) => switch (c?.state) {
        InHousehold(:final household) => household.sharesOneList,
        _ => false,
      },
    );
    final done = checklist.entries.where((e) => e.done).length;
    final kind = (checklist.kind ?? HouseholdKind.other).name;
    final content = Padding(
      padding: const EdgeInsetsDirectional.only(
        start: HlSpace.s3,
        top: HlSpace.s1,
        bottom: HlSpace.s3,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _hintHeading(
            context,
            icon: Icons.flag_outlined,
            title: l10n.checklistTitle,
            progress: l10n.checklistProgress(done, checklist.entries.length),
            onDismiss: onDismiss,
            dismissKey: const ValueKey('list-hint-dismiss'),
            dismissLabel: l10n.checklistDismiss,
          ),
          for (final (:step, done: isDone) in checklist.entries)
            _ChecklistRow(
              key: ValueKey('checklist-${step.wire}'),
              done: isDone,
              title: switch (step) {
                ChecklistStep.started when !checklist.joined =>
                  l10n.checklistStarted,
                ChecklistStep.started =>
                  singleList ? l10n.checklistJoinedList : l10n.checklistJoined,
                ChecklistStep.invite => l10n.checklistInvite(kind),
                ChecklistStep.firstShop => l10n.checklistShop,
                ChecklistStep.assistant => l10n.checklistAssistant,
              },
              line: switch (step) {
                ChecklistStep.started => null,
                ChecklistStep.invite => l10n.checklistInviteBody(kind),
                ChecklistStep.firstShop => l10n.listHint,
                ChecklistStep.assistant => l10n.checklistAssistantBody,
              },
              action: switch (step) {
                ChecklistStep.invite => (
                  l10n.hintInviteAction,
                  () => openInvite(context),
                ),
                ChecklistStep.assistant => (
                  l10n.checklistOpen,
                  () => context.go(accessPath),
                ),
                ChecklistStep.started || ChecklistStep.firstShop => null,
              },
            ),
        ],
      ),
    );
    return Semantics(container: true, child: _hintFrame(context, content));
  }
}

class const _ChecklistRow({
  required final bool done,
  required final String title,
  required final String? line,
  required final (String, VoidCallback)? action,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final t = SnacklistColors.of(Theme.of(context).brightness);
    final market = activeMarketColors(context);
    final pending = done ? null : action;
    final titleLabel = done
        ? AppLocalizations.of(context).checklistDone(title)
        : null;
    // Keep the title and instruction separate in the semantics tree. The
    // shopping gesture instruction is also found by its own name on web.
    final labels = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Semantics(
          container: true,
          child: market == null
              ? Text(
                  title,
                  semanticsLabel: titleLabel,
                  style: TextStyle(
                    fontSize: 14,
                    height: 1.3,
                    fontWeight: done ? FontWeight.w400 : FontWeight.w600,
                    color: done ? t.textMuted : t.text,
                    decoration: done ? TextDecoration.lineThrough : null,
                  ),
                )
              : HlWordWrapText(
                  title,
                  semanticsLabel: titleLabel,
                  style: MarketType.row.copyWith(
                    color: done ? market.detail : market.text,
                    decoration: done ? TextDecoration.lineThrough : null,
                  ),
                ),
        ),
        if (line case final line? when !done)
          Semantics(
            container: true,
            child: market == null
                ? Text(
                    line,
                    style: TextStyle(
                      fontSize: 12,
                      height: 1.35,
                      color: t.textMuted,
                    ),
                  )
                : HlWordWrapText(
                    line,
                    style: MarketType.detail.copyWith(color: market.detail),
                  ),
          ),
      ],
    );
    return Padding(
      padding: const EdgeInsetsDirectional.only(
        top: HlSpace.s2,
        end: HlSpace.s3,
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: HlSpace.s3,
        children: [
          Padding(
            padding: const EdgeInsetsDirectional.only(start: HlSpace.s1),
            child: market != null
                ? Container(
                    height: 22,
                    width: 22,
                    decoration: BoxDecoration(
                      color: done ? market.selection : market.paper,
                      borderRadius: marketCorners(
                        MarketTokens.checkRound,
                        MarketTokens.checkTight,
                      ),
                      border: Border.all(
                        color: market.text,
                        width: HlBorder.width,
                      ),
                    ),
                    child: done
                        ? Icon(
                            Icons.check_rounded,
                            size: 18,
                            color: market.onSelection,
                          )
                        : null,
                  )
                : PointyHex(
                    face: done ? t.mintSoft : t.surfaceSunken,
                    size: 22,
                    child: done
                        ? Icon(Icons.check, size: 14, color: t.text)
                        : null,
                  ),
          ),
          Expanded(
            child: market != null && pending != null
                ? MarketActionLine(
                    label: labels,
                    action: MarketAction(
                      label: pending.$1,
                      onPressed: pending.$2,
                    ),
                  )
                : labels,
          ),
          if (market == null && pending != null)
            OutlinedButton(onPressed: pending.$2, child: Text(pending.$1)),
        ],
      ),
    );
  }
}
