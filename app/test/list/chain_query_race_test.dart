import 'dart:async';

import 'package:family_groceries/core/localizations.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/chain_picker.dart';
import 'package:family_groceries/list/chain_suggestions.dart';
import 'package:family_groceries/list/retailer.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'retailer_fixtures.dart';

void main() {
  testWidgets('suggestions hide old choices and reject repeated-query races', (
    tester,
  ) async {
    final requests = <Completer<List<RetailerMatch>>>[];
    final picked = <RetailerMatch>[];
    var query = '';
    await tester.pumpWidget(
      MaterialApp(
        localizationsDelegates: appLocalizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          body: StatefulBuilder(
            builder: (context, setState) => Column(
              children: [
                TextField(onChanged: (value) => setState(() => query = value)),
                ChainSuggestions(
                  text: query,
                  match: (_) {
                    final request = Completer<List<RetailerMatch>>();
                    requests.add(request);
                    return request.future;
                  },
                  onPick: picked.add,
                ),
              ],
            ),
          ),
        ),
      ),
    );
    Future<void> type(String text) async {
      await tester.enterText(find.byType(TextField), text);
      await tester.pump();
      await tester.pump(chainSuggestionDelay);
    }

    final reweRow = find.byKey(const ValueKey('chain-suggestion-rewe-DE'));
    await type('Re');
    requests[0].complete([const RetailerMatch(rewe, exact: false)]);
    await tester.pumpAndSettle();
    expect(reweRow, findsOneWidget);
    final oldTap = tester
        .widget<Semantics>(
          find.descendant(of: reweRow, matching: find.byType(Semantics)).first,
        )
        .properties
        .onTap;
    await type('Li');
    expect(reweRow, findsNothing);
    oldTap?.call();
    expect(picked, isEmpty);
    await type('Re');
    requests[1].complete([const RetailerMatch(lidl, exact: false)]);
    await tester.pump();
    expect(
      find.byKey(const ValueKey('chain-suggestion-lidl-DE')),
      findsNothing,
    );
    requests[2].complete([const RetailerMatch(rewe, exact: false)]);
    await tester.pumpAndSettle();
    await type('Li');
    await type('Re');
    await type('Li');
    await type('Re');
    requests[6].complete([const RetailerMatch(rewe, exact: false)]);
    await tester.pumpAndSettle();
    requests[4].complete([const RetailerMatch(lidl, exact: false)]);
    await tester.pumpAndSettle();
    expect(reweRow, findsOneWidget);
    expect(
      find.byKey(const ValueKey('chain-suggestion-lidl-DE')),
      findsNothing,
    );
    await tester.tap(reweRow);
    expect(picked.single.retailer, rewe);
    await type('R');
    expect(reweRow, findsNothing);
  });

  testWidgets('Market chain picker drops stale matches and selects latest', (
    tester,
  ) async {
    final requests = <Completer<List<RetailerMatch>>>[];
    Retailer? selected;
    await tester.pumpWidget(
      MaterialApp(
        localizationsDelegates: appLocalizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: MarketSurface(
          palette: MarketPalette.pickle,
          child: Scaffold(
            body: Builder(
              builder: (context) => TextButton(
                onPressed: () async {
                  selected = await showChainPicker(
                    context,
                    list: () async => const [lidl, rewe],
                    match: (_) {
                      final request = Completer<List<RetailerMatch>>();
                      requests.add(request);
                      return request.future;
                    },
                  );
                },
                child: const Text('Open'),
              ),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.text('Open'));
    await tester.pumpAndSettle();
    final field = find.byKey(const ValueKey('chain-picker-search'));
    Future<void> type(String text) async {
      await tester.enterText(field, text);
      await tester.pump();
      await tester.pump(chainSuggestionDelay);
    }

    final row = find.byKey(const ValueKey('chain-pick-rewe-DE'));
    await type('alias');
    requests[0].complete([const RetailerMatch(rewe, exact: false)]);
    await tester.pumpAndSettle();
    expect(row, findsOneWidget);
    final oldTap = tester.widget<MarketChainChoice>(row).onTap;
    await type('other');
    expect(row, findsNothing);
    oldTap();
    await tester.pump();
    expect(selected, isNull);
    await type('alias');
    requests[1].complete([const RetailerMatch(lidl, exact: false)]);
    await tester.pump();
    expect(find.byKey(const ValueKey('chain-pick-lidl-DE')), findsNothing);
    requests[2].complete([const RetailerMatch(rewe, exact: false)]);
    await tester.pumpAndSettle();
    await type('other');
    await type('alias');
    await type('other');
    await type('alias');
    requests[6].complete([const RetailerMatch(rewe, exact: false)]);
    await tester.pumpAndSettle();
    requests[4].complete([const RetailerMatch(lidl, exact: false)]);
    await tester.pumpAndSettle();
    expect(row, findsOneWidget);
    expect(find.byKey(const ValueKey('chain-pick-lidl-DE')), findsNothing);
    await tester.tap(row);
    await tester.pumpAndSettle();
    expect(selected, rewe);
  });
}
