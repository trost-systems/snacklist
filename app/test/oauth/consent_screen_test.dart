import 'dart:async';
import 'dart:convert';

import 'package:family_groceries/core/localizations.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_setup.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/oauth/consent_screen.dart';
import 'package:family_groceries/session/session_cubit.dart' hide Session;
import 'package:family_groceries/shell/router.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

class FakeConsentApi({required final ConsentRequest details})
    implements ConsentApi {
  final decisions = <String>[];

  /// The client and device label each approval recorded.
  final devices = <String>[];
  final listGrants = <String?>[];
  final permissions = <(String, List<String>)>[];
  Exception? failure;

  /// When set, approve answers only once it completes.
  Completer<void>? hold;

  @override
  Future<ConsentRequest> getDetails(String authorizationId) async {
    if (failure case final failure?) {
      throw failure;
    }
    return details;
  }

  @override
  Future<Uri> approve(
    String authorizationId, {
    required String clientId,
    required String device,
    String? listId,
    List<String> listIds = const [],
    String access = 'selected',
  }) async {
    decisions.add('approve $authorizationId');
    devices.add('$clientId $device');
    listGrants.add(listId);
    permissions.add((access, listIds));
    await hold?.future;
    if (failure case final failure?) {
      throw failure;
    }
    return Uri.parse('https://client.example/cb?code=granted');
  }

  @override
  Future<Uri> deny(String authorizationId) async {
    decisions.add('deny $authorizationId');
    return Uri.parse('https://client.example/cb?error=access_denied');
  }
}

void main() {
  const request = NeedsConsent(
    clientId: 'client-claude',
    clientName: 'Claude',
    clientUri: 'https://claude.ai',
    email: 'peter@example.com',
    scopes: ['openid', 'email', 'offline_access', 'custom:thing'],
    listsStores: true,
  );
  late FakeConsentApi api;
  late List<Uri> visited;

  Future<void> pumpConsent(
    WidgetTester tester, {
    ConsentRequest details = request,
    String? id = 'auth-1',
    Exception? failure,
    String language = 'de',
    List<Household> lists = const [],
    bool market = false,
    double scale = 1,
  }) async {
    api = FakeConsentApi(
      details: lists.isEmpty
          ? details
          : NeedsConsent(
              clientId: request.clientId,
              clientName: request.clientName,
              scopes: request.scopes,
              listsStores: true,
              lists: lists,
            ),
    )..failure = failure;
    visited = [];
    await tester.pumpWidget(
      MaterialApp(
        localizationsDelegates: appLocalizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        locale: Locale(language),
        builder: (context, child) => MediaQuery(
          data: MediaQuery.of(context)
              .copyWith(textScaler: TextScaler.linear(scale)),
          child: child!,
        ),
        home: MarketScope(
          palette: market ? MarketPalette.pickle : null,
          child: ConsentView(
            authorizationId: id,
            // Simulate consent in a browser with the old picker.
            household: const Household(id: 'h', name: 'Trost'),
            api: api,
            navigate: (url) async => visited.add(url),
          ),
        ),
      ),
    );
    // Not pumpAndSettle: the redirect spinner never settles.
    await tester.pump();
    await tester.pump();
  }

  Future<void> tapButton(WidgetTester tester, String label) async {
    final button = find.ancestor(
      of: find.text(label),
      matching: find.bySubtype<ButtonStyleButton>(),
    );
    await tester.ensureVisible(button);
    await tester.tap(button);
    await tester.pumpAndSettle();
  }

  for (final width in [320.0, 358.0, 1000.0]) {
    for (final scale in [1.0, 2.0]) {
      testWidgets('Market OAuth single list ${width}x$scale', (tester) async {
        tester.view.physicalSize = Size(width, 800);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        await pumpConsent(
          tester,
          market: true,
          scale: scale,
          language: 'en',
          lists: const [
            Household(
              id: 'a',
              name: 'Groceries',
              listId: 'home',
              isDefault: true,
            ),
          ],
        );
        expect(find.byType(MarketSetupPage), findsOneWidget);
        expect(tester.takeException(), isNull);
        final field = find.byKey(const ValueKey('agent-list'));
        await tester.ensureVisible(field);
        await tester.tap(field);
        await tester.pumpAndSettle();
        await tester.tap(find.text('Groceries').last);
        await tester.pumpAndSettle();
        await tapButton(tester, 'Deny');
        expect(api.decisions, ['deny auth-1']);
        expect(tester.takeException(), isNull);
      });
    }
  }
  testWidgets('Market OAuth failure is visible', (tester) async {
    await pumpConsent(
      tester,
      market: true,
      language: 'en',
      failure: const AuthException('invalid'),
    );
    expect(find.byType(MarketSetupPage), findsOneWidget);
    expect(find.byKey(const ValueKey('consent-back-to-list')), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  for (final language in ['de', 'en']) {
    testWidgets('Market older client grants one independent list $language', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(320, 800);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      await pumpConsent(
        tester,
        market: true,
        scale: 2,
        language: language,
        lists: const [
          Household(
            id: 'a',
            name: 'Groceries',
            listId: 'home',
            isDefault: true,
          ),
          Household(id: 'b', name: 'Cabin', listId: 'trip'),
        ],
      );
      expect(find.byType(MarketSetupPage), findsOneWidget);
      final field = find.byKey(const ValueKey('agent-list'));
      await tester.ensureVisible(field);
      await tester.tap(field);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Cabin').last);
      await tester.pumpAndSettle();
      await tapButton(tester, language == 'de' ? 'Erlauben' : 'Allow');
      expect(api.listGrants, ['trip']);
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('Market older client approval is keyboard accessible', (
    tester,
  ) async {
    await pumpConsent(
      tester,
      market: true,
      language: 'en',
      lists: const [
        Household(id: 'a', name: 'Groceries', listId: 'home', isDefault: true),
      ],
    );
    final field = find.byKey(const ValueKey('agent-list'));
    await tester.ensureVisible(field);
    await tester.tap(field);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Groceries').last);
    await tester.pumpAndSettle();
    final allow = find.widgetWithText(TextButton, 'Allow');
    await tester.ensureVisible(allow);
    bool focused() {
      var inside = false;
      final target = tester.element(allow);
      FocusManager.instance.primaryFocus?.context?.visitAncestorElements((
        node,
      ) {
        if (node == target) {
          inside = true;
        }
        return !inside;
      });
      return inside;
    }

    for (var i = 0; i < 20 && !focused(); i++) {
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
    }
    expect(focused(), isTrue);
    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    await tester.pumpAndSettle();
    expect(api.listGrants, ['home']);
  });

  testWidgets(
    'independent lists grant only the target chosen, never a fallback',
    (tester) async {
      await pumpConsent(
        tester,
        lists: const [
          Household(
            id: 'first',
            name: 'Geschenke',
            listId: 'private',
            isDefault: true,
            capturePaused: true,
          ),
          Household(id: 'second', name: 'Hütte', listId: 'trip'),
        ],
      );
      expect(
        tester
            .widget<FilledButton>(find.widgetWithText(FilledButton, 'Erlauben'))
            .onPressed,
        isNull,
      );
      expect(find.textContaining('Claude und sein Anbieter'), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey('agent-list')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Hütte').last);
      await tester.pumpAndSettle();
      expect(find.textContaining('Nur die Liste „Hütte“'), findsOneWidget);
      await tapButton(tester, 'Erlauben');
      expect(api.listGrants, ['trip']);
      expect(visited.single.queryParameters['code'], 'granted');
    },
  );

  Future<void> tapPermission(WidgetTester tester, String name) async {
    final field = find.byKey(ValueKey('agent-$name'));
    await tester.ensureVisible(field);
    await tester.tap(field);
    await tester.pumpAndSettle();
  }

  const expanded = NeedsConsent(
    clientId: 'c',
    clientName: 'Planner',
    email: 'alex@example.org',
    clientUri: 'https://planner.example',
    scopes: ['email', 'offline_access', 'custom:thing'],
    requiresList: true,
    listsStores: true,
    canCreate: true,
    lists: [
      Household(id: 'one', name: 'Trip', listId: 'a', isDefault: true),
      Household(id: 'two', name: 'Lunch', listId: 'b', memberCount: 3),
    ],
  );

  for (final mode in ['create', 'selected', 'all']) {
    testWidgets('explicit agent access $mode on a compact screen', (
      tester,
    ) async {
      await tester.binding.setSurfaceSize(const Size(358, 740));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      await pumpConsent(tester, language: 'en', details: expanded);
      expect(
        tester
            .widget<FilledButton>(find.byKey(const ValueKey('agent-review')))
            .onPressed,
        isNull,
      );
      expect(find.byKey(const ValueKey('agent-allow')), findsNothing);
      if (mode == 'all') {
        await tapPermission(tester, 'all');
        expect(
          find.textContaining('shared lists you join later'),
          findsOneWidget,
        );
        expect(find.byKey(const ValueKey('agent-create')), findsNothing);
      } else {
        await tapPermission(tester, 'list-a');
        if (mode == 'create') {
          await tapPermission(tester, 'create');
        }
        if (mode == 'selected') {
          await tapPermission(tester, 'list-b');
        }
      }
      await tapPermission(tester, 'review');
      expect(api.decisions, isEmpty);
      expect(find.textContaining('custom:thing'), findsOneWidget);
      expect(find.textContaining('Planner and its provider'), findsOneWidget);
      expect(find.textContaining('Trip'), findsOneWidget);
      expect(
        find.textContaining('Lunch'),
        mode == 'create' ? findsNothing : findsOneWidget,
      );
      await tester.pump(const Duration(milliseconds: 450));
      await tapPermission(tester, 'allow');
      expect(api.permissions.single.$1, mode);
      expect(api.permissions.single.$2, mode == 'create' ? ['a'] : ['a', 'b']);
      expect(api.listGrants.single, isNull);
      expect(visited.single.queryParameters['code'], 'granted');
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets(
    'back restores the narrow choice and denial sends no list grant',
    (tester) async {
      await pumpConsent(tester, details: expanded);
      await tapPermission(tester, 'list-b');
      await tapPermission(tester, 'all');
      await tapPermission(tester, 'review');
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      await tapPermission(tester, 'selected');
      await tapPermission(tester, 'review');
      expect(find.textContaining('Trip'), findsNothing);
      expect(find.textContaining('Lunch'), findsOneWidget);
      expect(find.textContaining('sieht keine neuen Listen'), findsOneWidget);
      await tapPermission(tester, 'deny');
      expect(api.permissions, isEmpty);
      expect(visited.single.queryParameters['error'], 'access_denied');
    },
  );

  testWidgets(
    'missing list grant keeps the callback private and explains recovery',
    (tester) async {
      await pumpConsent(tester, details: expanded, language: 'en');
      api.failure = const ConsentGrantFailed();
      await tapPermission(tester, 'all');
      await tapPermission(tester, 'review');
      await tester.pump(const Duration(milliseconds: 450));
      await tapPermission(tester, 'allow');
      expect(api.decisions, hasLength(1));
      expect(visited, isEmpty);
      expect(find.text('Access not confirmed'), findsOneWidget);
      expect(
        find.textContaining('couldn’t confirm your list permissions'),
        findsOneWidget,
      );
      expect(
        find.byKey(const ValueKey('consent-check-access')),
        findsOneWidget,
      );
      expect(find.text('Integrations & Access'), findsOneWidget);
      expect(find.byKey(const ValueKey('agent-allow')), findsNothing);
    },
  );

  testWidgets('no eligible list cannot revert to broad household consent', (
    tester,
  ) async {
    await pumpConsent(
      tester,
      details: const NeedsConsent(
        clientId: 'trip-agent',
        clientName: 'Planner',
        scopes: ['openid'],
        requiresList: true,
      ),
    );
    expect(find.text('Keine Liste verfügbar'), findsOneWidget);
    expect(find.text('Erlauben'), findsNothing);
    expect(find.text('Zurück zur Liste'), findsOneWidget);
    expect(visited, isEmpty);
  });

  testWidgets('same-name lists stay distinct when granting access', (
    tester,
  ) async {
    await pumpConsent(
      tester,
      lists: const [
        Household(id: 'a', name: 'Einkauf', listId: 'private', isDefault: true),
        Household(id: 'b', name: 'Einkauf', listId: 'shared', memberCount: 2),
      ],
    );
    await tester.tap(find.byKey(const ValueKey('agent-list')));
    await tester.pumpAndSettle();
    expect(find.text('Einkauf · Nur du'), findsWidgets);
    await tester.tap(find.text('Einkauf · 2 Personen').last);
    await tester.pumpAndSettle();
    expect(
      find.textContaining('Nur die Liste „Einkauf · 2 Personen“'),
      findsOneWidget,
    );
    await tapButton(tester, 'Erlauben');
    expect(api.listGrants, ['shared']);
  });

  testWidgets('shows the client, account, household and scopes', (
    tester,
  ) async {
    await pumpConsent(tester);
    expect(find.text('Zugriff erlauben?'), findsOneWidget);
    expect(find.text('Claude'), findsOneWidget);
    expect(find.text('https://claude.ai'), findsOneWidget);
    expect(find.text('Angemeldet als peter@example.com'), findsOneWidget);
    expect(find.text('Haushalt: Trost'), findsOneWidget);
    const listAccess =
        'Einträge deiner Einkaufsliste lesen. Kann auch Einträge hinzufügen, '
        'ändern, abhaken und löschen, Listen und Läden anlegen und '
        'umbenennen und die Reihenfolge in einem Laden festlegen. Claude und '
        'sein Anbieter erhalten dabei die Inhalte eurer Liste.';
    for (final label in [
      listAccess,
      'Deine Anmeldung bestätigen',
      'Deine E-Mail-Adresse',
      'Dauerhaft angemeldet bleiben',
      'custom:thing',
    ]) {
      expect(find.text(label), findsOneWidget);
    }
    expect(visited, isEmpty);
  });

  const withLists = NeedsConsent(
    clientId: 'client-claude',
    clientName: 'Claude',
    scopes: [],
    listsStores: true,
  );
  const withoutLists = NeedsConsent(
    clientId: 'client-claude',
    clientName: 'Claude',
    scopes: [],
  );

  const deOff =
      'Einträge deiner Einkaufsliste lesen. Kann auch Einträge hinzufügen, '
      'ändern, abhaken und löschen. Claude und sein Anbieter erhalten '
      'dabei die Inhalte eurer Liste.';
  const deOn =
      'Einträge deiner Einkaufsliste lesen. Kann auch Einträge hinzufügen, '
      'ändern, abhaken und löschen, Listen und Läden anlegen und '
      'umbenennen und die Reihenfolge in einem Laden festlegen. Claude '
      'und sein Anbieter erhalten dabei die Inhalte eurer Liste.';
  const enOff =
      'Read your shopping list. Can also add, change, tick off and remove '
      'items. Claude and its provider will receive your list contents.';
  const enOn =
      'Read your shopping list. Can also add, change, tick off and remove '
      'items, create and rename lists and stores, and set the order in '
      'a store. Claude and its provider will receive your list contents.';

  for (final (language, details, texts) in [
    ('de', withoutLists, [deOff, 'Zugriff erlauben?', 'Erlauben', 'Ablehnen']),
    ('de', withLists, [deOn, 'Zugriff erlauben?', 'Erlauben', 'Ablehnen']),
    ('en', withoutLists, [enOff, 'Allow access?', 'Allow', 'Deny']),
    ('en', withLists, [enOn, 'Allow access?', 'Allow', 'Deny']),
  ]) {
    testWidgets(
      'the page in $language names list and store tools only with the switch '
      '(${details.listsStores ? 'on' : 'off'})',
      (tester) async {
        await pumpConsent(tester, details: details, language: language);
        for (final text in texts) {
          expect(find.text(text), findsOneWidget);
        }
      },
    );
  }

  testWidgets('allow approves and follows the redirect', (tester) async {
    await pumpConsent(tester);
    await tapButton(tester, 'Erlauben');
    expect(api.decisions, ['approve auth-1']);
    expect(api.devices, [
      'client-claude Android',
    ], reason: 'the approval names the device it was given on');
    expect(visited, [Uri.parse('https://client.example/cb?code=granted')]);
    expect(find.text('Verbunden'), findsOneWidget);
    expect(
      find.text('Fertig, du kannst zu Claude zurückkehren.'),
      findsOneWidget,
    );
    expect(find.text('Erlauben'), findsNothing);
  });

  testWidgets('while the server records the approval, nothing is done yet', (
    tester,
  ) async {
    await pumpConsent(tester);
    api.hold = Completer();
    await tapButton(tester, 'Erlauben');
    final allow = tester.widget<FilledButton>(
      find.widgetWithText(FilledButton, 'Erlauben'),
    );
    expect(allow.onPressed, isNull, reason: 'no second tap');
    expect(find.byKey(const ValueKey('consent-done')), findsNothing);
    expect(visited, isEmpty);
    api.hold!.complete();
    await tester.pumpAndSettle();
    expect(visited, hasLength(1));
    expect(find.byKey(const ValueKey('consent-done')), findsOneWidget);
  });

  testWidgets('deny denies and follows the redirect', (tester) async {
    await pumpConsent(tester);
    await tapButton(tester, 'Ablehnen');
    expect(api.decisions, ['deny auth-1']);
    expect(visited, [
      Uri.parse('https://client.example/cb?error=access_denied'),
    ]);
    expect(find.text('Nicht verbunden'), findsOneWidget);
    expect(
      find.text('Abgelehnt, du kannst zu Claude zurückkehren.'),
      findsOneWidget,
    );
  });

  testWidgets('an earlier approval redirects without asking', (tester) async {
    await pumpConsent(
      tester,
      details: AlreadyApproved(Uri.parse('https://client.example/cb?code=x')),
    );
    expect(visited, [Uri.parse('https://client.example/cb?code=x')]);
    expect(find.text('Erlauben'), findsNothing);
    expect(
      find.text('Fertig, du kannst zu deiner App zurückkehren.'),
      findsOneWidget,
    );
    expect(api.decisions, isEmpty);
  });

  testWidgets('an expired request explains itself', (tester) async {
    await pumpConsent(
      tester,
      failure: const AuthException('authorization not found'),
    );
    expect(
      find.text(
        'Diese Anfrage ist ungültig oder abgelaufen. '
        'Starte die Verbindung in deiner App neu.',
      ),
      findsOneWidget,
    );
    expect(find.text('authorization not found'), findsNothing);
    expect(
      find.widgetWithText(AppBar, 'Verbindung abgelaufen'),
      findsOneWidget,
    );
    expect(find.text('Zugriff erlauben?'), findsNothing);
    expect(find.text('Erlauben'), findsNothing);
    expect(find.text('Zurück zur Liste'), findsOneWidget);
  });

  testWidgets('a missing authorization id explains itself', (tester) async {
    await pumpConsent(tester, id: null);
    expect(find.textContaining('ungültig oder abgelaufen'), findsOneWidget);
    expect(visited, isEmpty);
  });

  testWidgets('the failed page leads back to the list', (tester) async {
    final router = GoRouter(
      initialLocation: '/oauth',
      routes: [
        GoRoute(path: '/', builder: (_, _) => const Text('the list')),
        GoRoute(
          path: '/oauth',
          builder: (_, _) => ConsentView(
            authorizationId: null,
            household: const Household(id: 'h', name: 'Trost'),
            api: FakeConsentApi(details: request),
            navigate: (_) async {},
          ),
        ),
      ],
    );
    addTearDown(router.dispose);
    await tester.pumpWidget(
      MaterialApp.router(
        localizationsDelegates: appLocalizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        locale: const Locale('de'),
        routerConfig: router,
      ),
    );
    await tester.tap(find.text('Zurück zur Liste'));
    await tester.pumpAndSettle();
    expect(find.text('the list'), findsOneWidget);
  });

  testWidgets('a rejected token is refreshed once and the consent page shows', (
    tester,
  ) async {
    final flaky = FlakyConsentApi(details: request)
      ..getDetailsErrors.add(badJwt);
    final order = <String>[];
    await tester.pumpWidget(
      _consentApp(
        ConsentView(
          authorizationId: 'auth-1',
          household: const Household(id: 'h', name: 'Trost'),
          api: flaky,
          refreshSession: () async => order.add('refresh'),
          navigate: (_) async {},
        ),
      ),
    );
    await tester.pump();
    await tester.pump();
    expect(find.text('Zugriff erlauben?'), findsOneWidget);
    expect(find.text('Claude'), findsOneWidget);
    expect(find.byKey(const ValueKey('consent-back-to-list')), findsNothing);
    expect(flaky.getDetailsCalls, 2);
    expect(order, ['refresh']);
  });

  testWidgets('a rejected approval is refreshed once and then followed', (
    tester,
  ) async {
    final flaky = FlakyConsentApi(details: request)..approveErrors.add(badJwt);
    final visited = <Uri>[];
    var refreshed = 0;
    await tester.pumpWidget(
      _consentApp(
        ConsentView(
          authorizationId: 'auth-1',
          household: const Household(id: 'h', name: 'Trost'),
          api: flaky,
          refreshSession: () async => refreshed++,
          navigate: (url) async => visited.add(url),
        ),
      ),
    );
    await tester.pump();
    await tester.pump();
    await tapButton(tester, 'Erlauben');
    expect(flaky.approveCalls, 2);
    expect(refreshed, 1);
    expect(visited, [Uri.parse('https://client.example/cb?code=granted')]);
    expect(find.byKey(const ValueKey('consent-back-to-list')), findsNothing);
  });

  testWidgets('a refresh that cannot be saved opens the sign-in page', (
    tester,
  ) async {
    final flaky = FlakyConsentApi(details: request)
      ..getDetailsErrors.add(badJwt);
    final router = GoRouter(
      initialLocation: '/oauth/consent?authorization_id=auth-1',
      routes: [
        GoRoute(
          path: '/oauth/consent',
          builder: (_, _) => ConsentView(
            authorizationId: 'auth-1',
            household: const Household(id: 'h', name: 'Trost'),
            api: flaky,
            refreshSession: () async => throw Exception('dead refresh token'),
            navigate: (_) async {},
          ),
        ),
        GoRoute(
          path: loginPath,
          builder: (_, _) => const Text('the sign-in page'),
        ),
      ],
    );
    addTearDown(router.dispose);
    await tester.pumpWidget(
      MaterialApp.router(
        localizationsDelegates: appLocalizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        locale: const Locale('de'),
        routerConfig: router,
      ),
    );
    await tester.pump();
    await tester.pump();
    expect(find.text('the sign-in page'), findsOneWidget);
    expect(router.routeInformationProvider.value.uri.path, loginPath);
    expect(
      router.routeInformationProvider.value.uri.queryParameters['next'],
      contains('/oauth/consent'),
    );
    expect(find.byKey(const ValueKey('consent-back-to-list')), findsNothing);
    expect(flaky.getDetailsCalls, 1);
  });

  testWidgets(
    'a retried call that still needs a sign-in opens the sign-in page',
    (tester) async {
      final flaky = FlakyConsentApi(details: request)
        ..getDetailsErrors.addAll([badJwt, const ConsentSignInRequired()]);
      final router = GoRouter(
        initialLocation: '/oauth/consent?authorization_id=auth-1',
        routes: [
          GoRoute(
            path: '/oauth/consent',
            builder: (_, _) => ConsentView(
              authorizationId: 'auth-1',
              household: const Household(id: 'h', name: 'Trost'),
              api: flaky,
              refreshSession: () async {},
              navigate: (_) async {},
            ),
          ),
          GoRoute(
            path: loginPath,
            builder: (_, _) => const Text('the sign-in page'),
          ),
        ],
      );
      addTearDown(router.dispose);
      await tester.pumpWidget(
        MaterialApp.router(
          localizationsDelegates: appLocalizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          locale: const Locale('de'),
          routerConfig: router,
        ),
      );
      await tester.pump();
      await tester.pump();
      expect(find.text('the sign-in page'), findsOneWidget);
      expect(
        router.routeInformationProvider.value.uri.queryParameters['next'],
        contains('/oauth/consent'),
      );
      expect(find.byKey(const ValueKey('consent-back-to-list')), findsNothing);
      expect(flaky.getDetailsCalls, 2);
    },
  );

  group('Supabase consent and list grants', () {
    late List<http.Request> calls;
    late Set<String> missing;
    late bool available;
    late bool independentTools;
    late bool alreadyApproved;
    late bool reject;
    late SupabaseConsentApi consent;
    const clientId = 'c';
    const list = {
      'id': 'a',
      'name': 'Home',
      'list_id': 'aa',
      'is_default': true,
    };
    const redirect = {'redirect_url': 'https://client.example/callback'};

    setUp(() {
      calls = [];
      missing = {};
      available = true;
      independentTools = true;
      alreadyApproved = false;
      reject = false;
      final client = SupabaseClient(
        'http://localhost:54321',
        'test',
        httpClient: MockClient((req) async {
          calls.add(req);
          final call = req.url.pathSegments.last;
          http.Response reply(Object? body, [int status = 200]) =>
              http.Response(
                jsonEncode(body),
                status,
                request: req,
                headers: const {'content-type': 'application/json'},
              );
          if (missing.contains(call)) {
            return reply({'code': 'PGRST202', 'message': 'absent'}, 404);
          }
          return switch (call) {
            'request' => reply(
              alreadyApproved
                  ? redirect
                  : {
                      'client': {'id': clientId, 'name': 'App'},
                      'authorization_id': 'request',
                      'user': {
                        'id': 'user-1',
                        'aud': 'authenticated',
                        'app_metadata': <String, Object?>{},
                        'created_at': '2026-01-01T00:00:00Z',
                      },
                      'scope': 'openid email',
                      'redirect_uri': 'https://client.example',
                    },
            ),
            'consent' => reply(redirect),
            'mcp_lists_stores' => reply(!independentTools),
            'mcp_lists' => reply(independentTools),
            'my_list_grants' => reply([list]),
            'agent_creation_available' => reply(available),
            'grant_agent_lists' when reject => reply({
              'code': '42501',
              'message': 'not_member',
            }, 403),
            'grant_agent_lists' ||
            'grant_agent_list' ||
            'record_oauth_device' => reply(null),
            _ => throw StateError('unexpected RPC $call'),
          };
        }),
      );
      addTearDown(client.dispose);
      consent = SupabaseConsentApi(
        client,
        session: () => _sessionAt(DateTime.now().add(const Duration(hours: 1))),
      );
    });

    test('the legacy switch cannot enable independent list tools', () async {
      independentTools = false;
      for (final absent in [false, true]) {
        if (absent) {
          missing.add('mcp_lists');
        }
        final request = await consent.getDetails('request') as NeedsConsent;
        expect(request.requiresList, isTrue);
        expect(request.listsStores, isFalse);
        expect(request.canCreate, isFalse);
      }
      expect(
        calls.map((r) => r.url.pathSegments.last),
        isNot(contains('agent_creation_available')),
      );
    });

    test(
      'only a positive client-specific response enables the chooser',
      () async {
        final request = await consent.getDetails('request') as NeedsConsent;
        expect(request.lists.single.listId, 'aa');
        expect(request.canCreate, isTrue);
        expect(
          jsonDecode(
            calls
                .singleWhere(
                  (r) => r.url.path.endsWith('/agent_creation_available'),
                )
                .body,
          ),
          {'p_client': clientId},
        );
        available = false;
        expect(
          (await consent.getDetails('request') as NeedsConsent).canCreate,
          isFalse,
        );
        missing.add('agent_creation_available');
        expect(
          (await consent.getDetails('request') as NeedsConsent).canCreate,
          isFalse,
        );
        await consent.approve(
          'request',
          clientId: clientId,
          device: 'Browser',
          listId: 'aa',
        );
        expect(
          calls.map((r) => r.url.pathSegments.last),
          contains('grant_agent_list'),
        );
        expect(
          calls.map((r) => r.url.pathSegments.last),
          isNot(contains('grant_agent_lists')),
        );
      },
    );

    test('an existing approval never upgrades or rewrites a grant', () async {
      alreadyApproved = true;
      expect(await consent.getDetails('request'), isA<AlreadyApproved>());
      expect(
        calls.map((r) => r.url.pathSegments.last),
        unorderedEquals([
          'request',
          'mcp_lists_stores',
          'mcp_lists',
          'my_list_grants',
        ]),
      );
    });

    test(
      'approve the precise scope before recording the device or returning',
      () async {
        const ids = ['aa', 'bb'];
        final url = await consent.approve(
          'request',
          clientId: clientId,
          device: 'Browser',
          listIds: ids,
          access: 'create',
        );
        expect(calls.map((r) => r.url.pathSegments.last), [
          'consent',
          'grant_agent_lists',
          'record_oauth_device',
        ]);
        expect(jsonDecode(calls[1].body), {
          'p_client': clientId,
          'p_lists': ids,
          'p_access': 'create',
        });
        expect(url.toString(), redirect['redirect_url']);
      },
    );

    test(
      'loss of membership stops the handoff without a wider fallback',
      () async {
        reject = true;
        await expectLater(
          consent.approve(
            'request',
            clientId: clientId,
            device: 'Browser',
            listIds: const ['aa', 'bb'],
            access: 'all',
          ),
          throwsA(isA<ConsentGrantFailed>()),
        );
        expect(calls.map((r) => r.url.pathSegments.last), [
          'consent',
          'grant_agent_lists',
        ]);
      },
    );

    test('bad inputs fail before OAuth approval', () async {
      for (final (mode, ids) in [
        ('all', <String>[]),
        ('create', <String>[]),
        ('unknown', ['aa']),
        ('selected', ['aa', 'aa']),
        ('create', ['']),
        ('all', List.generate(21, (i) => 'id-$i')),
      ]) {
        await expectLater(
          consent.approve(
            'request',
            clientId: clientId,
            device: 'Browser',
            listIds: ids,
            access: mode,
          ),
          throwsA(isA<AuthException>()),
        );
      }
      expect(calls, isEmpty);
    });
  });

  test('an expired session is refreshed before the consent call', () async {
    final now = DateTime.now();
    final order = <String>[];
    await freshConsentSession<void>(
      session: _sessionAt(now.subtract(const Duration(hours: 1))),
      now: now,
      refresh: () async => order.add('refresh'),
      call: () async => order.add('call'),
    );
    expect(order, ['refresh', 'call']);
  });

  test(
    'a session inside the refresh window is refreshed, a fresh one is not',
    () async {
      final now = DateTime.now();
      final order = <String>[];
      Future<void> run(Session? session) => freshConsentSession<void>(
        session: session,
        now: now,
        refresh: () async => order.add('refresh'),
        call: () async => order.add('call'),
      );

      await run(_sessionAt(now.add(const Duration(seconds: 45))));
      expect(order, [
        'refresh',
        'call',
      ], reason: 'inside 60 s, past gotrue 30 s margin');

      order.clear();
      await run(_sessionAt(now.add(const Duration(seconds: 90))));
      expect(order, ['call']);

      order.clear();
      await run(_sessionAt(now.add(const Duration(hours: 2))));
      expect(order, ['call']);

      order.clear();
      await run(null);
      expect(order, ['refresh', 'call']);
    },
  );

  test('a dead refresh does not call the consent API', () async {
    final now = DateTime.now();
    var called = false;
    await expectLater(
      freshConsentSession<void>(
        session: _sessionAt(now.subtract(const Duration(hours: 1))),
        now: now,
        refresh: () async => throw Exception('dead refresh token'),
        call: () async => called = true,
      ),
      throwsA(isA<ConsentSignInRequired>()),
    );
    expect(called, isFalse);
  });

  test(
    'a transient refresh failure is not treated as a dead sign-in',
    () async {
      final now = DateTime.now();
      await expectLater(
        freshConsentSession<void>(
          session: null,
          now: now,
          refresh: () async =>
              throw AuthRetryableFetchException(message: 'offline'),
          call: () async => fail('called'),
        ),
        throwsA(isA<AuthRetryableFetchException>()),
      );
    },
  );
}

class FlakyConsentApi({required final ConsentRequest details})
    implements ConsentApi {
  final getDetailsErrors = <Exception>[];
  final approveErrors = <Exception>[];
  var getDetailsCalls = 0;
  var approveCalls = 0;

  @override
  Future<ConsentRequest> getDetails(String authorizationId) async {
    getDetailsCalls++;
    if (getDetailsErrors.isNotEmpty) {
      throw getDetailsErrors.removeAt(0);
    }
    return details;
  }

  @override
  Future<Uri> approve(
    String authorizationId, {
    required String clientId,
    required String device,
    String? listId,
    List<String> listIds = const [],
    String access = 'selected',
  }) async {
    approveCalls++;
    if (approveErrors.isNotEmpty) {
      throw approveErrors.removeAt(0);
    }
    return Uri.parse('https://client.example/cb?code=granted');
  }

  @override
  Future<Uri> deny(String authorizationId) async =>
      Uri.parse('https://client.example/cb?error=access_denied');
}

Widget _consentApp(Widget home) => MaterialApp(
  localizationsDelegates: appLocalizationsDelegates,
  supportedLocales: AppLocalizations.supportedLocales,
  locale: const Locale('de'),
  home: home,
);

const badJwt = AuthException(
  'token has invalid claims: token is expired',
  statusCode: '403',
  code: 'bad_jwt',
);

/// An unsigned token whose `exp` gotrue reads. Built here so the source has
/// no JWT literal.
String _unsignedJwt(int expSeconds) {
  String part(Object value) =>
      base64Url.encode(utf8.encode(jsonEncode(value))).replaceAll('=', '');
  final header = part({'alg': 'none'});
  final payload = part({'exp': expSeconds, 'sub': 'user-1'});
  return '$header.$payload.x';
}

Session _sessionAt(DateTime expiry) => Session(
  accessToken: _unsignedJwt(expiry.millisecondsSinceEpoch ~/ 1000),
  tokenType: 'bearer',
  user: const User(
    id: 'user-1',
    appMetadata: {},
    userMetadata: {},
    aud: 'authenticated',
    createdAt: '2026-01-01T00:00:00Z',
  ),
);
