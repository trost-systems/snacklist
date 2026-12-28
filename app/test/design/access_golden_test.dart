// Job 500: Integrationen & Zugänge as production has it (unified-keys and
// public-api on, one household): the MCP server and the API each with the
// household its keys belong to, its short line and its own keys, at 390×844
// and 100 %, 140 % and 200 % text, German and English, light and dark.
//   flutter test --update-goldens test/design/access_golden_test.dart
import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/localizations.dart';
import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/design/market_confirm.dart';
import 'package:family_groceries/design/section_label.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/settings/access_repository.dart';
import 'package:family_groceries/settings/access_screen.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../household/harness.dart' show TestSession;
import '../settings/access_screen_test.dart' show FakeAccessRepository;
import 'fonts.dart';
import 'notifications_label_golden_test.dart' show expectWordBreaks;

void main() {
  setUpAll(loadAppFonts);

  for (final scale in [1.0, 1.4, 2.0]) {
    for (final language in ['de', 'en']) {
      for (final brightness in Brightness.values) {
        final name = '$language-${(scale * 100).round()}-${brightness.name}';
        testWidgets('access page, $name', (tester) async {
          tester.view
            ..devicePixelRatio = 1
            ..physicalSize = const Size(390, 844);
          addTearDown(tester.view.reset);
          tester.platformDispatcher.textScaleFactorTestValue = scale;
          addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
          const home = Household(id: 'home', name: 'Brandt', isDefault: true);
          final session = TestSession(const InHousehold('lea', home, [home]));
          addTearDown(session.close);
          final repo = FakeAccessRepository()
            ..unified = true
            ..tokens.addAll([
              AccessToken(
                id: 't1',
                name: 'Claude',
                scopes: ApiScopes.readWrite,
                hint: '1234',
                createdAt: DateTime(2026, 11, 20),
              ),
              AccessToken(
                id: 'a1',
                name: 'Home Assistant',
                kind: AccessKind.api,
                scopes: ApiScopes.read,
                hint: '9876',
                createdAt: DateTime(2026, 11, 21),
              ),
            ]);
          await tester.pumpWidget(
            BlocProvider<SessionCubit>.value(
              value: session,
              child: BlocProvider(
                create: (_) =>
                    Flags(forced: const {unifiedKeysFlag, publicApiFlag}),
                child: MaterialApp(
                  debugShowCheckedModeBanner: false,
                  theme: appTheme(brightness),
                  locale: Locale(language),
                  localizationsDelegates: appLocalizationsDelegates,
                  supportedLocales: AppLocalizations.supportedLocales,
                  home: Scaffold(body: AccessScreen(repositories: (_) => repo)),
                ),
              ),
            ),
          );
          await tester.pumpAndSettle();
          // The URLs break where they must; the words around them do not.
          for (final part in [
            find.byKey(const ValueKey('access-keys-household')),
            find.byType(HlSectionLabel),
          ]) {
            for (final element in part.evaluate()) {
              expectWordBreaks(tester, find.byWidget(element.widget));
            }
          }
          await expectLater(
            find.byType(MaterialApp),
            matchesGoldenFile('goldens/access-page-$name.png'),
          );
          // Job 500 S1: the MCP key's dialog with its two choices fits at
          // every size (an overflow fails the test).
          final create = find.byKey(const ValueKey('access-token-create'));
          await tester.scrollUntilVisible(create.hitTestable(), 200);
          await tester.pumpAndSettle();
          await tester.tap(create);
          await tester.pumpAndSettle();
          expect(find.byType(MarketDecision), findsOneWidget);
          expect(find.byKey(const ValueKey('api-scope-write')), findsOneWidget);
        });
      }
    }
  }
}
