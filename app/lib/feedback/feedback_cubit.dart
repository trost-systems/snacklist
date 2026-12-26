import 'dart:async';

import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/feedback/feedback_context.dart';
import 'package:family_groceries/feedback/feedback_repository.dart';
import 'package:flutter/foundation.dart' show immutable;
import 'package:flutter/services.dart' show Uint8List;
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:uuid/uuid.dart';

enum FeedbackStatus() {
  editing,
  sending,

  /// The last send got no answer or an error; the note is still here.
  failed,

  /// Storage turned the screenshot down; the note is still here, and
  /// switching the screenshot off sends it.
  screenshotRefused,

  /// The server has it. The next [FeedbackCubit.open] starts a new note.
  sent,
}

/// The note being written. Its text, kind and contact survive closing the
/// form (until it is sent or someone else signs in), so a closed form loses
/// nothing. The attachments belong to one opening (job 267): a shake offers
/// its [screen], a screenshot comes from the annotator.
@immutable
class const FeedbackState({
  final String message = '',
  final FeedbackCategory? category,
  final bool contactOk = false,
  final FeedbackStatus status = FeedbackStatus.editing,

  /// The screen's name a shake offers; null from More's row.
  final String? screen,
  final bool sendScreen = true,

  /// The marked-up screenshot, a PNG; null when none is attached.
  final Uint8List? screenshot,
  final bool sendScreenshot = true,
}) {
  /// Characters as the database counts them.
  int get length => feedbackLength(message);

  bool get tooLong => length > maxFeedbackLength;

  bool get canSend =>
      length > 0 &&
      !tooLong &&
      status != FeedbackStatus.sending &&
      status != FeedbackStatus.sent;

  /// The screen name that goes along: offered and switched on.
  String? get sentScreen => sendScreen ? screen : null;

  /// The screenshot that goes along: attached and switched on.
  Uint8List? get sentScreenshot => sendScreenshot ? screenshot : null;

  FeedbackState copyWith({
    String? message,
    FeedbackCategory? Function()? category,
    bool? contactOk,
    FeedbackStatus? status,
    Uint8List? screenshot,
    bool? sendScreen,
    bool? sendScreenshot,
  }) => FeedbackState(
    message: message ?? this.message,
    category: category == null ? this.category : category(),
    contactOk: contactOk ?? this.contactOk,
    status: status ?? this.status,
    screen: screen,
    sendScreen: sendScreen ?? this.sendScreen,
    screenshot: screenshot ?? this.screenshot,
    sendScreenshot: sendScreenshot ?? this.sendScreenshot,
  );
}

/// The feedback form's state (job 21): one note, one id, sent at most
/// once. A double tap sends once; Retry after a failure sends the same id,
/// so a note whose answer was lost is still one row; changing the note
/// after a failure makes it a new one. `feedback_submitted` goes out
/// only after the server has the note, once per id.
class FeedbackCubit(
  final FeedbackRepository _repository, {
  final Analytics? analytics,
  String Function()? newId,
}) extends Cubit<FeedbackState> {
  this : super(const FeedbackState());

  final String Function() _newId = newId ?? const Uuid().v4;
  late String _id = _newId();
  String? _owner;
  final _tracked = <String>{};

  /// The id the next send uses; for tests.
  String get id => _id;

  bool sendingFor(String? userId) =>
      _owner == userId && state.status == FeedbackStatus.sending;

  /// A pending submit belongs to the account that confirmed its contents.
  /// Leaving the form does not discard the draft. Leaving the account does.
  void accountChanged(String? userId) {
    if (userId != _owner) {
      _owner = userId;
      _id = _newId();
      emit(const FeedbackState());
    }
  }

  /// The form opens for [userId] with this opening's attachments: the
  /// [screen] a shake offers and the marked-up [screenshot]. A sent note,
  /// or one of another account, gives way to a blank one.
  void open({required String? userId, String? screen, Uint8List? screenshot}) {
    if (userId != _owner || state.status == FeedbackStatus.sent) {
      _owner = userId;
      _id = _newId();
      emit(FeedbackState(screen: screen, screenshot: screenshot));
    } else if (screen != state.screen ||
        !identical(screenshot, state.screenshot) ||
        !state.sendScreen ||
        !state.sendScreenshot) {
      _change(
        FeedbackState(
          message: state.message,
          category: state.category,
          contactOk: state.contactOk,
          screen: screen,
          screenshot: screenshot,
        ),
      );
    }
  }

  /// Attaches [png], the marked-up screenshot, and switches it on.
  void attach(Uint8List png) =>
      _change(state.copyWith(screenshot: png, sendScreenshot: true));

  /// Edits change only these bytes. An excluded attachment stays excluded,
  /// and a stale editor cannot replace a different draft's picture.
  void revise(Uint8List original, Uint8List revised) {
    if (!isClosed && identical(state.screenshot, original)) {
      _change(state.copyWith(screenshot: revised));
    }
  }

  void setSendScreen({required bool on}) {
    if (on != state.sendScreen) {
      _change(state.copyWith(sendScreen: on));
    }
  }

  void setSendScreenshot({required bool on}) {
    if (on != state.sendScreenshot) {
      _change(state.copyWith(sendScreenshot: on));
    }
  }

  void edit(String message) {
    if (message != state.message) {
      _change(state.copyWith(message: message));
    }
  }

  /// Picks [category], or clears it when it is the one picked.
  void pick(FeedbackCategory category) => _change(
    state.copyWith(
      category: () => state.category == category ? null : category,
    ),
  );

  void setContact({required bool ok}) {
    if (ok != state.contactOk) {
      _change(state.copyWith(contactOk: ok));
    }
  }

  Future<bool> send(FeedbackContext facts) => sendWith(() => facts);

  /// Freeze the exact draft before reading device information. The user can
  /// leave the sheet or switch accounts while either operation is pending.
  Future<bool> sendWith(FutureOr<FeedbackContext> Function() prepare) async {
    if (isClosed || !state.canSend) {
      return false;
    }
    final id = _id;
    final author = _owner;
    final pending = state.copyWith(status: FeedbackStatus.sending);
    emit(pending);
    bool current() => !isClosed && identical(state, pending);

    final FeedbackContext facts;
    try {
      final result = prepare();
      facts = result is Future<FeedbackContext> ? await result : result;
      if (!current()) {
        return false;
      }
      await _repository.submit(
        FeedbackSubmission(
          id: id,
          author: author,
          message: pending.message.trim(),
          category: pending.category,
          contactOk: pending.contactOk,
          context: facts.screen == pending.sentScreen
              ? facts
              : facts.withScreen(pending.sentScreen),
          screenshot: pending.sentScreenshot,
        ),
      );
    } on Object catch (error) {
      if (current()) {
        if (error is FeedbackIdTaken) {
          _id = _newId();
        }
        emit(
          pending.copyWith(
            status: error is FeedbackScreenshotRefused
                ? FeedbackStatus.screenshotRefused
                : FeedbackStatus.failed,
          ),
        );
      }
      return false;
    }
    if (!current()) {
      return false;
    }
    if (_tracked.add(id)) {
      analytics?.track('feedback_submitted', {
        'category': pending.category?.name ?? 'none',
        'entry_point': facts.entryPoint.name,
        'screen': ?pending.sentScreen,
        'contact_ok': pending.contactOk,
        'screenshot': pending.sentScreenshot != null,
      });
    }
    emit(pending.copyWith(status: FeedbackStatus.sent));
    return true;
  }

  /// A change after a failure is a different note: it gets its own id, so
  /// a first try that did arrive is not taken for it.
  void _change(FeedbackState next) {
    if (state.status == FeedbackStatus.sending ||
        state.status == FeedbackStatus.sent) {
      return;
    }
    if (state.status
        case FeedbackStatus.failed || FeedbackStatus.screenshotRefused) {
      _id = _newId();
    }
    emit(next.copyWith(status: FeedbackStatus.editing));
  }
}
