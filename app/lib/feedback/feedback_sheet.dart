import 'dart:async';
import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/core/notices.dart';
import 'package:family_groceries/core/pop_if_current.dart';
import 'package:family_groceries/design/field_border.dart';
import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/hex_checkbox.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_attachment.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_form.dart';
import 'package:family_groceries/design/market_selection.dart';
import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/design/preferences.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/feedback/annotator.dart';
import 'package:family_groceries/feedback/feedback_context.dart';
import 'package:family_groceries/feedback/feedback_cubit.dart';
import 'package:family_groceries/feedback/feedback_repository.dart';
import 'package:family_groceries/feedback/screen_capture.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/report/report_page.dart';
import 'package:family_groceries/session/account_popup.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// From this many characters on, the form shows how many are used.
const _counterFrom = 1800;

/// Opens the feedback form over the whole app (More's row, or the shake
/// entry with [entryPoint] `shake`, the [screen] it was made on and the
/// marked-up [screenshot], job 267). The note waiting in [FeedbackCubit]
/// comes back; after a send the form closes and says thanks. True once
/// the note arrived.
///
/// Opened from More without FB4's hub, the form starts with „Inhalt
/// melden“ (job 281, flag `report-content-entry`): it closes the form and
/// opens the report form.
Future<bool> showFeedbackSheet(
  BuildContext context, {
  FeedbackEntryPoint entryPoint = FeedbackEntryPoint.settings,
  String? screen,
  Uint8List? screenshot,
}) async {
  final cubit = context.read<FeedbackCubit>();
  final user = sessionAccount(context.read<SessionCubit>().state);
  if (user == null) {
    return false;
  }
  final palette =
      MarketScope.maybeOf(context) ?? MarketPreference.readPreview(context);
  final messenger = Notices.of(context);
  final l10n = AppLocalizations.of(context);
  // A dismissed submission can still be in flight. Opening another editor
  // would offer changes the pending draft cannot accept.
  if (cubit.sendingFor(user)) {
    messenger.showSnackBar(SnackBar(content: Text(l10n.feedbackSending)));
    return false;
  }
  cubit.open(userId: user, screen: screen, screenshot: screenshot);
  final flags = context.read<Flags?>();
  final offersReport =
      entryPoint == FeedbackEntryPoint.settings &&
      (flags?.isOn(reportContentEntryFlag) ?? false) &&
      !(flags?.isOn(feedbackFb4Flag) ?? false);
  var report = false;
  final sent = await showModalBottomSheet<bool>(
    context: context,
    useRootNavigator: true,
    isScrollControlled: true,
    useSafeArea: true,
    constraints: const BoxConstraints(maxWidth: 640),
    backgroundColor: palette?.of(Theme.of(context).brightness).paper,
    showDragHandle: palette == null ? null : false,
    sheetAnimationStyle: AnimationStyle(
      curve: HlEasing.standard,
      reverseCurve: HlEasing.exit,
      duration: hlMotion(context, HlDuration.medium),
      reverseDuration: hlMotion(context, HlDuration.short),
    ),
    builder: accountPopup(context, (sheet) {
      final form = FeedbackForm(
        entryPoint: entryPoint,
        onReport: offersReport
            ? () {
                report = true;
                popIfCurrent(sheet, false);
              }
            : null,
      );
      return BlocProvider.value(
        value: cubit,
        child: palette == null
            ? form
            : MarketSurface(palette: palette, child: form),
      );
    }, onDeparture: cubit.accountChanged),
  );
  if (report && context.mounted) {
    await openReportForm(context);
    return false;
  }
  if (sent ?? false) {
    messenger.showSnackBar(
      SnackBar(
        key: const ValueKey('feedback-thanks'),
        content: Text(l10n.feedbackThanks),
      ),
    );
  }
  return sent ?? false;
}

/// The form: the note, the optional kind and contact, what is attached,
/// Send (Retry after a failure). Pops `true` once the note arrived.
class const FeedbackForm({
  required final FeedbackEntryPoint entryPoint,

  /// Shows „Inhalt melden“ on top, which calls this.
  final VoidCallback? onReport,
  super.key,
}) extends StatefulWidget {
  @override
  State<FeedbackForm> createState() => _FeedbackFormState();
}

class _FeedbackFormState() extends State<FeedbackForm> {
  final _problem = GlobalKey();
  final _writing = FocusNode();

  late final _message = TextEditingController(
    text: context.read<FeedbackCubit>().state.message,
  );

  @override
  void dispose() {
    _writing.dispose();
    _message.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    // Make room for a retry or the screenshot refusal. Keep a hardware
    // keyboard on the button if it already has focus.
    if (_writing.hasFocus) {
      _writing.unfocus();
    }
    final cubit = context.read<FeedbackCubit>();
    final device = context.read<FeedbackDevice>();
    final internal = context.read<Analytics>().internalNow;
    final entryPoint = widget.entryPoint;
    final locale = Localizations.localeOf(context).languageCode;
    final householdId = switch (context.read<SessionCubit>().state) {
      InHousehold(:final household) => household.id,
      _ => null,
    };
    final ok = await cubit.sendWith(() async {
      final facts = await device.read();
      return FeedbackContext(
        appVersion: facts.appVersion,
        build: facts.build,
        platform: facts.platform,
        osVersion: facts.osVersion,
        locale: locale,
        entryPoint: entryPoint,
        isInternal: internal,
        householdId: householdId,
      );
    });
    if (!mounted) {
      return;
    }
    if (ok) {
      popIfCurrent(context, true);
    } else {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (_problem.currentContext case final error?) {
          // Leave space for Retry below the message even if the keyboard
          // is still retracting.
          Scrollable.ensureVisible(
            error,
            duration: hlMotion(error, HlDuration.medium),
            curve: HlEasing.standard,
          );
        }
      });
    }
  }

  /// Marks up the screen shown before More and attaches it.
  Future<void> _addScreenshot(ui.Image image) async {
    final cubit = context.read<FeedbackCubit>();
    final png = await annotateScreenshot(context, image);
    if (png != null &&
        mounted &&
        !cubit.isClosed &&
        ModalRoute.isCurrentOf(context) == true) {
      cubit.attach(png);
    }
  }

  Future<void> _review(Uint8List original) async {
    final cubit = context.read<FeedbackCubit>();
    final revised = await reviewScreenshot(context, original);
    if (revised != null && mounted && ModalRoute.isCurrentOf(context) == true) {
      cubit.revise(original, revised);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final scheme = Theme.of(context).colorScheme;
    final media = MediaQuery.of(context);
    final keyboard = media.viewInsets.bottom;
    final state = context.watch<FeedbackCubit>().state;
    final fb2 = context.select<Flags?, bool>(
      (flags) => flags?.isOn(feedbackFb2Flag) ?? false,
    );
    final sending = state.status == FeedbackStatus.sending;
    final refused = state.status == FeedbackStatus.screenshotRefused;
    final failed = refused || state.status == FeedbackStatus.failed;
    final tooLong = state.tooLong
        ? l10n.feedbackTooLong(maxFeedbackLength)
        : null;
    final c = activeMarketColors(context);
    final submit = state.canSend ? () => unawaited(_send()) : null;
    final sendKey = ValueKey(failed ? 'feedback-retry' : 'feedback-send');
    final sendLabel = failed ? l10n.feedbackRetry : l10n.feedbackSend;
    final cubit = context.read<FeedbackCubit>();
    void changeContact(bool on) => cubit.setContact(ok: on);
    final details = c == null
        ? TextStyle(fontSize: 13, color: scheme.onSurfaceVariant)
        : MarketType.detail.copyWith(color: c.detail);
    final compact = MarketSign.compact(context);
    final error = tooLong == null ? null : FieldError(tooLong);
    Widget message(InputDecoration decoration) => Semantics(
      hint: tooLong ?? '',
      child: TextField(
        autofillHints: null,
        key: const ValueKey('feedback-message'),
        controller: _message,
        focusNode: _writing,
        autofocus: true,
        readOnly: sending,
        minLines: compact ? 2 : 4,
        maxLines: compact ? 4 : 8,
        keyboardType: TextInputType.multiline,
        textCapitalization: TextCapitalization.sentences,
        onChanged: cubit.edit,
        style: c == null ? null : MarketType.body.copyWith(color: c.text),
        decoration: decoration,
      ),
    );
    final fields = <Widget>[
      if (c == null) ...[
        SizedBox(
          height: 16,
          child: Align(
            alignment: Alignment.topCenter,
            child: Container(
              margin: const EdgeInsets.only(top: 7),
              width: 32,
              height: 4,
              decoration: BoxDecoration(
                color: scheme.outlineVariant,
                borderRadius: BorderRadius.circular(HlRadius.full),
              ),
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 8, 0),
          child: Row(
            children: [
              Expanded(
                child: Semantics(
                  header: true,
                  child: Text(
                    l10n.feedbackRow,
                    style: const TextStyle(
                      fontSize: 20,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ),
              IconButton(
                key: const ValueKey('feedback-close'),
                tooltip: l10n.feedbackClose,
                onPressed: () => Navigator.of(context).pop(false),
                icon: const Icon(Icons.close),
              ),
            ],
          ),
        ),
      ],
      if (widget.onReport case final onReport?)
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 4),
          child: ReportEntry(onPressed: onReport),
        ),
      Padding(
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 0),
        child: c == null
            ? RoundedFields(
                child: message(
                  InputDecoration(
                    labelText: l10n.feedbackMessage,
                    hintText: l10n.feedbackMessageHint,
                    hintMaxLines: compact ? 2 : null,
                    alignLabelWithHint: true,
                    error: error,
                  ),
                ),
              )
            : MarketLabel(
                label: l10n.feedbackMessage,
                child: message(
                  InputDecoration(
                    hintText: l10n.feedbackMessageHint,
                    hintMaxLines: 2,
                    error: error,
                  ),
                ),
              ),
      ),
      if (state.length >= _counterFrom)
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 4, 20, 0),
          child: Text(
            l10n.feedbackCounter(state.length, maxFeedbackLength),
            key: const ValueKey('feedback-counter'),
            textAlign: TextAlign.end,
            style: state.tooLong
                ? details.copyWith(color: scheme.error)
                : details,
          ),
        ),
      Padding(
        padding: const EdgeInsets.fromLTRB(20, 14, 20, 0),
        child: Text(l10n.feedbackCategories, style: details),
      ),
      Padding(
        padding: const EdgeInsets.fromLTRB(20, 6, 20, 0),
        child: Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final (category, label) in [
              (FeedbackCategory.bug, l10n.feedbackCategoryBug),
              (FeedbackCategory.idea, l10n.feedbackCategoryIdea),
              (FeedbackCategory.other, l10n.feedbackCategoryOther),
            ])
              _Category(
                category: category,
                label: label,
                selected: state.category == category,
                onPressed: sending ? null : () => cubit.pick(category),
              ),
          ],
        ),
      ),
      Padding(
        padding: const EdgeInsets.fromLTRB(8, 8, 12, 0),
        child: c == null
            ? HexCheckboxListTile(
                key: const ValueKey('feedback-contact'),
                contentPadding: const EdgeInsets.symmetric(horizontal: 4),
                title: Text(l10n.feedbackContact),
                value: state.contactOk,
                onChanged: sending ? null : changeContact,
              )
            : MarketToggleRow(
                key: const ValueKey('feedback-contact'),
                colors: c,
                label: l10n.feedbackContact,
                value: state.contactOk,
                onChanged: sending ? null : changeContact,
              ),
      ),
      Padding(
        padding: const EdgeInsets.fromLTRB(20, 4, 20, 0),
        child: Text(
          '${l10n.feedbackAttachedTitle} '
          '${l10n.feedbackAttachedBasics}',
          key: const ValueKey('feedback-attached'),
          style: details,
        ),
      ),
      if (state.screen case final screen?)
        Padding(
          padding: const EdgeInsets.fromLTRB(4, 4, 8, 0),
          child: preferenceSwitch(
            context,
            key: const ValueKey('feedback-send-screen'),
            title: c == null ? l10n.feedbackScreenName : l10n.marketScreenName,
            hint: screen,
            value: state.sendScreen,
            onChanged: sending ? null : (on) => cubit.setSendScreen(on: on),
          ),
        ),
      if (state.screenshot case final png?) ...[
        Padding(
          padding: const EdgeInsets.fromLTRB(4, 4, 8, 0),
          child: preferenceSwitch(
            context,
            key: const ValueKey('feedback-send-screenshot'),
            title: l10n.feedbackScreenshot,
            hint: c == null
                ? (independentMembership(context.read<SessionCubit>().state)
                      ? l10n.feedbackScreenshotNoteList
                      : l10n.feedbackScreenshotNote)
                : null,
            isThreeLine: true,
            value: state.sendScreenshot,
            onChanged: sending ? null : (on) => cubit.setSendScreenshot(on: on),
          ),
        ),
        // The disclosure is readable at full width and is never part of
        // the switch's hit target. Reading it must not opt anyone back in.
        if (c != null) ...[
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 8),
            child: Text(
              independentMembership(context.read<SessionCubit>().state)
                  ? l10n.feedbackScreenshotNoteList
                  : l10n.feedbackScreenshotNote,
              style: details,
            ),
          ),
          if (!state.sendScreenshot)
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 8),
              child: Semantics(
                liveRegion: true,
                child: Text(
                  l10n.feedbackScreenshotExcluded,
                  style: MarketType.row.copyWith(color: c.text),
                ),
              ),
            ),
        ],
        if (c == null)
          _Preview(png: png, sent: state.sendScreenshot)
        else
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 4, 20, 0),
            child: MarketAttachment(
              key: const ValueKey('feedback-screenshot-review'),
              previewKey: const ValueKey('feedback-screenshot-preview'),
              label: l10n.feedbackReviewScreenshot,
              png: png,
              included: state.sendScreenshot,
              onReview: sending ? null : () => unawaited(_review(png)),
            ),
          ),
      ] else if (fb2 &&
          widget.entryPoint == FeedbackEntryPoint.settings &&
          context.read<ScreenCapture?>()?.beforeMore != null)
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 10, 20, 0),
          child: Align(
            alignment: AlignmentDirectional.centerStart,
            child: OutlinedButton.icon(
              key: const ValueKey('feedback-add-screenshot'),
              style: c == null
                  ? OutlinedButton.styleFrom(minimumSize: const Size(48, 48))
                  : marketControl(c),
              onPressed: sending
                  ? null
                  : () {
                      // Read now: leaving More disposes it.
                      final shot = context.read<ScreenCapture?>()?.beforeMore;
                      if (shot != null) {
                        unawaited(_addScreenshot(shot));
                      }
                    },
              icon: const Icon(Icons.screenshot_outlined),
              label: Text(l10n.feedbackAddScreenshot),
            ),
          ),
        ),
      if (failed)
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 0),
          child: Semantics(
            key: _problem,
            liveRegion: true,
            child: Text(
              refused ? l10n.feedbackScreenshotRefused : l10n.feedbackFailed,
              key: const ValueKey('feedback-error'),
              style: c == null
                  ? TextStyle(color: scheme.error)
                  : MarketType.body.copyWith(color: c.error),
            ),
          ),
        ),
      if (c == null)
        Padding(
          padding: EdgeInsets.fromLTRB(
            20,
            14,
            20,
            16 + math.max(0, media.padding.bottom - keyboard),
          ),
          child: Align(
            alignment: AlignmentDirectional.centerEnd,
            child: FilledButton(
              key: sendKey,
              style: FilledButton.styleFrom(
                visualDensity: VisualDensity.standard,
                minimumSize: const Size(132, 52),
                padding: const EdgeInsets.symmetric(horizontal: 28),
                textStyle: const TextStyle(
                  fontFamily: HlFont.sans,
                  fontSize: 17,
                  fontWeight: FontWeight.w700,
                ),
              ),
              onPressed: submit,
              child: sending
                  ? Semantics(
                      label: l10n.feedbackSending,
                      child: const SizedBox.square(
                        dimension: 22,
                        child: CircularProgressIndicator(strokeWidth: 2.5),
                      ),
                    )
                  : Text(sendLabel),
            ),
          ),
        ),
    ];
    final form = Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: fields,
    );
    return Padding(
      padding: EdgeInsets.only(bottom: keyboard),
      child: Semantics(
        container: true,
        explicitChildNodes: true,
        label: c == null ? l10n.feedbackRow : l10n.marketSupportTeam,
        child: c == null
            ? SingleChildScrollView(
                child: KeyedSubtree(
                  key: const ValueKey('feedback-sheet'),
                  child: form,
                ),
              )
            : MarketFormSheet(
                key: const ValueKey('feedback-sheet'),
                header: MarketFormTitle(l10n.marketSupportTeam),
                actionsAfterForm: true,
                form: Padding(
                  padding: const EdgeInsets.symmetric(vertical: HlSpace.s3),
                  child: form,
                ),
                cancel: MarketButton(
                  key: const ValueKey('feedback-close'),
                  colors: c,
                  label: l10n.feedbackClose,
                  role: MarketRole.secondary,
                  onPressed: () => popIfCurrent(context, false),
                ),
                done: MarketButton(
                  key: sendKey,
                  colors: c,
                  label: sendLabel,
                  busyLabel: sending ? l10n.feedbackSending : null,
                  onPressed: submit,
                ),
              ),
      ),
    );
  }
}

class const _Category({
  required final FeedbackCategory category,
  required final String label,
  required final bool selected,
  required final VoidCallback? onPressed,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final key = ValueKey('feedback-category-${category.name}');
    if (activeMarketColors(context) case final c?) {
      return Semantics(
        selected: selected,
        child: TextButton.icon(
          key: key,
          style: marketControl(c, selected: selected),
          onPressed: onPressed,
          icon: Icon(
            selected ? Icons.check_circle : Icons.circle_outlined,
            size: 18,
          ),
          label: Text(label),
        ),
      );
    }
    return FocusRingChip(
      chip: ChoiceChip(
        key: key,
        label: Text(label),
        selected: selected,
        onSelected: onPressed == null ? null : (_) => onPressed?.call(),
      ),
    );
  }
}

/// The screenshot exactly as it would be stored; faded while switched off.
class const _Preview({required final Uint8List png, required final bool sent})
    extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final t = SnacklistColors.of(Theme.of(context).brightness);
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 4, 20, 0),
      child: Align(
        alignment: AlignmentDirectional.centerStart,
        child: AnimatedOpacity(
          opacity: sent ? 1 : 0.35,
          duration: hlMotion(context, HlDuration.short),
          child: Semantics(
            image: true,
            label: l10n.feedbackScreenshotPreview,
            child: Container(
              key: const ValueKey('feedback-screenshot-preview'),
              constraints: const BoxConstraints(maxHeight: 200, maxWidth: 200),
              decoration: BoxDecoration(
                border: Border.all(color: t.border),
                borderRadius: BorderRadius.circular(HlRadius.s),
              ),
              clipBehavior: Clip.antiAlias,
              child: Image.memory(
                png,
                fit: BoxFit.contain,
                gaplessPlayback: true,
                // Named once, by the Semantics around it.
                excludeFromSemantics: true,
              ),
            ),
          ),
        ),
      ),
    );
  }
}
