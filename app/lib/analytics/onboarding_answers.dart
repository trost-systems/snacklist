import 'package:family_groceries/analytics/events.dart';
import 'package:flutter/foundation.dart';
import 'package:uuid/uuid.dart';

abstract interface class AnswerReceiptStore() {
  Future<String?> answerReceipt();
  Future<void> saveAnswerReceipt(String? receipt);
}

enum Shopper(final String code) {
  turns('turns'),
  together('together'),
  alone('just_me'),
}

enum EntryMethod() {
  typed,
  pasted,
}

/// Isolated from the ordinary SDK, its persistent queue and automatic identity.
/// The receipt has no answers. Link authority lives only in this onboarding.
class OnboardingAnswers(
  final AnswerReceiptStore? store, {
  required final Future<void> Function(String, Map<String, Object>) send,
}) extends ChangeNotifier {
  static const version = 'ob-r2-1';
  String? _receipt;
  String? _linkable;
  var _generation = 0;
  DateTime? _expires;

  bool get granted => _receipt != null;

  Future<void> load() async {
    final generation = _generation;
    final receipt = await store?.answerReceipt();
    if (generation == _generation && receipt != null) {
      _receipt = receipt;
      notifyListeners();
    }
  }

  void stopLinking() {
    _generation++;
    _linkable = null;
    _expires = null;
  }

  Future<void> decide({
    required bool accept,
    required bool guest,
    required Shopper? shopper,
    required EntryMethod? method,
  }) async {
    stopLinking();
    if (!accept || shopper == null && method == null) {
      return;
    }
    final properties = <String, Object>{
      'household': ?shopper?.code,
      'list_entry': ?method?.name,
    };
    checkEvent('onboarding_answers', properties);
    final id = const Uuid().v4();
    final receipt = '$version:$id';
    final generation = _generation;
    await store?.saveAnswerReceipt(receipt);
    if (generation != _generation) {
      return;
    }
    _receipt = receipt;
    if (guest) {
      _linkable = id;
      final now = DateTime.now().toUtc();
      _expires = DateTime.utc(
        now.year + 1,
        now.month,
        now.day,
        now.hour,
        now.minute,
      );
    }
    notifyListeners();
    send('onboarding_answers', {'distinct_id': id, ...properties}).ignore();
  }

  Future<void> link(String account) async {
    final id = _linkable;
    if (id == null ||
        _receipt != '$version:$id' ||
        !_expires!.isAfter(DateTime.now())) {
      return;
    }
    final saved = await store?.answerReceipt();
    if (_linkable != id || store != null && saved != _receipt) {
      return;
    }
    stopLinking();
    // Separate namespace so ordinary analytics cannot identify these answers.
    await send(r'$identify', {
      'distinct_id': 'ob-r2:$account',
      r'$anon_distinct_id': id,
    });
  }

  Future<void> withdraw() async {
    stopLinking();
    _receipt = null;
    notifyListeners();
    // Remote erasure requires a privileged backend (see docs/ANALYTICS.md).
    await store?.saveAnswerReceipt(null);
  }
}
