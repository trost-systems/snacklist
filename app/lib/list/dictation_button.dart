import 'dart:async';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/dictation.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/list_holds.dart';
import 'package:family_groceries/list/list_repository.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// The microphone in the add bar: fills [input] while the user speaks, then
/// adds what the server's splitter makes of the sentence. On failure the
/// text stays in the field. [onMessage] shows what happened.
class const DictationButton({
  required final Dictation dictation,
  required final TextEditingController input,
  required final ValueChanged<String> onMessage,

  /// Listening started (true) or ended (false).
  required final ValueChanged<bool> onListening,

  /// Back to typing once a sentence was handled.
  required final VoidCallback onDone,
  super.key,
}) extends StatefulWidget {
  @override
  State<DictationButton> createState() => _DictationButtonState();
}

class _DictationButtonState() extends State<DictationButton> {
  var _listening = false;

  /// Between a tap and listening: the recognizer asks for the microphone
  /// or checks its offline model, and a second tap would start a second
  /// session.
  var _preparing = false;

  void _setListening(bool listening) {
    setState(() => _listening = listening);
    widget.onListening(listening);
  }

  Future<void> _dictate() async {
    final dictation = widget.dictation;
    if (_listening) {
      await dictation.stop();
      return;
    }
    if (_preparing) {
      return;
    }
    final l10n = AppLocalizations.of(context);
    final cubit = context.read<ListCubit>();
    final language = SpokenLanguage.of(Localizations.localeOf(context));
    final before = widget.input.text;
    _preparing = true;
    final DictationProblem? problem;
    try {
      problem = await dictation.prepare(language);
    } finally {
      _preparing = false;
    }
    if (problem != null) {
      if (mounted) {
        widget.onMessage(_problem(l10n, problem));
      }
      return;
    }
    if (!mounted) {
      return;
    }
    _setListening(true);
    final dictated = await dictation.listen(
      onWords: (words) => widget.input.text = words,
    );
    if (!mounted) {
      return;
    }
    _setListening(false);
    final String text;
    switch (dictated) {
      case Heard(text: final heard):
        text = heard;
      case Cancelled():
        widget.input.text = before;
        return;
      case NothingHeard():
        widget.onMessage(l10n.dictationNothingHeard);
        return;
      case Refused(:final problem):
        widget.onMessage(_problem(l10n, problem));
        return;
    }
    final holds = context.read<ListHolds?>();
    String? held;
    String? named;
    // A phrase can name another list. Resolve against this shopper's
    // current grants and keep that list open until its own queue is sent.
    ListCubit? resolve(SpokenDestination destination) {
      if (!mounted || holds == null) {
        return null;
      }
      final session = context.read<SessionCubit?>()?.state;
      if (session is! InHousehold || session.userId != cubit.userId) {
        return null;
      }
      final grant = session.households
          .where(
            (h) =>
                h.id == destination.scope &&
                (h.listId == destination.id || h.sharingName != null),
          )
          .firstOrNull;
      if (grant == null) {
        return null;
      }
      named = grant.inviteTitle(l10n);
      held = grant.id;
      return holds.hold(grant.id);
    }

    try {
      final (:results, :truncated) = await cubit.addSpoken(
        text,
        language,
        resolve: resolve,
      );
      if (!mounted) {
        return;
      }
      if (results.isEmpty) {
        widget.onMessage(l10n.dictationNothingUnderstood);
      } else {
        if (widget.input.text == text) {
          widget.input.clear();
        }
        if (marketEnabled(context.read<Flags?>())) {
          cubit.spotlightItems({
            for (final result in results)
              if (result case Added(:final item)) item.id,
          });
        }
        widget.onMessage(
          [
            if (named case final list?) l10n.flatDictationTarget(list),
            _summary(l10n, results),
            if (truncated) l10n.dictationTooMany,
          ].join(' '),
        );
      }
    } on SpokenListUnavailable {
      if (mounted) {
        // Never leave an unresolved destination ready to submit as an
        // ordinary item on the list the microphone was opened from.
        if (widget.input.text == text) {
          widget.input.clear();
        }
        widget.onMessage(l10n.flatDictationUnavailable);
      }
    } on Exception {
      if (mounted) {
        widget.onMessage(l10n.dictationSplitFailed);
      }
    } finally {
      if (held case final id?) {
        holds?.release(id);
      }
    }
    // A tap while the server split this sentence may have started the
    // next one: the keyboard must not come up while it listens.
    if (!_listening && !_preparing) {
      widget.onDone();
    }
  }

  static String _problem(AppLocalizations l10n, DictationProblem problem) =>
      switch (problem) {
        DictationProblem.unavailable => l10n.dictationUnavailable,
        DictationProblem.noOfflineSpeech => l10n.dictationNoOfflineSpeech,
        DictationProblem.offlineSpeechDownloading =>
          l10n.dictationOfflineSpeechDownloading,
      };

  static String _summary(AppLocalizations l10n, List<AddResult> results) {
    final added = [
      for (final result in results)
        if (result case Added(:final item))
          // As Siri reads an add back: "Windeln Pampers Größe 3, Big Pack".
          [?item.quantity, item.name, ?item.brand, ?item.properties].join(' '),
    ];
    final existing = [
      for (final result in results)
        if (result case AlreadyOnList(:final item)) item.name,
    ];
    return [
      if (added.isNotEmpty) l10n.dictationAdded(added.join(', ')),
      if (existing.isNotEmpty) l10n.dictationAlreadyOnList(existing.join(', ')),
    ].join(' ');
  }

  static const _marketTarget = BoxConstraints.tightFor(
    width: HlSize.target,
    height: HlSize.target,
  );

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final market = marketEnabled(context.watch<Flags?>());
    if (market && _listening) {
      return Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          IconButton(
            key: const ValueKey('dictation-cancel'),
            tooltip: l10n.dictationCancel,
            icon: const Icon(Icons.stop),
            color: Theme.of(context).colorScheme.error,
            constraints: _marketTarget,
            // A colour brings its own focus fill; the theme's ring shows focus.
            focusColor: Colors.transparent,
            onPressed: () => unawaited(widget.dictation.cancel()),
          ),
          IconButton(
            key: const ValueKey('dictation-send'),
            tooltip: l10n.dictationSend,
            icon: const Icon(Icons.arrow_upward),
            constraints: _marketTarget,
            focusColor: Colors.transparent,
            onPressed: () => unawaited(widget.dictation.stop()),
          ),
        ],
      );
    }
    return IconButton(
      key: const ValueKey('dictation-button'),
      tooltip: _listening ? l10n.dictationStop : l10n.dictationStart,
      icon: Icon(_listening ? Icons.stop_circle : Icons.mic),
      color: _listening ? Theme.of(context).colorScheme.error : null,
      // A colour brings its own focus fill; the theme's ring shows focus.
      focusColor: Colors.transparent,
      onPressed: () => unawaited(_dictate()),
    );
  }
}
