import 'dart:async';
import 'dart:io';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/environment.dart';
import 'package:family_groceries/core/localizations.dart';
import 'package:family_groceries/design/field_border.dart';
import 'package:family_groceries/design/market_confirm.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/purchases/entitlements.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/settings/access_repository.dart';
import 'package:family_groceries/settings/access_screen.dart';
import 'package:family_groceries/settings/assistant_setup.dart';
import 'package:family_groceries/settings/chatgpt_listing.dart';
import 'package:family_groceries/siri/siri_channel.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/link.dart';

import '../household/harness.dart' show TestSession;
import '../purchases/fakes.dart';
import '../siri/fake_siri_channel.dart';

class FakeAccessRepository() implements AccessRepository {
  final tokens = <AccessToken>[];
  final revoked = <String>[];
  final apps = <ConnectedApp>[];
  final disconnected = <String>[];
  var limitReached = false;

  /// The server's refusal of the next API key, e.g. `session_required`.
  String? apiRefusal;

  /// The scopes of every API key asked for.
  final apiScopes = <ApiScopes>[];

  /// The server switch `app_switches.unified_keys` (job 397).
  var unified = false;

  /// When set, [unifiedKeys] answers only once it completes.
  Completer<bool>? unifiedAnswer;
  var listsStoresOn = false;

  /// The name of every API key asked for.
  final apiNames = <String>[];

  @override
  Future<List<AccessToken>> fetchTokens() async => [
    for (final t in tokens.reversed)
      if (!revoked.contains(t.id)) t,
  ];

  @override
  Future<NewToken> createToken(String name) async {
    if (limitReached) {
      throw const AccessError('too_many_tokens');
    }
    const token = 'fgp_secretsecretsecretsecretsecretsecret1234';
    tokens.add(
      AccessToken(
        id: 't${tokens.length}',
        name: name,
        // The server makes every MCP token read-and-write (job 397).
        scopes: ApiScopes.readWrite,
        hint: '1234',
        createdAt: DateTime(2026, 10, 22),
      ),
    );
    return NewToken(name: name, token: token);
  }

  @override
  Future<NewToken> createApiToken(String name, ApiScopes scopes) async {
    apiScopes.add(scopes);
    apiNames.add(name);
    if (apiRefusal case final code?) {
      throw AccessError(code);
    }
    tokens.add(
      AccessToken(
        id: 'a${tokens.length}',
        name: name,
        kind: AccessKind.api,
        scopes: scopes,
        hint: '9876',
        createdAt: DateTime(2026, 11, 2),
      ),
    );
    return NewToken(name: name, token: apiSecret);
  }

  @override
  Future<void> revokeToken(String id) async => revoked.add(id);

  @override
  Future<List<ConnectedApp>> fetchApps() async => [
    for (final a in apps)
      if (!disconnected.contains(a.clientId)) a,
  ];

  @override
  Future<void> disconnect(String clientId) async => disconnected.add(clientId);

  @override
  Future<bool> unifiedKeys() async => await unifiedAnswer?.future ?? unified;

  @override
  Future<bool> listsStores() async => listsStoresOn;

  /// The server switch `app_switches.claude_listing` (PR857-S1).
  /// Null: the read failed. The screen then stays off.
  bool? claudeOn = false;

  /// When set, [claudeListing] answers only once it completes.
  Completer<bool?>? claudeAnswer;

  @override
  Future<bool?> claudeListing() {
    if (claudeAnswer case final answer?) {
      return answer.future;
    }
    return Future.value(claudeOn);
  }
}

const apiSecret = 'fgp_apikeyapikeyapikeyapikeyapikeyapike9876';

/// The last SQL statement in `supabase/migrations`, in filename order, that
/// inserts or updates `claude_listing`. Line comments are not statements.
///
/// The path is the seed file the CI map already treats as an app input
/// (`scripts/ci-changes.sh`). Its directory is every migration.
String lastClaudeListingStatement() {
  final seed = File(
    '../supabase/migrations/20261216120000_claude_listing_switch.sql',
  );
  final files =
      seed.parent
          .listSync()
          .whereType<File>()
          .where((file) => file.path.endsWith('.sql'))
          .toList()
        ..sort(
          (a, b) => a.uri.pathSegments.last.compareTo(b.uri.pathSegments.last),
        );
  final sets = RegExp(
    r'\b(?:insert\s+into|update)\b[\s\S]*\bclaude_listing\b',
    caseSensitive: false,
  );
  String? last;
  for (final file in files) {
    final stripped = file.readAsStringSync().replaceAll(
      RegExp(r'--[^\n]*'),
      '',
    );
    for (final raw in stripped.split(';')) {
      final statement = raw.trim();
      if (statement.isEmpty) {
        continue;
      }
      if (sets.hasMatch(statement)) {
        last = statement;
      }
    }
  }
  if (last == null) {
    fail('a migration seeds claude_listing');
  }
  return last;
}

/// True when [statement] turns `claude_listing` on.
///
/// The first two alternatives are PR869-O1. The third catches the hand-flip
/// SQL in docs/store/BRAND_LIVE.md, which writes `enabled = true` before the
/// key. That statement is not a migration; a migration that copied it must
/// still fail this check.
bool claudeListingStatementOn(String statement) => RegExp(
  r"('claude_listing',\s*true)|claude_listing[\s\S]*enabled\s*=\s*true|enabled\s*=\s*true[\s\S]*claude_listing",
).hasMatch(statement);

void main() {
  late FakeAccessRepository repo;

  Future<void> pumpAccess(
    WidgetTester tester, {
    void Function(FakeAccessRepository repo)? seed,
    SiriChannel? siri,
    String language = 'de',

    /// The flags PostHog serves; none provided at all when null.
    Set<String>? flags,

    /// False while a read is held open: its spinner never settles.
    bool settle = true,
    bool premium = false,
    bool openKeys = true,
    SessionCubit? session,
    bool? showChatGpt,
    bool? showClaude,
    String? claudeUrl,
    Size size = const Size(800, 2400),
  }) async {
    // Tall enough for every section without scrolling.
    tester.view.physicalSize = size;
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    repo = FakeAccessRepository();
    seed?.call(repo);
    final Widget screen = AccessScreen(
      repositories: (_) => repo,
      siri: siri,
      showChatGpt: showChatGpt,
      showClaude: showClaude,
      claudeUrl: claudeUrl,
    );
    final app = MaterialApp(
      key: UniqueKey(),
      localizationsDelegates: appLocalizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      locale: Locale(language),
      home: Scaffold(
        body: switch (flags) {
          null => screen,
          final on => BlocProvider(
            create: (_) => Flags(forced: on),
            child: screen,
          ),
        },
      ),
    );
    await tester.pumpWidget(switch (session) {
      null => app,
      final s => BlocProvider<SessionCubit>.value(
        value: s,
        child: premium
            ? BlocProvider(
                create: (_) =>
                    Entitlements(FakeEntitlementsSource(unlockedNow: true), s),
                child: app,
              )
            : app,
      ),
    });
    if (settle) {
      await tester.pumpAndSettle();
    } else {
      await tester.pump();
    }
    // Market keeps Advanced closed until a key exists. Exercise its
    // disclosure before checking which keys and endpoints are available.
    final advanced = find.byKey(const ValueKey('access-advanced'));
    if (openKeys &&
        tester.any(advanced) &&
        !tester.any(find.byKey(const ValueKey('mcp-section')))) {
      await tester.ensureVisible(advanced);
      await tester.pump();
      await tester.tap(advanced);
      if (settle) {
        await tester.pumpAndSettle();
      } else {
        await tester.pump();
      }
    }
  }

  Future<void> tapText(WidgetTester tester, String text) async {
    await tester.ensureVisible(find.text(text));
    await tester.pump();
    await tester.tap(find.text(text));
    await tester.pumpAndSettle();
  }

  const secret = 'fgp_secretsecretsecretsecretsecretsecret1234';

  bool rowLive(String brand) {
    final text = File('../docs/store/BRAND_LIVE.md').readAsStringSync();
    final row = text
        .split('\n')
        .firstWhere((line) => line.startsWith('| $brand |'));
    final live = row.split('|')[2].trim();
    expect(live, anyOf('yes', 'no'));
    return live == 'yes';
  }

  testWidgets('Market independent list key keeps read-only default', (
    tester,
  ) async {
    const home = Household(
      id: 'home',
      name: 'Trip',
      listId: 'trip',
      isDefault: true,
    );
    final session = TestSession(const InHousehold('peter', home, [home]));
    addTearDown(session.close);
    await pumpAccess(
      tester,
      session: session,
      language: 'en',
      flags: {unifiedKeysFlag, publicApiFlag, apiSnacklistAppFlag},
      seed: (r) => r.unified = true,
      size: const Size(358, 812),
    );
    final endpoint = find.byKey(const ValueKey('api-url'));
    await tester.scrollUntilVisible(endpoint, 160);
    expect(
      find.descendant(
        of: endpoint,
        matching: find.text(Environment.proxiedApiUrl),
      ),
      findsOneWidget,
    );
    final create = find.byKey(const ValueKey('api-create'));
    await tester.scrollUntilVisible(create, 200);
    await tester.pumpAndSettle();
    await tester.tap(create);
    await tester.pumpAndSettle();
    expect(find.byType(MarketDecision), findsOneWidget);
    expect(find.textContaining('This key cannot create lists'), findsOneWidget);
    await tester.enterText(find.byType(TextField).last, 'Reader');
    await tester.ensureVisible(find.byKey(const ValueKey('market-confirm')));
    await tester.tap(find.byKey(const ValueKey('market-confirm')));
    await tester.pumpAndSettle();
    expect(repo.apiScopes, [ApiScopes.read]);
    expect(tester.takeException(), isNull);
  });

  test('brand consts match the rows in BRAND_LIVE.md', () {
    expect(chatgptBrandLive, rowLive('ChatGPT'));
    // The unread default for Claude. It must not be on while the row says
    // no: that is the build showing Claude on its own. The server switch
    // can still be on; the migration seed cannot, which the next test pins.
    // Leave the const false when the row later says yes, so a failed read
    // stays off.
    expect(
      claudeBrandLive && !rowLive('Claude'),
      isFalse,
      reason: 'the unread default would show Claude while BRAND_LIVE says no',
    );
    expect(claudeBrandLive, isFalse, reason: 'a failed read stays off');
    expect(claudeListingUrl, 'https://claude.ai/directory/snacklist');
  });

  test('the last claude_listing statement stays off', () {
    final on = claudeListingStatementOn(lastClaudeListingStatement());
    // The row may say yes for the in-app line. Production is still the hand
    // update in BRAND_LIVE.md, so no migration ships the switch on. While
    // the row says no, the same last statement is what a later migration
    // would have to leave off (PR869-O1).
    expect(
      on,
      isFalse,
      reason: rowLive('Claude')
          ? 'the row may say yes, but a migration must not ship the switch on'
          : 'while BRAND_LIVE says no the migrations must leave the switch off',
    );
    if (!rowLive('Claude')) {
      expect(claudeBrandLive, isFalse);
    }
  });

  // A second pumpAccess keeps the cubit from the first (same household
  // key), so each of these is its own test.
  testWidgets('the Claude line is off when the server says off', (
    tester,
  ) async {
    await pumpAccess(tester, seed: (r) => r.claudeOn = false);
    expect(find.byKey(const ValueKey('access-listing')), findsNothing);
    expect(find.byKey(const ValueKey('access-claude')), findsNothing);
  });

  testWidgets('the Claude line is on when the server says on', (tester) async {
    await pumpAccess(
      tester,
      seed: (r) => r.claudeOn = true,
      size: const Size(390, 900),
    );
    expect(find.byKey(const ValueKey('access-listing')), findsOneWidget);
    expect(find.byKey(const ValueKey('access-claude')), findsOneWidget);
    expect(find.byKey(const ValueKey('access-chatgpt')), findsOneWidget);

    await pumpAccess(
      tester,
      language: 'en',
      seed: (r) => r.claudeOn = true,
      size: const Size(390, 900),
    );
    expect(
      find.text(
        'Use Snacklist in Claude or ChatGPT, with Snacklist '
        'Premium and depending on your Claude or ChatGPT '
        'plan and country.',
      ),
      findsOneWidget,
    );
  });

  testWidgets('ChatGPT forced off hides the line even if Claude is on', (
    tester,
  ) async {
    await pumpAccess(
      tester,
      showChatGpt: false,
      seed: (r) => r.claudeOn = true,
    );
    expect(find.byKey(const ValueKey('access-listing')), findsNothing);
  });

  testWidgets('an unreadable Claude switch stays off, with no spinner', (
    tester,
  ) async {
    await pumpAccess(tester, seed: (r) => r.claudeOn = null);
    expect(find.byKey(const ValueKey('access-listing')), findsNothing);
    expect(find.text('Claude'), findsNothing);
    expect(find.byType(CircularProgressIndicator), findsNothing);
  });

  testWidgets('the Claude line stays off while the read is open', (
    tester,
  ) async {
    final answer = Completer<bool?>();
    await pumpAccess(
      tester,
      seed: (r) => r.claudeAnswer = answer,
      settle: false,
      size: const Size(390, 900),
    );
    expect(find.byKey(const ValueKey('access-listing')), findsNothing);
    expect(find.byType(CircularProgressIndicator), findsNothing);
    answer.complete(null);
    await tester.pumpAndSettle();
    expect(
      find.byKey(const ValueKey('access-listing')),
      findsNothing,
      reason: 'a failed read stays off',
    );
  });

  testWidgets('the Claude line appears once a held read says on', (
    tester,
  ) async {
    final answer = Completer<bool?>();
    await pumpAccess(
      tester,
      seed: (r) => r.claudeAnswer = answer,
      settle: false,
      size: const Size(390, 900),
    );
    expect(find.byKey(const ValueKey('access-listing')), findsNothing);
    answer.complete(true);
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('access-listing')), findsOneWidget);
  });

  testWidgets('Advanced reveals the MCP endpoint and empty sections', (
    tester,
  ) async {
    await pumpAccess(tester, openKeys: false);
    expect(find.byKey(const ValueKey('mcp-section')), findsNothing);
    await tapText(tester, 'Erweitert · Schlüssel und API');
    expect(find.text('MCP-Server'), findsOneWidget);
    expect(find.textContaining('ChatGPT'), findsNothing);
    expect(find.text('Claude'), findsNothing);
    expect(find.byKey(const ValueKey('access-listing')), findsNothing);
    // Tests build for the production project, whose MCP URL is the proxy.
    expect(find.text('https://mcp.snacklist.app'), findsOneWidget);
    expect(find.text('Für KI-Assistenten'), findsOneWidget);
    expect(find.text('Kein aktiver Zugriffsschlüssel.'), findsOneWidget);
    expect(find.text('Noch keine App verbunden.'), findsOneWidget);
  });

  testWidgets('the assistants line sits under the help text', (tester) async {
    const de =
        'Du kannst Snacklist in Claude oder ChatGPT nutzen, '
        'mit Snacklist Premium und je nach Claude- oder '
        'ChatGPT-Tarif und Land.';
    const en =
        'Use Snacklist in Claude or ChatGPT, with Snacklist '
        'Premium and depending on your Claude or ChatGPT '
        'plan and country.';
    for (final (language, body) in [('de', de), ('en', en)]) {
      await pumpAccess(
        tester,
        language: language,
        showChatGpt: true,
        showClaude: true,
        size: const Size(390, 900),
      );
      final help = find.text(
        language == 'de' ? 'Für KI-Assistenten' : 'For AI assistants',
      );
      expect(help, findsOneWidget);
      final line = find.byKey(const ValueKey('access-listing'));
      expect(line, findsOneWidget);
      expect(
        tester.getTopLeft(line).dy,
        greaterThan(tester.getTopLeft(help).dy),
      );
      expect(
        find.descendant(of: line, matching: find.text(body)),
        findsOneWidget,
      );
      expect(
        find.descendant(of: line, matching: find.text('Claude')),
        findsOneWidget,
      );
      expect(
        find.descendant(of: line, matching: find.text('ChatGPT')),
        findsOneWidget,
      );
      final links = tester.widgetList<Link>(
        find.descendant(of: line, matching: find.byType(Link)),
      );
      expect(links.map((link) => link.uri.toString()).toList(), [
        claudeListingUrl,
        chatgptListingUrl,
      ]);
      expect(tester.takeException(), isNull);
    }
  });

  testWidgets('one live row shows nothing; an address shows Claude', (
    tester,
  ) async {
    await pumpAccess(tester, showChatGpt: true);
    expect(find.byKey(const ValueKey('access-listing')), findsNothing);
    await pumpAccess(
      tester,
      showChatGpt: false,
      showClaude: true,
      claudeUrl: 'https://example.invalid/listing',
    );
    expect(find.byKey(const ValueKey('access-listing')), findsNothing);
    await pumpAccess(
      tester,
      showChatGpt: true,
      showClaude: true,
      claudeUrl: 'https://example.invalid/listing',
      size: const Size(390, 900),
    );
    final line = find.byKey(const ValueKey('access-listing'));
    expect(line, findsOneWidget);
    final links = tester.widgetList<Link>(
      find.descendant(of: line, matching: find.byType(Link)),
    );
    expect(links.map((link) => link.uri.toString()).toList(), [
      'https://example.invalid/listing',
      chatgptListingUrl,
    ]);
    await pumpAccess(
      tester,
      showChatGpt: true,
      showClaude: true,
      claudeUrl: '',
    );
    expect(find.byKey(const ValueKey('access-claude')), findsNothing);
    expect(find.byKey(const ValueKey('access-chatgpt')), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('job 500: the long hints are gone', (tester) async {
    await pumpAccess(tester, flags: {'public-api'});
    for (final removed in [
      // mcpServerBody, apiBody, accessTokensHint(WithApi).
      'Für Claude, ChatGPT und andere KI-Assistenten',
      'Lies und ändere eure Liste über HTTP',
      'Mit einem Zugriffsschlüssel baust du eigene Automationen',
      'Für Programme ohne MCP gibt es unten die API.',
      // accessKeysUnifiedHint, accessKeysHousehold(WithApi).
      'Ein Zugriffsschlüssel verbindet KI-Assistenten',
      'den Haushalt, der gerade offen ist',
    ]) {
      expect(find.textContaining(removed), findsNothing, reason: removed);
    }
    expect(find.text('ZUGRIFFSSCHLÜSSEL'), findsNothing);
  });

  testWidgets('a new token is shown once, then only its hint', (tester) async {
    await pumpAccess(tester);
    await tapText(tester, 'Zugriffsschlüssel erstellen');
    await tester.enterText(find.widgetWithText(LabeledField, 'Name'), 'Claude');
    await tapText(tester, 'Erstellen');

    expect(find.text(secret), findsOneWidget);
    expect(
      find.text(
        'Kopiere den Zugriffsschlüssel jetzt. '
        'Er wird nicht noch einmal angezeigt.',
      ),
      findsOneWidget,
    );
    await tapText(tester, 'Fertig');

    expect(find.text(secret), findsNothing);
    expect(find.text('Claude'), findsOneWidget);
    expect(
      find.text('…1234 · Erstellt am 22.10.2026 · Noch nie benutzt'),
      findsOneWidget,
    );
  });

  testWidgets('job 169b: a token made after a switch is bound to the household '
      'shown, and the page says which one', (tester) async {
    const home = Household(id: 'home', name: 'Zuhause', isDefault: true);
    const club = Household(id: 'club', name: 'Sommerfest');
    final session = TestSession(const InHousehold('peter', home, [home, club]));
    addTearDown(session.close);
    final repos = <String?, FakeAccessRepository>{
      'home': FakeAccessRepository(),
      'club': FakeAccessRepository(),
    };
    tester.view.physicalSize = const Size(800, 1400);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      BlocProvider<SessionCubit>.value(
        value: session,
        child: MaterialApp(
          localizationsDelegates: appLocalizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          locale: const Locale('de'),
          home: Scaffold(body: AccessScreen(repositories: (h) => repos[h]!)),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tapText(tester, 'Erweitert · Schlüssel und API');
    expect(find.text('Schlüssel für „Zuhause“'), findsOneWidget);
    await session.switchTo('club');
    await tester.pumpAndSettle();
    await tapText(tester, 'Erweitert · Schlüssel und API');
    expect(find.text('Schlüssel für „Sommerfest“'), findsOneWidget);
    expect(find.text('Schlüssel für „Zuhause“'), findsNothing);
    await tapText(tester, 'Zugriffsschlüssel erstellen');
    await tester.enterText(find.widgetWithText(LabeledField, 'Name'), 'Skript');
    await tapText(tester, 'Erstellen');
    await tapText(tester, 'Fertig');
    expect([for (final t in repos['club']!.tokens) t.name], ['Skript']);
    expect(repos['home']!.tokens, isEmpty);
  });

  testWidgets('job 500: one household is named too, atop both sections', (
    tester,
  ) async {
    const home = Household(id: 'home', name: 'Brandt', isDefault: true);
    final session = TestSession(const InHousehold('peter', home, [home]));
    addTearDown(session.close);
    await pumpAccess(tester, session: session, flags: {'public-api'});
    expect(find.text('Schlüssel für „Brandt“'), findsNWidgets(2));
  });

  testWidgets('job 500: the household line in English', (tester) async {
    const home = Household(id: 'home', name: 'Brandt', isDefault: true);
    final session = TestSession(const InHousehold('peter', home, [home]));
    addTearDown(session.close);
    await pumpAccess(tester, session: session, language: 'en');
    expect(find.text('Keys for “Brandt”'), findsOneWidget);
    expect(find.text('For AI assistants'), findsOneWidget);
  });

  testWidgets('no session: no household line', (tester) async {
    await pumpAccess(tester);
    expect(find.byKey(const ValueKey('access-keys-household')), findsNothing);
  });

  testWidgets('the token limit is explained', (tester) async {
    await pumpAccess(tester, seed: (r) => r.limitReached = true);
    await tapText(tester, 'Zugriffsschlüssel erstellen');
    await tester.enterText(find.widgetWithText(LabeledField, 'Name'), 'Siri');
    await tapText(tester, 'Erstellen');
    expect(find.text('Höchstens 20 aktive Zugriffsschlüssel.'), findsOneWidget);
    expect(find.textContaining('fgp_'), findsNothing);
  });

  testWidgets('revoking asks first, then removes the token', (tester) async {
    await pumpAccess(
      tester,
      seed: (r) => r.tokens.add(
        AccessToken(
          id: 'siri',
          name: 'Siri',
          hint: 'abcd',
          createdAt: DateTime(2026, 10, 2),
          lastUsedAt: DateTime(2026, 10, 20),
        ),
      ),
    );
    expect(
      find.text('…abcd · Erstellt am 2.10.2026 · Zuletzt benutzt 20.10.2026'),
      findsOneWidget,
    );

    await tester.tap(find.byTooltip('Siri widerrufen'));
    await tester.pumpAndSettle();
    expect(find.text('Zugriffsschlüssel widerrufen?'), findsOneWidget);
    await tapText(tester, 'Abbrechen');
    expect(repo.revoked, isEmpty);

    await tester.tap(find.byTooltip('Siri widerrufen'));
    await tester.pumpAndSettle();
    await tapText(tester, 'Widerrufen');
    expect(repo.revoked, ['siri']);
    await tapText(tester, 'Erweitert · Schlüssel und API');
    expect(find.text('Siri'), findsNothing);
    expect(find.text('Kein aktiver Zugriffsschlüssel.'), findsOneWidget);
  });

  ConnectedApp claude({String? device, DateTime? lastUsedAt}) => ConnectedApp(
    clientId: 'client-1',
    name: 'Claude',
    grantedAt: DateTime(2026, 10, 21),
    scopes: const ['openid', 'email', 'offline_access'],
    device: device,
    lastUsedAt: lastUsedAt,
  );

  testWidgets(
    'a list puts connection instructions and permissions before keys',
    (tester) async {
      const home = Household(
        id: 'home',
        name: 'Trip',
        listId: 'trip',
        isDefault: true,
      );
      final session = TestSession(const InHousehold('peter', home, [home]));
      addTearDown(session.close);
      await pumpAccess(
        tester,
        session: session,
        premium: true,
        language: 'en',
        size: const Size(358, 812),
        flags: {'public-api'},
        seed: (r) => r
          ..listsStoresOn = true
          ..apps.add(
            ConnectedApp(
              clientId: 'agent',
              name: 'Planner',
              grantedAt: DateTime(2026, 12),
              scopes: const ['openid'],
              grantedLists: const ['Trip'],
              listAccess: 'all',
            ),
          ),
      );
      final instructions = find.byKey(const ValueKey('assistant-setup-prompt'));
      final advanced = find.text('Advanced · Keys and API');
      expect(
        tester.getTopLeft(instructions).dy,
        lessThan(tester.getTopLeft(find.text('Planner')).dy),
      );
      expect(
        tester.getTopLeft(find.text('Planner')).dy,
        lessThan(tester.getTopLeft(advanced).dy),
      );
      await tapText(tester, 'Planner');
      expect(
        find.textContaining(
          'lists you create later or that are shared with you later',
        ),
        findsOneWidget,
      );
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets('Market AK1 works without first trip or the Claude listing', (
    tester,
  ) async {
    const home = Household(
      id: 'home',
      name: 'Trip',
      listId: 'trip',
      isDefault: true,
    );
    final session = TestSession(const InHousehold('peter', home, [home]));
    addTearDown(session.close);
    await pumpAccess(
      tester,
      session: session,
      language: 'en',
      size: const Size(358, 780),
      premium: true,
      showChatGpt: true,
      showClaude: false,
      flags: {},
    );
    final manual = find.byKey(const ValueKey('assistant-manual'));
    expect(find.text('You don’t need a key.'), findsNothing);
    expect(
      find.textContaining('open your AI app and paste it'),
      findsOneWidget,
    );
    expect(find.byKey(const ValueKey('oauth-guide')), findsNothing);
    expect(find.byKey(const ValueKey('assistant-open-listing')), findsNothing);
    final prompt = tester
        .widget<Text>(find.byKey(const ValueKey('assistant-setup-prompt')))
        .data;
    expect(prompt, contains('Install the Snacklist plugin or connector'));
    expect(prompt, contains('https://mcp.snacklist.app'));
    expect(prompt, isNot(contains('ChatGPT')));
    expect(prompt, isNot(contains('Trip')));
    final copy = find.byKey(const ValueKey('assistant-setup'));
    expect(find.text('Copy setup instructions'), findsOneWidget);
    expect(find.text('Connect your assistant'), findsNothing);
    expect(find.byType(AssistantSetupPage), findsNothing);
    final writes = <Object?>[];
    final messenger = tester.binding.defaultBinaryMessenger
      ..setMockMethodCallHandler(SystemChannels.platform, (call) async {
        if (call.method == 'Clipboard.setData') {
          writes.add(call.arguments);
        }
        return null;
      });
    addTearDown(
      () => messenger.setMockMethodCallHandler(SystemChannels.platform, null),
    );
    await tester.ensureVisible(copy);
    await tester.pumpAndSettle();
    await tester.tap(copy);
    await tester.pumpAndSettle();
    expect(writes, [
      {'text': prompt},
    ]);
    expect(find.text('Copied'), findsOneWidget);
    expect(find.byKey(const ValueKey('oauth-guide')), findsNothing);
    await tester.ensureVisible(manual);
    await tester.pumpAndSettle();
    await tester.tap(manual);
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('oauth-guide')), findsOneWidget);
    final link = find.ancestor(
      of: find.byKey(const ValueKey('assistant-open-listing')),
      matching: find.byType(Link),
    );
    expect(tester.widget<Link>(link).uri, Uri.parse(chatgptListingUrl));
    expect(find.text('Open ChatGPT'), findsOneWidget);
    expect(find.textContaining('Claude'), findsNothing);
    expect(find.text('Review access'), findsOneWidget);
    await tester.tap(manual);
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('oauth-guide')), findsNothing);
    expect(find.byKey(const ValueKey('assistant-open-listing')), findsNothing);
    expect(writes, hasLength(1));
    expect(repo.tokens, isEmpty);
    expect(repo.apps, isEmpty);
  });

  testWidgets('Market AK1 German setup prompt and copy label', (tester) async {
    const home = Household(
      id: 'home',
      name: 'Trip',
      listId: 'trip',
      isDefault: true,
    );
    final session = TestSession(const InHousehold('peter', home, [home]));
    addTearDown(session.close);
    await pumpAccess(
      tester,
      session: session,
      size: const Size(358, 780),
      premium: true,
      showChatGpt: false,
      flags: {},
    );
    expect(find.text('Du brauchst keinen Schlüssel.'), findsNothing);
    expect(find.byKey(const ValueKey('assistant-open-listing')), findsNothing);
    expect(find.textContaining('Snacklist-Connector'), findsOneWidget);
    expect(find.text('Anleitung kopieren'), findsOneWidget);
    expect(find.text('Einrichtung starten'), findsNothing);
    expect(find.textContaining('Öffne deine KI-App'), findsOneWidget);
    expect(find.byKey(const ValueKey('oauth-guide')), findsNothing);
    final manual = find.byKey(const ValueKey('assistant-manual'));
    await tester.ensureVisible(manual);
    await tester.pumpAndSettle();
    await tester.tap(manual);
    await tester.pumpAndSettle();
    expect(find.text('Snacklist hinzufügen'), findsOneWidget);
    expect(find.text('Bei Snacklist anmelden'), findsOneWidget);
    expect(find.text('Zugriff prüfen'), findsOneWidget);
    expect(find.byKey(const ValueKey('assistant-open-listing')), findsNothing);
    await tester.tap(manual);
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(
      find.byKey(const ValueKey('access-keys-household')).first,
      200,
    );
    expect(find.text('Schlüssel für „Trip“'), findsWidgets);
  });

  for (final access in ['create', 'unknown', 'all']) {
    testWidgets('no live list never masks a $access grant', (tester) async {
      await pumpAccess(
        tester,
        language: 'en',
        seed: (r) => r.apps.add(
          ConnectedApp(
            clientId: 'agent',
            name: 'Planner',
            grantedAt: DateTime(2026, 12),
            scopes: const ['openid'],
            grantedLists: const [],
            listAccess: access == 'unknown' ? null : access,
          ),
        ),
      );
      await tapText(tester, 'Planner');
      Finder permission(String label) => find.descendant(
        of: find.byKey(const ValueKey('app-details')),
        matching: find.textContaining(label),
      );
      expect(permission('No lists shared'), findsNothing);
      expect(
        permission(switch (access) {
          'create' => 'create and use private lists',
          'all' => 'every list you create or join later',
          _ => 'Couldn’t load all permissions',
        }),
        findsOneWidget,
      );
      expect(
        find.byKey(const ValueKey('app-details-disconnect')),
        findsOneWidget,
      );
    });
  }

  testWidgets('a connection shows the lists it can actually access', (
    tester,
  ) async {
    await pumpAccess(
      tester,
      seed: (r) => r.apps.add(
        ConnectedApp(
          clientId: 'client-1',
          name: 'Trip agent',
          grantedAt: DateTime(2026, 11),
          scopes: const ['openid'],
          grantedLists: const ['Hütte', 'Baumarkt'],
        ),
      ),
    );
    await tapText(tester, 'Trip agent');
    expect(find.text('Hütte'), findsOneWidget);
    expect(find.text('Baumarkt'), findsOneWidget);
    expect(find.textContaining('häufige Käufe'), findsOneWidget);
    expect(find.textContaining('Trip agent und sein Anbieter'), findsOneWidget);
    expect(find.textContaining('Listen und Läden anlegen'), findsNothing);
  });

  testWidgets('Market independent list shows and disconnects a client', (
    tester,
  ) async {
    const home = Household(
      id: 'home',
      name: 'Trip',
      listId: 'trip',
      isDefault: true,
    );
    final session = TestSession(const InHousehold('peter', home, [home]));
    addTearDown(session.close);
    await pumpAccess(
      tester,
      session: session,
      flags: <String>{},
      seed: (r) => r.apps.add(claude()),
      size: const Size(358, 812),
    );
    // Managing an existing grant never requires starting a new setup.
    expect(find.byKey(const ValueKey('assistant-setup')), findsNothing);
    expect(find.byKey(const ValueKey('assistant-manual')), findsNothing);
    expect(find.byKey(const ValueKey('oauth-guide')), findsNothing);
    await tapText(tester, 'Claude');
    expect(
      find.byKey(const ValueKey('app-details-disconnect')),
      findsOneWidget,
    );
    await tester.tap(find.byKey(const ValueKey('app-details-disconnect')));
    await tester.pumpAndSettle();
    expect(find.byType(MarketConfirm), findsOneWidget);
    await tapText(tester, 'Trennen');
    expect(repo.disconnected, ['client-1']);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Market keeps a scoped key revocable with the API offer off', (
    tester,
  ) async {
    const home = Household(
      id: 'home',
      name: 'Trip',
      listId: 'trip',
      isDefault: true,
    );
    final session = TestSession(const InHousehold('peter', home, [home]));
    addTearDown(session.close);
    tester.platformDispatcher.textScaleFactorTestValue = 2;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    await pumpAccess(
      tester,
      session: session,
      language: 'en',
      flags: {unifiedKeysFlag, apiSnacklistAppFlag},
      seed: (r) => r.tokens.add(
        AccessToken(
          id: 'key-1',
          name: 'Kitchen display',
          kind: AccessKind.api,
          scopes: ApiScopes.read,
          hint: '0001',
          createdAt: DateTime(2026, 10, 12),
        ),
      ),
      size: const Size(320, 568),
    );
    final revoke = find.byTooltip('Revoke Kitchen display');
    await tester.scrollUntilVisible(revoke, 300);
    await tester.pumpAndSettle();
    final row = tester.widget<MarketMenuRow>(
      find.byKey(const ValueKey('api-key-tile')),
    );
    expect(row.detail, contains('Read only'));
    expect(find.byKey(const ValueKey('api-create')), findsNothing);
    expect(find.byKey(const ValueKey('api-url')), findsNothing);
    await tester.tap(revoke);
    await tester.pumpAndSettle();
    final cancel = find.byKey(const ValueKey('market-cancel'));
    await tester.ensureVisible(cancel);
    await tester.tap(cancel);
    await tester.pumpAndSettle();
    expect(repo.revoked, isEmpty);
    expect(revoke, findsOneWidget);
  });

  testWidgets('Market independent list key revoke requires confirmation', (
    tester,
  ) async {
    const home = Household(
      id: 'home',
      name: 'Trip',
      listId: 'trip',
      isDefault: true,
    );
    final session = TestSession(const InHousehold('peter', home, [home]));
    addTearDown(session.close);
    await pumpAccess(
      tester,
      session: session,
      flags: {'public-api'},
      seed: (r) => r.tokens.add(
        AccessToken(
          id: 'key-1',
          name: 'Dashboard',
          kind: AccessKind.api,
          scopes: ApiScopes.read,
          hint: 'beef',
          createdAt: DateTime(2026, 10, 30),
        ),
      ),
      size: const Size(358, 812),
    );
    final revoke = find.byTooltip('Dashboard widerrufen');
    await tester.scrollUntilVisible(revoke, 200);
    await tester.pumpAndSettle();
    await tester.ensureVisible(revoke);
    await tester.pumpAndSettle();
    await tester.tap(revoke);
    await tester.pumpAndSettle();
    expect(find.byType(MarketConfirm), findsOneWidget);
    await tapText(tester, 'Widerrufen');
    expect(repo.revoked, ['key-1']);
    expect(tester.takeException(), isNull);
  });

  testWidgets('a connected app names its device and last activity', (
    tester,
  ) async {
    await pumpAccess(
      tester,
      seed: (r) => r.apps.add(
        claude(device: 'Chrome · macOS', lastUsedAt: DateTime(2026, 11, 2)),
      ),
    );
    await tapText(tester, 'Claude');
    final details = find.byKey(const ValueKey('app-details'));
    for (final line in [
      'Freigegeben auf Chrome · macOS',
      'Verbunden am 21.10.2026',
      'Zuletzt aktiv 2.11.2026',
    ]) {
      expect(
        find.descendant(of: details, matching: find.text(line)),
        findsOneWidget,
      );
    }
    expect(
      find.textContaining('Anmeldung bestätigen'),
      findsNothing,
      reason: 'the scopes are no longer listed as text',
    );
  });

  testWidgets('a grant from before job 80 shows its date only', (tester) async {
    await pumpAccess(tester, seed: (r) => r.apps.add(claude()));
    expect(find.text('Verbunden am 21.10.2026'), findsOneWidget);
  });

  testWidgets('a tap opens the details in plain words, in German', (
    tester,
  ) async {
    await pumpAccess(
      tester,
      seed: (r) => r
        ..listsStoresOn = true
        ..apps.add(claude(device: 'Safari · iOS')),
    );
    await tapText(tester, 'Claude');
    final details = find.byKey(const ValueKey('app-details'));
    Finder inSheet(String text) =>
        find.descendant(of: details, matching: find.text(text));
    expect(inSheet('Freigegeben auf Safari · iOS'), findsOneWidget);
    expect(inSheet('Verbunden am 21.10.2026'), findsOneWidget);
    expect(inSheet('Noch nicht aktiv'), findsOneWidget);
    expect(inSheet('Was Claude darf'), findsOneWidget);
    expect(
      inSheet(
        'Einträge deiner Einkaufsliste lesen. Kann auch Einträge hinzufügen, '
        'ändern, abhaken und löschen, Listen und Läden anlegen und '
        'umbenennen und die Reihenfolge in einem Laden festlegen. Claude und '
        'sein Anbieter erhalten dabei die Inhalte eurer Liste.',
      ),
      findsOneWidget,
    );
    expect(inSheet('Deine E-Mail-Adresse sehen.'), findsOneWidget);
    expect(
      inSheet('Verbunden bleiben, bis du die Verbindung trennst.'),
      findsOneWidget,
    );

    await tester.tap(find.byKey(const ValueKey('app-details-disconnect')));
    await tester.pumpAndSettle();
    await tapText(tester, 'Trennen');
    expect(repo.disconnected, ['client-1']);
    expect(details, findsNothing, reason: 'the sheet closes once it is gone');
    expect(find.text('Noch keine App verbunden.'), findsOneWidget);
  });

  testWidgets(
    'the details leave out lists and stores while the switch is off',
    (tester) async {
      await pumpAccess(tester, seed: (r) => r.apps.add(claude()));
      await tapText(tester, 'Claude');
      expect(
        find.textContaining(
          'Kann auch Einträge hinzufügen, ändern, abhaken und löschen.',
        ),
        findsOneWidget,
      );
      expect(find.textContaining('Listen und Läden'), findsNothing);
    },
  );

  testWidgets('the details in English; cancelling keeps the sheet', (
    tester,
  ) async {
    await pumpAccess(
      tester,
      language: 'en',
      seed: (r) => r.apps.add(
        claude(device: 'Firefox · Linux', lastUsedAt: DateTime(2026, 11, 3)),
      ),
    );
    await tapText(tester, 'Claude');
    expect(find.text('Approved on Firefox · Linux'), findsOneWidget);
    expect(find.text('Last active 11/3/2026'), findsOneWidget);
    expect(find.text('What Claude can do'), findsOneWidget);
    expect(find.text('See your email address.'), findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('app-details-disconnect')));
    await tester.pumpAndSettle();
    await tapText(tester, 'Cancel');
    expect(repo.disconnected, isEmpty);
    expect(find.byKey(const ValueKey('app-details')), findsOneWidget);
  });

  testWidgets('connected apps can be disconnected', (tester) async {
    await pumpAccess(tester, seed: (r) => r.apps.add(claude()));
    expect(find.text('Claude'), findsOneWidget);

    await tester.tap(find.byTooltip('Claude trennen'));
    await tester.pumpAndSettle();
    expect(find.text('Claude trennen?'), findsOneWidget);
    await tapText(tester, 'Trennen');
    expect(repo.disconnected, ['client-1']);
    expect(find.text('Claude'), findsNothing);
    expect(find.text('Noch keine App verbunden.'), findsOneWidget);
  });

  group('API', () {
    Finder key(String k) => find.byKey(ValueKey(k));

    AccessToken apiKey(String name, ApiScopes scopes) => AccessToken(
      id: name,
      name: name,
      kind: AccessKind.api,
      scopes: scopes,
      hint: 'beef',
      createdAt: DateTime(2026, 10, 30),
    );

    void twoKeys(FakeAccessRepository r) => r.tokens.addAll([
      apiKey('Home Assistant', ApiScopes.readWrite),
      apiKey('Dashboard', ApiScopes.read),
    ]);

    Future<void> openCreate(WidgetTester tester) async {
      await tester.scrollUntilVisible(key('api-create'), 200);
      await tester.tap(key('api-create'));
      await tester.pumpAndSettle();
    }

    Future<void> createApiKey(
      WidgetTester tester,
      String name, {
      String? scope,
    }) async {
      await openCreate(tester);
      await tester.enterText(find.widgetWithText(LabeledField, 'Name'), name);
      if (scope != null) {
        await tester.tap(key(scope));
        await tester.pumpAndSettle();
      }
      await tapText(tester, 'Erstellen');
    }

    testWidgets('flag off and no keys: no API section', (tester) async {
      await pumpAccess(tester, flags: {});
      expect(key('api-section'), findsNothing);
      expect(key('api-create'), findsNothing);
    });

    testWidgets('no Flags above the screen counts as off', (tester) async {
      await pumpAccess(tester);
      expect(key('api-section'), findsNothing);
    });

    testWidgets('flag off: existing keys stay listed to revoke, nothing new', (
      tester,
    ) async {
      await pumpAccess(tester, seed: twoKeys, flags: {});
      expect(key('api-section'), findsOneWidget);
      expect(key('api-key-tile'), findsNWidgets(2));
      expect(key('api-create'), findsNothing);
      expect(key('api-url'), findsNothing);
      expect(
        find.text(
          '…beef · Lesen und schreiben · Erstellt am 30.10.2026 · '
          'Noch nie benutzt',
        ),
        findsOneWidget,
      );
      expect(
        find.text(
          '…beef · Nur lesen · Erstellt am 30.10.2026 · '
          'Noch nie benutzt',
        ),
        findsOneWidget,
      );
      expect(
        find.text('Kein aktiver Zugriffsschlüssel.'),
        findsOneWidget,
        reason: 'API keys are not MCP tokens',
      );

      await tester.tap(find.byTooltip('Dashboard widerrufen'));
      await tester.pumpAndSettle();
      expect(find.text('API-Schlüssel widerrufen?'), findsOneWidget);
      await tapText(tester, 'Widerrufen');
      expect(repo.revoked, ['Dashboard']);
      expect(key('api-key-tile'), findsOneWidget);
    });

    testWidgets('flag on: URL, docs, and an empty list', (tester) async {
      await pumpAccess(tester, flags: {'public-api'});
      expect(find.text('API'), findsOneWidget);
      expect(
        find.text(
          'https://jdwqrallbpdbshrdhenk.supabase.co/functions/v1/api/v1',
        ),
        findsOneWidget,
      );
      expect(key('api-docs'), findsOneWidget);
      expect(find.text('Für eigene Skripte und Automationen'), findsOneWidget);
      expect(find.text('Kein aktiver API-Schlüssel.'), findsOneWidget);
    });

    testWidgets('api-snacklist-app: the own domain, shown and copied', (
      tester,
    ) async {
      final copied = <Object?>[];
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform,
        (call) async {
          if (call.method == 'Clipboard.setData') {
            copied.add((call.arguments as Map<Object?, Object?>)['text']);
          }
          return null;
        },
      );
      addTearDown(
        () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
          SystemChannels.platform,
          null,
        ),
      );
      await pumpAccess(tester, flags: {'public-api', 'api-snacklist-app'});
      expect(find.text('https://api.snacklist.app/v1'), findsOneWidget);
      expect(
        find.text(
          'https://jdwqrallbpdbshrdhenk.supabase.co/functions/v1/api/v1',
        ),
        findsNothing,
      );

      await tester.tap(
        find.descendant(of: key('api-url'), matching: find.byIcon(Icons.copy)),
      );
      await tester.pump();
      expect(copied, ['https://api.snacklist.app/v1']);
    });

    testWidgets('a read-only key by default, shown once', (tester) async {
      await pumpAccess(tester, flags: {'public-api'});
      await createApiKey(tester, 'Dashboard');

      expect(repo.apiScopes, [ApiScopes.read]);
      expect(find.text('API-Schlüssel erstellt'), findsOneWidget);
      expect(
        find.text(
          'Kopiere den Schlüssel jetzt. Er wird nicht noch einmal angezeigt.',
        ),
        findsOneWidget,
      );
      expect(find.text(apiSecret), findsOneWidget);
      await tapText(tester, 'Fertig');

      expect(find.text(apiSecret), findsNothing);
      expect(key('api-key-tile'), findsOneWidget);
      expect(
        find.text(
          '…9876 · Nur lesen · Erstellt am 2.11.2026 · '
          'Noch nie benutzt',
        ),
        findsOneWidget,
      );
      expect(find.text('Kein aktiver Zugriffsschlüssel.'), findsOneWidget);
    });

    testWidgets('a read-and-write key, in English', (tester) async {
      await pumpAccess(tester, flags: {'public-api'}, language: 'en');
      await openCreate(tester);
      expect(find.text('Read only'), findsOneWidget);
      await tester.enterText(
        find.widgetWithText(LabeledField, 'Name'),
        'Home Assistant',
      );
      await tester.tap(key('api-scope-write'));
      await tester.pumpAndSettle();
      await tapText(tester, 'Create');

      expect(repo.apiScopes, [ApiScopes.readWrite]);
      expect(find.text('API key created'), findsOneWidget);
      expect(find.text(apiSecret), findsOneWidget);
      await tapText(tester, 'Done');
      expect(find.textContaining('Read and write'), findsOneWidget);
    });

    testWidgets('the API key limit is explained', (tester) async {
      await pumpAccess(
        tester,
        flags: {'public-api'},
        seed: (r) => r.apiRefusal = 'too_many_tokens',
      );
      await createApiKey(tester, 'Eleventh', scope: 'api-scope-write');
      expect(repo.apiScopes, [ApiScopes.readWrite]);
      expect(
        find.text('Höchstens 10 aktive API-Schlüssel. Widerrufe erst einen.'),
        findsOneWidget,
      );
      expect(find.text(apiSecret), findsNothing);
    });

    testWidgets('outside the app session no key is made', (tester) async {
      await pumpAccess(
        tester,
        flags: {'public-api'},
        language: 'en',
        seed: (r) => r.apiRefusal = 'session_required',
      );
      await openCreate(tester);
      await tester.enterText(find.widgetWithText(LabeledField, 'Name'), 'x');
      await tapText(tester, 'Create');
      expect(
        find.text(
          "You can only create API keys here in the app while you're "
          'signed in.',
        ),
        findsOneWidget,
      );
    });

    testWidgets('while the server has the API off no key is made', (
      tester,
    ) async {
      await pumpAccess(
        tester,
        flags: {'public-api'},
        seed: (r) => r.apiRefusal = 'api_disabled',
      );
      await createApiKey(tester, 'Home Assistant', scope: 'api-scope-write');
      expect(
        find.text('Die API ist noch nicht freigeschaltet.'),
        findsOneWidget,
      );
      expect(find.text(apiSecret), findsNothing);
    });
  });

  group('Siri', () {
    AccessToken token(String id, String name, {AccessKind kind = .pat}) =>
        AccessToken(
          id: id,
          name: name,
          kind: kind,
          hint: id.substring(0, 4),
          createdAt: DateTime(2026, 10, 31),
        );

    FakeSiriChannel thisIphone(String id) =>
        FakeSiriChannel()
          ..entry = SiriKeychainEntry(id: id, userId: 'u1', sessionId: 's1');

    void twoIphones(FakeAccessRepository r) => r.tokens.addAll([
      token('here-id', 'Siri', kind: .siri),
      token('else-id', 'Siri', kind: .siri),
    ]);

    testWidgets('Market keeps both languages in the Siri sheet', (
      tester,
    ) async {
      const home = Household(
        id: 'home',
        name: 'Trip',
        listId: 'trip',
        isDefault: true,
      );
      final session = TestSession(const InHousehold('peter', home, [home]));
      addTearDown(session.close);
      await pumpAccess(
        tester,
        session: session,
        flags: <String>{},
        siri: thisIphone('here-id'),
        seed: twoIphones,
        size: const Size(320, 568),
      );
      final phrases = find.byKey(const ValueKey('siri-phrases'));
      await tester.scrollUntilVisible(phrases.hitTestable(), 150);
      await tester.pumpAndSettle();
      await tester.tap(phrases);
      await tester.pumpAndSettle();
      expect(find.byType(MarketMenuSheet), findsOneWidget);
      expect(find.text('„Snacklist, füge etwas hinzu“'), findsOneWidget);
      expect(find.text('„Snacklist add“'), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey('siri-phrases-close')));
      await tester.pumpAndSettle();
      expect(find.byType(MarketMenuSheet), findsNothing);
    });

    testWidgets('the card and rows on this iPhone, in German', (tester) async {
      await pumpAccess(tester, siri: thisIphone('here-id'), seed: twoIphones);

      expect(
        find.text('Sag zum Beispiel: „Hey Siri, Snacklist, füge etwas hinzu“.'),
        findsOneWidget,
      );
      expect(find.text('Siri (dieses iPhone)'), findsOneWidget);
      expect(find.text('Siri (anderes iPhone)'), findsOneWidget);
      expect(find.text('Kein aktiver Zugriffsschlüssel.'), findsOneWidget);
      expect(find.byKey(const ValueKey('siri-card')), findsOneWidget);
      expect(find.byKey(const ValueKey('siri-legacy-hint')), findsNothing);
      expect(find.byKey(const ValueKey('siri-tip')), findsNothing);

      await tapText(tester, 'Siri-Sätze anzeigen');
      expect(find.text('„Snacklist, füge etwas hinzu“'), findsOneWidget);
      expect(find.text('„Snacklist, was steht drauf“'), findsOneWidget);
      expect(find.text('„Öffne meine Snacklist“'), findsOneWidget);
      expect(find.text('„Snacklist add“'), findsOneWidget);
      expect(find.text('Auf Englisch'), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey('siri-phrases-close')));
      await tester.pumpAndSettle();
      expect(find.text('Siri-Sätze'), findsNothing);
    });

    testWidgets('the card and rows on this iPhone, in English', (tester) async {
      await pumpAccess(
        tester,
        siri: thisIphone('else-id'),
        seed: twoIphones,
        language: 'en',
      );

      expect(
        find.text('For example, say “Hey Siri, Snacklist add”.'),
        findsOneWidget,
      );
      expect(find.text('Siri (this iPhone)'), findsOneWidget);
      expect(find.text('Siri (other iPhone)'), findsOneWidget);

      await tapText(tester, 'Show Siri phrases');
      expect(find.text('“Snacklist add”'), findsOneWidget);
      expect(find.text("“Snacklist what's on the list”"), findsOneWidget);
      expect(find.text('“Open my Snacklist”'), findsOneWidget);
      expect(find.text('“Snacklist, füge etwas hinzu”'), findsOneWidget);
    });

    testWidgets('a Siri credential is revoked like a token', (tester) async {
      await pumpAccess(tester, siri: thisIphone('here-id'), seed: twoIphones);

      await tester.tap(find.byTooltip('Siri (anderes iPhone) widerrufen'));
      await tester.pumpAndSettle();
      expect(find.text('Siri-Zugang widerrufen?'), findsOneWidget);
      await tapText(tester, 'Widerrufen');

      expect(repo.revoked, ['else-id']);
      expect(find.text('Siri (anderes iPhone)'), findsNothing);
      expect(find.text('Siri (dieses iPhone)'), findsOneWidget);
    });

    testWidgets('elsewhere no card, but the rows to revoke', (tester) async {
      await pumpAccess(tester, seed: twoIphones);

      expect(find.byKey(const ValueKey('siri-card')), findsNothing);
      expect(find.text('Siri (anderes iPhone)'), findsNWidgets(2));
    });

    testWidgets('no Siri section elsewhere without Siri rows', (tester) async {
      await pumpAccess(
        tester,
        seed: (r) => r.tokens.add(token('pat-id', 'Siri')),
      );
      expect(find.byKey(const ValueKey('siri-card')), findsNothing);
      expect(find.byKey(const ValueKey('siri-legacy-hint')), findsNothing);
      expect(find.text('Siri'), findsOneWidget, reason: 'the token only');
    });

    testWidgets('the old shortcut token gets a hint', (tester) async {
      await pumpAccess(
        tester,
        siri: FakeSiriChannel(),
        seed: (r) => r.tokens.addAll([
          token('pat1', 'Claude'),
          token('pat2', 'Mein Kurzbefehl'),
          token('siri', 'Siri', kind: .siri),
        ]),
      );
      expect(find.byKey(const ValueKey('siri-legacy-hint')), findsOneWidget);
      expect(
        find.text(
          'Den alten Kurzbefehl brauchst du nicht mehr. '
          'Seinen Zugriffsschlüssel „Mein Kurzbefehl“ kannst du löschen.',
        ),
        findsOneWidget,
      );
    });

    testWidgets('no hint without a shortcut token', (tester) async {
      await pumpAccess(
        tester,
        siri: FakeSiriChannel(),
        seed: (r) => r.tokens.addAll([
          token('pat1', 'Claude'),
          token('siri', 'Siri', kind: .siri),
        ]),
        language: 'en',
      );
      expect(find.byKey(const ValueKey('siri-card')), findsOneWidget);
      expect(find.byKey(const ValueKey('siri-legacy-hint')), findsNothing);
    });

    testWidgets('a revoked shortcut token loses its hint', (tester) async {
      await pumpAccess(
        tester,
        siri: FakeSiriChannel(),
        seed: (r) => r.tokens.add(token('pat-id', 'Siri Shortcut')),
      );
      expect(find.byKey(const ValueKey('siri-legacy-hint')), findsOneWidget);
      await tester.tap(find.byTooltip('Siri Shortcut widerrufen'));
      await tester.pumpAndSettle();
      await tapText(tester, 'Widerrufen');
      expect(find.byKey(const ValueKey('siri-legacy-hint')), findsNothing);
    });
  });

  group('name dialogs on a small phone, keyboard open, text x2', () {
    Future<void> shrink(WidgetTester tester) async {
      tester.view
        ..physicalSize = const Size(320, 568)
        ..viewInsets = const FakeViewPadding(bottom: 253);
      tester.platformDispatcher.textScaleFactorTestValue = 2;
      addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      await tester.pumpAndSettle();
    }

    Future<void> expectFits(WidgetTester tester) async {
      expect(tester.takeException(), isNull);
      final dialog = tester.getRect(
        find
            .descendant(
              of: find.byType(Dialog),
              matching: find.byType(Material),
            )
            .first,
      );
      expect(dialog.bottom, lessThanOrEqualTo(568 - 253));
      // Short viewports put the whole form on one scroll path.
      for (final target in [
        find.widgetWithText(LabeledField, 'Name'),
        find.byKey(const ValueKey('market-cancel')),
        find.byKey(const ValueKey('market-confirm')),
      ]) {
        await tester.ensureVisible(target);
        await tester.pumpAndSettle();
        expect(dialog.contains(tester.getCenter(target)), isTrue);
      }
    }

    testWidgets('the token name: buttons right under the field', (
      tester,
    ) async {
      await pumpAccess(tester);
      await tapText(tester, 'Zugriffsschlüssel erstellen');
      await shrink(tester);
      await expectFits(tester);
      final field = tester.getRect(find.widgetWithText(LabeledField, 'Name'));
      expect(
        tester.getRect(find.byKey(const ValueKey('market-confirm'))).top -
            field.bottom,
        lessThanOrEqualTo(32),
      );
    });

    testWidgets('the API key: actions remain reachable past the scopes', (
      tester,
    ) async {
      await pumpAccess(tester, flags: {'public-api'});
      await tester.scrollUntilVisible(
        find.byKey(const ValueKey('api-create')),
        200,
      );
      await tester.tap(find.byKey(const ValueKey('api-create')));
      await tester.pumpAndSettle();
      await shrink(tester);
      await expectFits(tester);
    });
  });

  group('job 397 with job 500: one cap, two sections', () {
    Finder key(String k) => find.byKey(ValueKey(k));

    void unifiedWithKeys(FakeAccessRepository r) {
      r.unified = true;
      r.tokens.addAll([
        AccessToken(
          id: 'mcp',
          name: 'KI-Assistent',
          scopes: ApiScopes.readWrite,
          hint: 'aaaa',
          createdAt: DateTime(2026, 11, 20),
        ),
        AccessToken(
          id: 'api',
          name: 'Dashboard',
          kind: AccessKind.api,
          scopes: ApiScopes.read,
          hint: 'bbbb',
          createdAt: DateTime(2026, 11, 21),
        ),
      ]);
    }

    Future<void> createVia(WidgetTester tester, String button) async {
      await tester.scrollUntilVisible(key(button), 200);
      await tester.tap(key(button));
      await tester.pumpAndSettle();
      await tester.enterText(find.widgetWithText(LabeledField, 'Name'), 'x');
      await tapText(tester, 'Erstellen');
    }

    testWidgets('MCP tokens under MCP, API keys under API, each once', (
      tester,
    ) async {
      await pumpAccess(
        tester,
        seed: unifiedWithKeys,
        flags: {'unified-keys', 'public-api'},
      );
      expect(key('mcp-section'), findsOneWidget);
      expect(key('api-section'), findsOneWidget);
      expect(find.text('KI-Assistent'), findsOneWidget);
      expect(find.text('Dashboard'), findsOneWidget);
      final order = [
        key('mcp-section'),
        find.text('KI-Assistent'),
        key('api-section'),
        find.text('Dashboard'),
      ].map((f) => tester.getTopLeft(f).dy).toList();
      expect(order, [...order]..sort(), reason: 'top to bottom');
      expect(
        find.text('…aaaa · Erstellt am 20.11.2026 · Noch nie benutzt'),
        findsOneWidget,
        reason: 'an MCP token names no scopes',
      );
      expect(
        find.text(
          '…bbbb · Nur lesen · Erstellt am 21.11.2026 · Noch nie benutzt',
        ),
        findsOneWidget,
      );
      expect(key('access-token-create'), findsOneWidget);
      expect(key('api-create'), findsOneWidget);
      expect(find.text('Schlüssel erstellen'), findsNothing);
      expect(
        find.textContaining('Ein Zugriffsschlüssel verbindet'),
        findsNothing,
      );

      await tester.tap(find.byTooltip('Dashboard widerrufen'));
      await tester.pumpAndSettle();
      expect(find.text('API-Schlüssel widerrufen?'), findsOneWidget);
    });

    Future<void> openMcpDialog(WidgetTester tester) async {
      await tester.scrollUntilVisible(key('access-token-create'), 200);
      await tester.tap(key('access-token-create'));
      await tester.pumpAndSettle();
    }

    ApiScopes picked(WidgetTester tester) => tester
        .widget<RadioGroup<ApiScopes>>(find.byType(RadioGroup<ApiScopes>))
        .groupValue!;

    testWidgets('advanced keys describe access to one list only', (
      tester,
    ) async {
      const home = Household(
        id: 'home',
        name: 'Trip',
        listId: 'trip',
        isDefault: true,
      );
      final session = TestSession(const InHousehold('peter', home, [home]));
      addTearDown(session.close);
      await pumpAccess(
        tester,
        session: session,
        language: 'en',
        size: const Size(358, 812),
        seed: (r) => r.unified = true,
        flags: {'unified-keys', 'public-api'},
      );
      for (final id in ['access-token-create', 'api-create']) {
        await tester.scrollUntilVisible(key(id), 200);
        await tester.tap(key(id));
        await tester.pumpAndSettle();
        expect(picked(tester), ApiScopes.read);
        expect(
          find.textContaining('items and stores on this list'),
          findsOneWidget,
        );
        expect(
          find.textContaining('This key cannot create lists'),
          findsOneWidget,
        );
        expect(find.textContaining('categories'), findsNothing);
        await tapText(tester, 'Cancel');
      }
      expect(tester.takeException(), isNull);
    });

    testWidgets('job 500 S1: the MCP button asks what the key may do, read '
        'only by default; read only is an API key with {read}', (tester) async {
      await pumpAccess(
        tester,
        seed: (r) => r.unified = true,
        flags: {'unified-keys', 'public-api'},
      );
      await openMcpDialog(tester);
      expect(
        find.descendant(
          of: find.byType(MarketDecision),
          matching: find.text('Zugriffsschlüssel erstellen'),
        ),
        findsOneWidget,
      );
      expect(find.text('z. B. Claude oder Kurzbefehle'), findsOneWidget);
      expect(find.text('Nur lesen'), findsOneWidget);
      expect(find.text('Lesen und schreiben'), findsOneWidget);
      expect(picked(tester), ApiScopes.read);
      await tester.enterText(find.widgetWithText(LabeledField, 'Name'), 'x');
      await tapText(tester, 'Erstellen');
      expect(find.text('Zugriffsschlüssel erstellt'), findsOneWidget);
      await tapText(tester, 'Fertig');
      expect(repo.apiNames, ['x']);
      expect(repo.apiScopes, [ApiScopes.read]);
      expect(
        [for (final t in repo.tokens) (t.kind, t.scopes)],
        [(AccessKind.api, ApiScopes.read)],
        reason: 'the server holds an api key to its scopes on MCP',
      );
    });

    testWidgets('job 500 S1: read and write makes an MCP token', (
      tester,
    ) async {
      await pumpAccess(
        tester,
        seed: (r) => r.unified = true,
        flags: {'unified-keys', 'public-api'},
      );
      await openMcpDialog(tester);
      await tester.tap(key('api-scope-write'));
      await tester.pumpAndSettle();
      expect(picked(tester), ApiScopes.readWrite);
      await tester.enterText(find.widgetWithText(LabeledField, 'Name'), 'x');
      await tapText(tester, 'Erstellen');
      await tapText(tester, 'Fertig');
      expect(repo.apiScopes, isEmpty);
      expect(
        [for (final t in repo.tokens) (t.kind, t.scopes)],
        [(AccessKind.pat, ApiScopes.readWrite)],
      );
      expect(find.text('x'), findsOneWidget, reason: 'listed once');
    });

    testWidgets('job 500 S1: read and write at the cap is explained', (
      tester,
    ) async {
      await pumpAccess(
        tester,
        seed: (r) => r
          ..unified = true
          ..limitReached = true,
        flags: {'unified-keys', 'public-api'},
      );
      await openMcpDialog(tester);
      await tester.tap(key('api-scope-write'));
      await tester.pumpAndSettle();
      await tester.enterText(find.widgetWithText(LabeledField, 'Name'), 'x');
      await tapText(tester, 'Erstellen');
      expect(
        find.text(
          'Höchstens 20 aktive Zugriffsschlüssel. Widerrufe erst einen.',
        ),
        findsOneWidget,
      );
    });

    testWidgets('job 500 S1: Abbrechen makes no key', (tester) async {
      await pumpAccess(
        tester,
        seed: (r) => r.unified = true,
        flags: {'unified-keys', 'public-api'},
      );
      await openMcpDialog(tester);
      await tapText(tester, 'Abbrechen');
      expect(find.byType(MarketDecision), findsNothing);
      expect(repo.tokens, isEmpty);
      expect(repo.apiNames, isEmpty);
    });

    testWidgets('job 500 S1: without the shared keys the MCP button asks only '
        'the name (an API key would not work on MCP)', (tester) async {
      await pumpAccess(tester, flags: {'public-api'});
      await openMcpDialog(tester);
      expect(find.byType(RadioGroup<ApiScopes>), findsNothing);
      await tester.enterText(find.widgetWithText(LabeledField, 'Name'), 'x');
      await tapText(tester, 'Erstellen');
      await tapText(tester, 'Fertig');
      expect([for (final t in repo.tokens) t.kind], [AccessKind.pat]);
    });

    testWidgets('the API button makes an API key', (tester) async {
      await pumpAccess(
        tester,
        seed: (r) => r.unified = true,
        flags: {'unified-keys', 'public-api'},
      );
      await tester.scrollUntilVisible(key('api-create'), 200);
      await tester.tap(key('api-create'));
      await tester.pumpAndSettle();
      expect(
        find.descendant(
          of: find.byType(MarketDecision),
          matching: find.text('API-Schlüssel erstellen'),
        ),
        findsOneWidget,
      );
      await tester.enterText(find.widgetWithText(LabeledField, 'Name'), 'y');
      await tapText(tester, 'Erstellen');
      expect(find.text('API-Schlüssel erstellt'), findsOneWidget);
      expect(repo.apiNames, ['y']);
    });

    for (final (button, seed) in [
      (
        'access-token-create',
        (FakeAccessRepository r) => r.apiRefusal = 'too_many_tokens',
      ),
      (
        'api-create',
        (FakeAccessRepository r) => r.apiRefusal = 'too_many_tokens',
      ),
    ]) {
      testWidgets('$button: the shared cap of 20 is explained', (tester) async {
        await pumpAccess(
          tester,
          seed: (r) {
            r.unified = true;
            seed(r);
          },
          flags: {'unified-keys', 'public-api'},
        );
        await createVia(tester, button);
        expect(
          find.text(
            'Höchstens 20 aktive Zugriffsschlüssel. Widerrufe erst einen.',
          ),
          findsOneWidget,
        );
        expect(find.textContaining('fgp_'), findsNothing);
      });
    }

    testWidgets('outside the app session: the access key text', (tester) async {
      await pumpAccess(
        tester,
        seed: (r) => r
          ..unified = true
          ..apiRefusal = 'session_required',
        flags: {'unified-keys', 'public-api'},
      );
      await createVia(tester, 'api-create');
      expect(
        find.text(
          'Zugriffsschlüssel kannst du nur hier in der App erstellen, während '
          'du angemeldet bist.',
        ),
        findsOneWidget,
      );
    });

    testWidgets('the sections show while the server switch is unread, with '
        'no spinner', (tester) async {
      final answer = Completer<bool>();
      await pumpAccess(
        tester,
        seed: (r) => r.unifiedAnswer = answer,
        flags: {'unified-keys'},
        settle: false,
      );
      expect(key('mcp-section'), findsOneWidget);
      expect(key('access-token-create'), findsOneWidget);
      expect(find.text('Kein aktiver Zugriffsschlüssel.'), findsOneWidget);
      expect(find.byType(CircularProgressIndicator), findsNothing);
      answer.complete(true);
      await tester.pumpAndSettle();
      expect(key('mcp-section'), findsOneWidget);
      expect(key('access-token-create'), findsOneWidget);
    });
  });
}
