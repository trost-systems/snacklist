import 'dart:async';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/localizations.dart';
import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_form.dart';
import 'package:family_groceries/design/market_setup.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/name_dialog.dart';
import 'package:family_groceries/settings/access_screen.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../settings/access_screen_test.dart' show FakeAccessRepository;
import 'fonts.dart';
import 'market_fixture.dart';

Future<void> _pump(WidgetTester tester, Widget body, double scale) async {
  // Below 360 the dialog's minimum width fills the available space.
  // Leave enough room to trigger its intrinsic measurement pass.
  tester.view
    ..devicePixelRatio = 1
    ..physicalSize = const Size(358, 780);
  addTearDown(tester.view.reset);
  tester.platformDispatcher.textScaleFactorTestValue = scale;
  addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
  await tester.pumpWidget(
    BlocProvider(
      create: (_) => Flags(forced: const {...marketFlags, publicApiFlag}),
      child: MaterialApp(
        theme: appTheme(Brightness.light),
        locale: const Locale('de'),
        localizationsDelegates: appLocalizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: MarketSetupPage(
          palette: MarketPalette.berry,
          title: 'Zugriff',
          body: body,
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  setUpAll(loadAppFonts);

  testWidgets('a dialog label wraps without changing the field name', (
    tester,
  ) async {
    const label = 'Einkaufserinnerungen';
    String? saved;
    await _pump(
      tester,
      Builder(
        builder: (context) => TextButton(
          onPressed: () => unawaited(
            showNameDialog(
              context,
              title: 'Neue Liste',
              confirm: 'Erstellen',
              label: label,
              save: (name) async {
                saved = name;
                return true;
              },
            ),
          ),
          child: const Text('Neu'),
        ),
      ),
      3.1,
    );
    await tester.tap(find.text('Neu'));
    await tester.pumpAndSettle();
    final field = find.byType(TextField);
    expect(MarketScope.maybeOf(tester.element(field)), MarketPalette.berry);
    final heading = find.descendant(
      of: find.byType(MarketLabel),
      matching: find.byType(HlWordWrapText),
    );
    expect(tester.getSize(heading).width, tester.getSize(field).width);
    expect(find.textContaining('-\n'), findsOneWidget);
    expect(tester.getSemantics(find.byType(EditableText)).label, label);
    await tester.enterText(field, 'Woche');
    await tester.testTextInput.receiveAction(TextInputAction.done);
    await tester.pumpAndSettle();
    expect(saved, 'Woche');
  });

  for (final id in ['access-token-create', 'api-create']) {
    testWidgets('Market opens the $id name field at large type', (
      tester,
    ) async {
      final repo = FakeAccessRepository();
      await _pump(tester, AccessScreen(repositories: (_) => repo), 2);
      final advanced = find.byKey(const ValueKey('access-advanced'));
      await tester.scrollUntilVisible(advanced.hitTestable(), 200);
      await tester.pumpAndSettle();
      await tester.tap(advanced);
      await tester.pumpAndSettle();
      final create = find.byKey(ValueKey(id));
      await tester.scrollUntilVisible(create.hitTestable(), 300);
      await tester.pumpAndSettle();
      await tester.tap(create);
      await tester.pumpAndSettle();
      final field = find.byType(TextField);
      expect(MarketScope.maybeOf(tester.element(field)), MarketPalette.berry);
      await tester.enterText(field, 'Küche');
      await tester.pumpAndSettle();
      expect(tester.getSemantics(find.byType(EditableText)).label, 'Name');
      await tester.tap(find.text('Abbrechen'));
      await tester.pumpAndSettle();
      expect(field, findsNothing);
      expect(repo.apiNames, isEmpty);
    });
  }
}
