import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/language.dart';
import 'package:family_groceries/core/localizations.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/design/look.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/sticker.dart';
import 'package:family_groceries/household/household_kind.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:family_groceries/tips/hint_views.dart';
import 'package:family_groceries/tips/hints.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../design/market_fixture.dart';
import '../list/list_preview.dart';
import '../more/more_harness.dart';

Finder _key(String id) => find.byKey(ValueKey(id));

void _scale(WidgetTester tester, double scale) {
  tester.platformDispatcher.textScaleFactorTestValue = scale;
  addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
}

Future<More> _open(
  WidgetTester tester,
  String path, {
  bool wide = false,
  bool market = true,
}) {
  final preference = MarketPreference(
    PaletteCache(name: MarketPalette.berry.name),
  );
  addTearDown(preference.close);
  const home = Household(
    id: 'club',
    name: 'Orchard',
    kind: HouseholdKind.club,
    isDefault: true,
    role: HouseholdRole.owner,
  );
  _scale(tester, wide ? 1 : 2);
  return pumpMore(
    tester,
    app: true,
    showDebugBanner: false,
    location: path,
    preference: preference,
    initial: const InHousehold('sample', home, [home]),
    size: wide ? const Size(1200, 820) : const Size(320, 568),
    language: wide ? AppLanguage.en : AppLanguage.de,
    deviceBrightness: wide ? Brightness.light : Brightness.dark,
    flags: {if (market) ...marketFlags, listDeclutterFlag, hideCategoriesFlag},
    seed: (repo) {
      repo
        ..me = 'sample'
        ..members = const [
          Member(id: 'sample', displayName: 'Sam', role: 'owner'),
        ]
        ..remoteAdd('Olivenöl', storeId: 'lidl');
    },
  );
}

Future<void> _reach(
  WidgetTester tester,
  Finder button,
  String label, {
  bool icon = false,
}) async {
  await Scrollable.ensureVisible(tester.element(button), alignment: .5);
  await tester.pumpAndSettle();
  expect(button.hitTestable(), findsOneWidget);
  expect(tester.getSize(button).shortestSide, greaterThanOrEqualTo(48));
  expect(
    tester.getSemantics(button),
    isSemantics(
      label: icon ? null : label,
      tooltip: icon ? label : null,
      isButton: true,
      hasTapAction: true,
    ),
  );
}

void main() {
  setUpAll(loadListFonts);
  setUpAll(fakeSupabase);
  setUp(() => appLook = Look.soft);
  tearDown(() => appLook = Look.hex);

  testWidgets('At 200% each open step keeps its own line and action', (
    tester,
  ) async {
    await _open(tester, listPath);
    final t = AppLocalizations.of(tester.element(_key('list-hint')));
    expect(
      find.bySemanticsLabel(t.checklistDone(t.checklistStarted)),
      findsOneWidget,
    );
    for (final (id, line, label) in [
      ('invite', t.checklistInviteBody('club'), t.hintInviteAction),
      ('assistant', t.checklistAssistantBody, t.checklistOpen),
    ]) {
      final row = _key('checklist-$id');
      final button = find.descendant(
        of: row,
        matching: find.byType(MarketAction),
      );
      await _reach(tester, button, label);
      expect(
        tester.getTopLeft(button).dy,
        greaterThan(tester.getBottomLeft(findLabel(line)).dy),
      );
    }
    await _reach(
      tester,
      _key('list-hint-dismiss'),
      t.checklistDismiss,
      icon: true,
    );
    await tester.tap(_key('list-hint-dismiss'));
    await tester.pumpAndSettle();
    expect(_key('list-hint'), findsNothing);
    expect(find.text('Olivenöl'), findsOneWidget);
  });

  for (final wide in [false, true]) {
    testWidgets('More tips lead to access without dismissing · wide $wide', (
      tester,
    ) async {
      final app = await _open(tester, tipsPath, wide: wide);
      final page = _key('more-tips-page');
      final t = AppLocalizations.of(tester.element(page));
      expect(
        tester.getSemantics(findLabel(t.hintInviteTitle)),
        isSemantics(isHeader: true, label: t.hintInviteTitle),
      );
      expect(find.bySemanticsLabel(t.hintInviteBody), findsOneWidget);
      expect(
        find.descendant(of: page, matching: find.byType(HlSticker)),
        findsNothing,
      );
      expect(_key('tip-dismiss'), findsNothing);
      final target = _key('tip-action-ai-assistant');
      await tester.scrollUntilVisible(
        target,
        200,
        scrollable: find
            .descendant(of: page, matching: find.byType(Scrollable))
            .first,
      );
      await _reach(
        tester,
        target,
        wide ? 'Manage access' : 'Zugänge verwalten',
      );
      await tester.tap(target);
      await tester.pumpAndSettle();
      expect(
        app.router.routerDelegate.currentConfiguration.uri.path,
        accessPath,
      );
    });
  }

  testWidgets(
    'Tab reaches both controls and Enter activates only the focused action',
    (tester) async {
      tester.view
        ..devicePixelRatio = 1
        ..physicalSize = const Size(358, 780);
      addTearDown(tester.view.reset);
      _scale(tester, 2);
      var acted = 0;
      var dismissed = 0;
      await tester.pumpWidget(
        MaterialApp(
          theme: appTheme(Brightness.light),
          locale: const Locale('en'),
          localizationsDelegates: appLocalizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          home: MarketSurface(
            palette: MarketPalette.pickle,
            child: Scaffold(
              body: ListView(
                children: [
                  HintCard(
                    hint: hints.firstWhere((h) => h.id == HintId.invitePartner),
                    onAct: () => acted++,
                    onDismiss: () => dismissed++,
                  ),
                ],
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      for (final target in [
        _key('tip-dismiss'),
        _key('tip-action-invite-partner'),
      ]) {
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
        await tester.pumpAndSettle();
        expect(
          tester.getSemantics(target),
          isSemantics(isFocused: true, isButton: true, hasTapAction: true),
        );
      }
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pumpAndSettle();
      expect(acted, 1);
      expect(dismissed, 0);
      await tester.tap(_key('tip-dismiss'));
      expect(dismissed, 1);
    },
  );

  testWidgets('Without Market the More route retains the original flat hint', (
    tester,
  ) async {
    await _open(tester, tipsPath, market: false);
    final tip = _key('tips-invite-partner');
    expect(
      find.descendant(of: tip, matching: find.byType(HlSticker)),
      findsOneWidget,
    );
    expect(
      find.descendant(of: tip, matching: find.byType(MarketAction)),
      findsNothing,
    );
  });
}
