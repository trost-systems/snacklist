import 'dart:async';

import 'package:family_groceries/analytics/onboarding_answers.dart';
import 'package:flutter_test/flutter_test.dart';

class _Store() implements AnswerReceiptStore {
  String? value;
  @override
  Future<String?> answerReceipt() async => value;
  @override
  Future<void> saveAnswerReceipt(String? receipt) async {
    value = receipt;
  }
}

Future<void> _accept(OnboardingAnswers answers) => answers.decide(
  accept: true,
  guest: true,
  shopper: Shopper.turns,
  method: EntryMethod.typed,
);

void main() {
  test(
    'offline withdrawal replaces consent before sending and survives restart',
    () async {
      final store = _Store();
      final actions = <Object?>[];
      final first = OnboardingAnswers(
        store,
        send: (account, body) async {
          actions.add(body['action']);
          if (body['action'] == 'withdraw') {
            expect(store.value, contains('withdraw'));
            throw StateError('offline');
          }
        },
      );
      await _accept(first);
      final receipt = store.value!;
      expect(receipt, isNot(contains('turns')));
      await first.withdraw();
      expect(first.granted, isFalse);
      await first.link('other');
      await _accept(first);
      expect(actions, ['capture', 'withdraw']);
      first.dispose();

      final done = Completer<void>();
      final restored = OnboardingAnswers(
        store,
        send: (account, body) async {
          expect(account, isNull);
          expect(body, {
            'action': 'withdraw',
            'proof': receipt.split(':').last,
          });
          await done.future;
        },
      );
      addTearDown(restored.dispose);
      await restored.load();
      expect(restored.granted, isFalse);
      expect(store.value, contains('withdraw'));
      done.complete();
      await pumpEventQueue();
      expect(store.value, isNull);
    },
  );

  test(
    'withdraw during capture cancels waiting identify and rotates the proof',
    () async {
      final store = _Store();
      final capture = Completer<void>();
      final actions = <Object?>[];
      final answers = OnboardingAnswers(
        store,
        send: (account, body) async {
          actions.add(body['action']);
          if (body['action'] == 'capture') {
            await capture.future;
          }
        },
      );
      addTearDown(answers.dispose);
      await _accept(answers);
      final receipt = store.value;
      final linking = answers.link('account');
      await answers.withdraw();
      capture.complete();
      await linking;
      await _accept(answers);
      expect(store.value, isNot(receipt));
      expect(actions, ['capture', 'withdraw', 'capture']);
    },
  );
}
