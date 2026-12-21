import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/household/invite_repository.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../list/item_targets.dart';
import '../list/list_preview.dart';
import '../more/more_harness.dart';
import 'entry_tour.dart';
import 'first_preview.dart';

Finder _remove(String item) => find.descendant(
  of: firstKey('onboarding-need-item-$item'),
  matching: find.byType(IconButton),
);

void main() {
  setUpAll(loadListFonts);
  setUpAll(fakeSupabase);
  testWidgets(
    'a returning visitor recognises the last drop in the first draft',
    (tester) async {
      // This device has already answered the optional usage question.
      final o = await pumpFirstStart(tester, providers: true);
      final tour = EntryTour(tester, 'first-pickle-light');
      await tour.beat('begin', firstKey('start-go'));
      await tour.beat('choose', firstKey('first-add-Olive oil'));
      expect(o.onboarding.state?.items.single.text, 'Olive oil');
      expect(o.backend.items, isEmpty);
      await tour.beat('save', firstKey('onboarding-private-list'));
      expect(firstKey('onboarding-account'), findsOneWidget);
      expect(o.backend.items, isEmpty);
    },
  );
  for (final palette in MarketPalette.values) {
    for (final brightness in Brightness.values) {
      final id = 'first-${palette.name}-${brightness.name}';
      testWidgets('$id from a last drop to a private draft', (tester) async {
        final o = await pumpFirstStart(
          tester,
          palette: palette,
          brightness: brightness,
          consent: false,
          providers: true,
        );
        final tour = EntryTour(tester, id);
        await tour.frame('welcome', {
          'begin': firstKey('start-go'),
          'login': firstKey('start-log-in'),
        });
        await tapFirst(tester, 'start-go');
        await tour.frame('privacy', {
          for (final answer in ['accept', 'decline'])
            answer: firstKey('analytics-consent-$answer'),
        });
        await tapFirst(tester, 'analytics-consent-decline');
        const choices = {
          'oil': 'Olive oil',
          'milk': 'Milk',
          'salt': 'Salt',
          'paste': 'Toothpaste',
        };
        final proceed = firstKey('onboarding-private-list');
        final back = find.byType(BackButton);
        await tour.frame('first', {
          for (final item in choices.entries)
            item.key: firstKey('first-add-${item.value}'),
          'type': firstKey('first-field'),
          'startEmpty': proceed,
          'joinEmpty': firstKey('onboarding-join-existing'),
        });
        await tapFirst(tester, 'first-field');
        await tour.frame('staples', {
          'write': firstKey('onboarding-need-field'),
          'close': firstKey('add-sheet-grabber'),
          'suggestOil': firstKey('first-choice-0'),
        });
        await tester.enterText(firstKey('onboarding-need-field'), '2 bananas');
        await tester.pumpAndSettle();
        await tour.frame('suggest', {
          'choose': firstKey('first-choice-0'),
          'cancelType': firstKey('add-sheet-grabber'),
        });
        await tapFirst(tester, 'first-choice-0');
        await tour.frame('typed', {
          'continuetyped': proceed,
          'removetyped': _remove('2 bananas'),
        });
        await tester.tap(_remove('2 bananas'));
        await tester.pumpAndSettle();
        for (final item in choices.entries.skip(1)) {
          await tapFirst(tester, 'first-add-${item.value}');
          expect(o.onboarding.state?.items.single.text, item.value);
          await tour.frame(item.key, {
            'continue${item.key}': proceed,
            'remove${item.key}': _remove(item.value),
          });
          await tester.tap(_remove(item.value));
          await tester.pumpAndSettle();
        }
        await tapFirst(tester, 'first-add-Olive oil');
        final original = o.onboarding.state!.items.single;
        await tour.frame('draft', {
          'save': proceed,
          'options': firstKey('first-options'),
          'remove': _remove('Olive oil'),
          'join': firstKey('onboarding-join-existing'),
        });
        await tapFirst(tester, 'onboarding-private-list');
        await tour.frame('account', {'accountBack': back});
        await tester.tap(back);
        await tester.pumpAndSettle();
        await tapFirst(tester, 'first-options');
        await tour.frame('options', {
          'store': firstKey('onboarding-store-REWE'),
          'dismiss': firstKey('first-options-cancel'),
          'plain': firstKey('first-options-done'),
        });
        await tapFirst(tester, 'onboarding-store-REWE');
        await tour.frame('picked', {
          'unpick': firstKey('onboarding-store-REWE'),
          'cancel': firstKey('first-options-cancel'),
          'apply': firstKey('first-options-done'),
        });
        await tapFirst(tester, 'first-options-done');
        await tour.frame('named', {
          'saveNamed': proceed,
          'edit': firstKey('first-options'),
        });
        expect(o.onboarding.state?.items, [original]);
        expect(o.backend.items, isEmpty);
        o.invites.publicAnswers['ABCD2345'] = const PublicInviteOpen(
          household: 'Cabin trip',
          inviter: 'Sam',
          members: 3,
          openItems: 2,
          premium: false,
          independent: true,
        );
        await tapFirst(tester, 'onboarding-join-existing');
        await tour.frame('join', {
          'writeCode': firstKey('join-code-field'),
          'goBack': back,
        });
        await tester.enterText(firstKey('join-code-field'), 'ABCD2345');
        await tester.pumpAndSettle();
        await tour.frame('code', {
          'useCode': firstKey('join-code-join'),
          'leave': back,
        });
        await tapFirst(tester, 'join-code-join');
        await tour.frame('confirm', {
          'keep': firstKey('market-cancel'),
          'discard': firstKey('market-confirm'),
        });
        expect(o.pending.code, isNull);
        expect(o.onboarding.state?.items, [original]);
        await tapFirst(tester, 'market-confirm');
        await tour.frame('invite');
        expect(o.onboarding.state, isNull);
        expect(o.pending.code, 'ABCD2345');
        expect(o.session.joins, isEmpty);
        expect(o.backend.items, isEmpty);
        tour.save('');
      });

      testWidgets('$id sign in directly', (tester) async {
        await pumpFirstStart(
          tester,
          palette: palette,
          brightness: brightness,
          providers: true,
        );
        await tapFirst(tester, 'start-log-in');
        await shoot('$id-login');
      });

      testWidgets('$id one tap from empty, check and restore', (tester) async {
        await pumpFirstList(tester, palette: palette, brightness: brightness);
        final tour = EntryTour(tester, id);
        final add = firstKey('first-add-Olive oil');
        final close = firstKey('add-sheet-grabber');
        final check = checkboxForItem('Olive oil');
        final undo = find.byType(SnackBarAction);
        await tour.frame('empty', {'add': add});
        await tour.beat('add', add);
        expect(tester.testTextInput.isVisible, isFalse);
        await tour.frame('saved', {'collapse': close});
        await tour.beat('collapse', close);
        await tour.frame('list', {'tick': check});
        await tour.beat('tick', check);
        expect(firstKey('list-caught-up'), findsOneWidget);
        await tour.frame('done', {'undo': undo});
        await tour.beat('undo', undo);
        expect(firstKey('first-add-Olive oil'), findsNothing);
        expect(check, findsOneWidget);
        await tour.frame('restored', {'retick': check});
        tour.save('-live');
      });
    }
  }
}
