import 'dart:io';

import 'package:family_groceries/design/market.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../list/list_preview.dart';
import '../more/more_harness.dart';
import 'entry_tour.dart';
import 'first_preview.dart';
import 'trip_preview.dart';

void main() {
  setUpAll(loadListFonts);
  setUpAll(fakeSupabase);
  for (final palette in MarketPalette.values) {
    for (final mode in Brightness.values) {
      final id = 'trip-${palette.name}-${mode.name}';
      if (Platform.environment['SCREENSHOT_DIR'] == null &&
          !{'trip-pickle-light', 'trip-berry-dark'}.contains(id)) {
        continue;
      }
      const size = Size(358, 780);
      const next = 'first-trip-next';
      const back = 'first-trip-back';
      const open = 'first-trip-try';
      final arrow = find.byType(BackButton).last;
      testWidgets('$id saved groceries to a free choice', (tester) async {
        final run = await pumpTrip(
          tester,
          palette: palette,
          brightness: mode,
          size: size,
        );
        final tour = EntryTour(tester, id);
        await tour.frame('list', {
          'dinner': firstKey(open),
          'dismiss': firstKey('first-trip-dismiss'),
          'listOnly': firstKey('first-trip-list'),
          'invite': firstKey('first-trip-invite'),
        });
        await tour.beat('open', firstKey(open), releaseAt: 6);
        await tour.frame('menu', {
          'toast': firstKey('first-meal-toast'),
          'pasta': firstKey('first-meal-pasta'),
          'menuClose': firstKey(back),
          'menuBack': arrow,
        });
        await tour.beat('meal', firstKey('first-meal-pasta'), releaseAt: 6);
        await tour.frame('pasta', {
          'spaghetti': firstKey('first-home-pasta'),
          'chooseMeal': firstKey(back),
          'pantryBack': arrow,
        });
        await tour.beat(
          'spaghetti',
          firstKey('first-home-pasta'),
          releaseAt: 6,
        );
        await tour.frame('salt', {'salt': firstKey('first-home-salt')});
        await tour.beat('salt', firstKey('first-home-salt'), releaseAt: 6);
        await tour.frame('tomatoes', {
          'tomatoes': firstKey('first-home-tomatoes'),
          'oneLeft': firstKey(next),
        });
        await tour.beat('preview', firstKey(next), releaseAt: 6);
        await tour.frame('one', {
          'oneAdd': firstKey(next),
          'oneLeave': firstKey(back),
          'edit': arrow,
        });
        await tour.beat('confirm', firstKey(next), releaseAt: 6);
        await tour.frame('result', {
          'plans': firstKey(next),
          'free': firstKey(back),
          'help': firstKey('first-trip-help'),
        });
        await tour.beat('free', firstKey(back), releaseAt: 6);
        await tour.frame('kept');
        tour.save('');
        expect(run.repo.rows, hasLength(2));
        expect(run.prices.reads, 0);
        expect(run.store.calls, isEmpty);
      });
      testWidgets('$id opt into plans after the free addition', (tester) async {
        final run = await pumpTrip(
          tester,
          palette: palette,
          brightness: mode,
          size: size,
        );
        final tour = EntryTour(tester, id);
        for (final k in [
          open,
          'first-meal-pasta',
          'first-home-pasta',
          'first-home-salt',
        ]) {
          await tapFirst(tester, k);
        }
        await tapFirst(tester, next);
        await tapFirst(tester, next);
        await tapFirst(tester, 'first-trip-help');
        await tour.frame('check', {
          'done': find.widgetWithText(TextButton, 'Done').last,
        });
        await tester.tap(find.widgetWithText(TextButton, 'Done').last);
        await tester.pumpAndSettle();
        await tapFirst(tester, next);
        await tour.frame('plans', {
          'lifetime': firstKey('premium-card-lifetime'),
          'buyYearly': firstKey('premium-buy-yearly'),
          'offerBack': arrow,
        });
        await tapFirst(tester, 'premium-card-lifetime');
        await tour.frame('life', {
          'annual': firstKey('premium-card-yearly'),
          'buyLifetime': firstKey('premium-buy-lifetime'),
          'lifeBack': arrow,
        });
        expect(firstKey('onboarding-paywall-not-now'), findsNothing);
        await tester.tap(arrow);
        await tester.pumpAndSettle();
        expect(run.app.onboarding.receipt, isNull);
        expect(run.app.onboarding.offerPaywall, isFalse);
        tour.save('-plans');
        expect(run.store.calls, isEmpty);
        expect(run.repo.rows, hasLength(2));
      });
      testWidgets('$id already have everything at home', (tester) async {
        final run = await pumpTrip(
          tester,
          palette: palette,
          brightness: mode,
          size: size,
        );
        final tour = EntryTour(tester, id);
        for (final k in [
          open,
          'first-meal-pasta',
          'first-home-pasta',
          'first-home-salt',
        ]) {
          await tapFirst(tester, k);
        }
        await tapFirst(tester, 'first-home-tomatoes');
        await tour.frame('covered', {'finish': firstKey(next)});
        await tapFirst(tester, next);
        await tour.frame('oil');
        tour.save('-pasta');
        expect(run.repo.rows, hasLength(1));
        expect(run.prices.reads, 0);
      });
      testWidgets('$id eggs on toast without a store', (tester) async {
        final run = await pumpTrip(
          tester,
          palette: palette,
          brightness: mode,
          size: size,
          hasStore: false,
        );
        final tour = EntryTour(tester, id);
        await tapFirst(tester, open);
        await tapFirst(tester, 'first-meal-toast');
        await tour.frame('toast', {
          'eggs': firstKey('first-home-eggs'),
          'chooseMeal': firstKey(back),
          'pantryBack': arrow,
        });
        await tapFirst(tester, 'first-home-eggs');
        await tour.frame('kitchen', {'preview': firstKey(next)});
        await tapFirst(tester, next);
        await tour.frame('preview', {
          'add': firstKey(next),
          'leave': firstKey(back),
          'edit': arrow,
        });
        await tapFirst(tester, next);
        await tour.frame('toastDone', {'toastBack': firstKey(back)});
        await tapFirst(tester, back);
        await tour.frame('toastList');
        tour.save('-toast');
        expect(run.repo.rows, hasLength(3));
        expect(run.prices.reads, 0);
      });
      testWidgets('$id a free hands-free example', (tester) async {
        final run = await pumpTrip(
          tester,
          items: ['Toothpaste'],
          palette: palette,
          brightness: mode,
          size: size,
        );
        final tour = EntryTour(tester, id);
        await tour.frame('paste', {'voice': firstKey(open)});
        await tapFirst(tester, open);
        await tour.frame('speaker', {
          'phone': firstKey('first-trip-phone'),
          'voiceBack': arrow,
          'voiceDone': firstKey(back),
        });
        await tapFirst(tester, 'first-trip-phone');
        await tour.frame('phone', {'speaker': firstKey('first-trip-speaker')});
        await tapFirst(tester, back);
        await tour.frame('pasteOnly');
        tour.save('-voice');
        expect(run.prices.reads, 0);
      });
      testWidgets('$id invite from the first prompt', (tester) async {
        final run = await pumpTrip(
          tester,
          palette: palette,
          brightness: mode,
          size: size,
        );
        final tour = EntryTour(tester, id);
        await tapFirst(tester, 'first-trip-invite');
        await tour.frame('invite', {'inviteClose': firstKey('switcher-close')});
        tour.save('-invite');
        expect(run.prices.reads, 0);
      });
    }
  }
}
