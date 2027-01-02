import 'dart:async';
import 'dart:convert';

import 'package:family_groceries/analytics/events.dart';
import 'package:family_groceries/core/environment.dart';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:supabase_flutter/supabase_flutter.dart' show Supabase;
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

/// Only linking needs an account. Never attach a current (possibly
/// different) session to a guest capture or a delayed withdrawal.
Future<void> sendAnswerRequest(
  String? account,
  Map<String, Object> body,
) async {
  String? token;
  if (account != null) {
    final session = Supabase.instance.client.auth.currentSession;
    if (session == null || session.user.id != account) {
      return;
    }
    token = session.accessToken;
  }
  final response = await http
      .post(
        Uri.parse(
          '${Environment.supabaseUrl}/functions/v1/onboarding-answers?forceFunctionRegion=eu-central-1',
        ),
        headers: {
          'content-type': 'application/json',
          'apikey': Environment.supabasePublishableKey,
          if (token != null) 'authorization': 'Bearer $token',
        },
        body: jsonEncode(body),
      )
      .timeout(const Duration(seconds: 10));
  if (response.statusCode == 200) {
    if (jsonDecode(response.body) case {'ok': true}) {
      return;
    }
  }
  throw StateError('Answer request failed');
}

/// One durable slot. Replace the active receipt with a deletion request
/// in one write. Never overwrite an unacknowledged request with a new yes.
class OnboardingAnswers(
  final AnswerReceiptStore? store, {
  required final Future<void> Function(String?, Map<String, Object>) send,
}) extends ChangeNotifier {
  static const version = 'ob-r2-1';
  static const _active = '$version:proof:';
  static const _pending = '$version:withdraw:';
  String? _proof;
  String? _linkable;
  var _generation = 0;
  Timer? _retry;
  var _disposed = false;
  Future<void>? _capture;
  Future<void>? _saving;
  bool get granted => _proof != null;

  Future<void> load() async {
    final generation = _generation;
    final receipt = await store?.answerReceipt();
    if (receipt == null || _disposed) {
      return;
    }
    if (receipt.startsWith(_pending)) {
      unawaited(_erase(receipt));
    } else if (generation == _generation && receipt.startsWith(_active)) {
      _proof = receipt.substring(_active.length);
      notifyListeners();
    }
  }

  void stopLinking() {
    _generation++;
    _linkable = null;
  }

  Future<void> decide({
    required bool accept,
    required bool guest,
    required Shopper? shopper,
    required EntryMethod? method,
  }) async {
    stopLinking();
    final generation = _generation;
    if (!accept ||
        shopper == null && method == null ||
        granted ||
        await store?.answerReceipt() != null ||
        generation != _generation) {
      return;
    }
    final properties = <String, Object>{
      'household': ?shopper?.code,
      'list_entry': ?method?.name,
    };
    checkEvent('onboarding_answers', properties);
    final proof = const Uuid().v4();
    _saving = store?.saveAnswerReceipt('$_active$proof');
    await _saving;
    if (generation != _generation || _disposed) {
      return;
    }
    _proof = proof;
    _linkable = guest ? const Uuid().v4() : null;
    _capture = send(null, {
      'action': 'capture',
      'proof': proof,
      'link': ?_linkable,
      ...properties,
    });
    _capture?.ignore();
    notifyListeners();
  }

  Future<void> link(String account) async {
    final proof = _proof;
    final link = _linkable;
    if (proof == null || link == null) {
      return;
    }
    await _capture;
    final saved = await store?.answerReceipt();
    if (_linkable != link || store != null && saved != '$_active$proof') {
      return;
    }
    stopLinking();
    await send(account, {'action': 'link', 'proof': proof, 'link': link});
  }

  Future<void> withdraw() async {
    stopLinking();
    _proof = null;
    notifyListeners();
    try {
      await _saving;
      await _queueWithdrawal();
    } on Object {
      _schedule(_queueWithdrawal);
    }
  }

  Future<void> _queueWithdrawal() async {
    final receipt = await store?.answerReceipt();
    if (receipt == null || !receipt.startsWith(_active)) {
      return;
    }
    final pending = '$_pending${receipt.substring(_active.length)}';
    await store?.saveAnswerReceipt(pending);
    await _erase(pending);
  }

  Future<void> _erase(String pending) async {
    try {
      await send(null, {
        'action': 'withdraw',
        'proof': pending.substring(_pending.length),
      });
      if (await store?.answerReceipt() == pending) {
        await store?.saveAnswerReceipt(null);
      }
    } on Object {
      _schedule(() => _erase(pending));
    }
  }

  void _schedule(Future<void> Function() work) {
    if (!_disposed) {
      _retry?.cancel();
      _retry = Timer(const Duration(minutes: 1), () {
        unawaited(work().catchError((Object _) => _schedule(work)));
      });
    }
  }

  @override
  void dispose() {
    _disposed = true;
    stopLinking();
    _retry?.cancel();
    super.dispose();
  }
}
