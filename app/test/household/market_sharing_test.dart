import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_confirm.dart';
import 'package:family_groceries/design/market_selection.dart';
import 'package:family_groceries/household/invite_repository.dart';
import 'package:family_groceries/household/invite_share.dart';
import 'package:family_groceries/household/invite_sheet.dart';
import 'package:family_groceries/household/sharing_sheet.dart';
import 'package:family_groceries/household/switcher_sheet.dart';
import 'package:family_groceries/list/list_screen.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter/gestures.dart' show kLongPressTimeout;
import 'package:flutter/rendering.dart' show RenderParagraph;
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../design/market_fixture.dart';
import '../design/recording_art.dart';
import '../list/fake_repository.dart';
import '../list/list_preview.dart';
import '../more/more_harness.dart';
import 'harness.dart';
import 'switcher_harness.dart';

Finder _key(String key) => find.byKey(ValueKey(key));

const _home = Household(
  id: 'home',
  listId: 'weekly',
  name: 'Groceries',
  memberCount: 2,
  isDefault: true,
  role: HouseholdRole.owner,
);
const _trip = Household(
  id: 'club',
  listId: 'weekend',
  name: 'Cabin trip',
  role: HouseholdRole.owner,
);

/// IDs intentionally differ. Invitations go to the list, older links and
/// membership queries go to its partition.
class _Shopper(super.initialState) extends TestSession {
  Household? offeredTrip;
  var refuseContact = false;

  // Mirror the repository. A response is a snapshot, not a live view of
  // the mutable fake, especially while the route animates closed.
  var offerReads = 0;
  var offline = false;

  @override
  Future<List<ShoppingOffer>> listOffers() async {
    offerReads++;
    if (offline) {
      throw const HouseholdError(HouseholdProblem.offline);
    }
    return List.of(offers);
  }

  @override
  Future<List<ShoppingContact>> contacts(String listId) async {
    if (offline) {
      throw const HouseholdError(HouseholdProblem.offline);
    }
    return List.of(partners);
  }

  void replace(InHousehold next) => emit(next);

  void accessChanged() {
    final current = state as InHousehold;
    replace(InHousehold(current.userId, current.household, current.households));
  }

  @override
  Future<void> inviteContact(String listId, String recipient) async {
    if (refuseContact) {
      throw HouseholdError.fromStatus('sharing_premium_required');
    }
    await super.inviteContact(listId, recipient);
    final index = partners.indexWhere((p) => p.user == recipient);
    final contact = partners[index];
    partners[index] = (user: recipient, name: contact.name, offer: 'personal');
  }

  @override
  Future<void> answerOffer(String id, {required bool accept}) async {
    await super.answerOffer(id, accept: accept);
    offers.removeWhere((o) => o.id == id);
    final current = state as InHousehold;
    if (offeredTrip case final trip? when accept) {
      replace(InHousehold(current.userId, trip, [...current.households, trip]));
    } else {
      replace(
        InHousehold(current.userId, current.household, current.households),
      );
    }
    final index = partners.indexWhere((p) => p.offer == id);
    if (index >= 0) {
      final person = partners[index];
      partners[index] = (user: person.user, name: person.name, offer: null);
    }
  }
}

class _Invites() extends FakeInvites {
  @override
  Future<Invite> create(
    String householdId, {
    InviteKind kind = InviteKind.person,
  }) async {
    final active = await super.create(householdId, kind: kind);
    // Non-redeemable example. No network or platform share sheet.
    final example = Invite(
      id: active.id,
      code: 'TRIP23${created.length}X',
      expiresAt: DateTime.utc(2026, 12, 27, 9, 30),
      kind: kind,
      maxUses: active.maxUses,
    );
    created[created.indexOf(active)] = example;
    return example;
  }
}

Future<SwitcherFixture> _pump(
  WidgetTester tester, {
  Household home = _home,
  Household trip = _trip,
  MarketPalette palette = MarketPalette.pickle,
  Brightness brightness = Brightness.light,
  Locale locale = const Locale('en'),
  double scale = 1,
  Size size = const Size(358, 780),
  FakeSharer? sharer,
  Set<String> flags = const {listDeclutterFlag, hideCategoriesFlag},
  bool incoming = false,
  bool returning = true,
  bool premium = false,
}) async {
  final preference = MarketPreference(PaletteCache(name: palette.name));
  addTearDown(preference.close);
  final households = [home, if (!incoming) trip];
  final session = _Shopper(
    InHousehold(incoming ? 'lea' : 'peter', home, households),
  );
  if (incoming) {
    session.offeredTrip = trip;
    session.offers.add((id: 'trip', name: trip.name, inviter: 'Peter'));
  } else {
    session.partners.add((user: 'lea', name: 'Lea', offer: null));
  }
  const owner = HouseholdMember(
    userId: 'peter',
    displayName: 'Peter',
    role: HouseholdRole.owner,
  );
  final invites = _Invites()
    ..memberLists['home'] = const [
      owner,
      HouseholdMember(userId: 'lea', displayName: 'Lea'),
    ]
    ..memberLists['club'] = [
      HouseholdMember(userId: 'peter', displayName: 'Peter', role: trip.role),
    ];
  final de = locale.languageCode == 'de';
  final a = home.listId ?? 'weekly';
  final b = trip.listId ?? 'weekend';
  void groceries(FakeRepository repo, String id, List<String> names) {
    repo
      ..stores = [
        Store(id: 'market', name: de ? 'Markt' : 'Market', sortOrder: 1),
      ]
      ..rows.clear();
    for (final name in names) {
      repo.remoteAdd(
        name,
        listId: id,
        storeId: 'market',
        quantity: switch (name) {
          'Oat milk' || 'Hafermilch' => '2 × 1 L',
          'Tomatoes' || 'Tomaten' => '500 g',
          _ => null,
        },
        properties: switch (name) {
          'Yogurt' => 'Plain, for breakfast',
          'Olives' => 'Pitted',
          _ => null,
        },
        addedBy: id == b ? 'peter' : 'lea',
      );
    }
  }

  final app = await pumpSwitcher(
    tester,
    households: households,
    premium: premium,
    homeLists: [HouseholdList(id: a, name: home.name, position: 0)],
    clubLists: [HouseholdList(id: b, name: trip.name, position: 0)],
    seed: (home, club) {
      if (incoming && !returning) {
        for (final repo in [home, club]) {
          repo
            ..me = 'lea'
            ..members = const [
              Member(id: 'lea', displayName: 'Lea', role: 'member'),
              Member(id: 'peter', displayName: 'Peter', role: 'owner'),
            ];
        }
      }
      groceries(
        home,
        a,
        de
            ? ['Brot', 'Olivenöl', 'Salz', 'Bananen']
            : ['Bread', 'Olive oil', 'Salt', 'Bananas', 'Toothpaste', 'Eggs'],
      );
      groceries(
        club,
        b,
        de
            ? ['Hafermilch', 'Tomaten']
            : ['Oat milk', 'Tomatoes', 'Olives', 'Yogurt', 'Marshmallows'],
      );
    },
    shopper: session,
    inviteServer: invites,
    sharer: sharer,
    preference: preference,
    returning: returning,
    brightness: brightness,
    textScale: scale,
    size: size,
    insets: (top: 47, bottom: 34),
    density: Platform.environment['SCREENSHOT_DIR'] == null ? 1 : 3,
    locale: locale,
    flags: flags,
  );
  if (Platform.environment['SCREENSHOT_DIR'] != null) {
    final context = tester.element(find.byType(ShoppingList));
    await tester.runAsync(() async {
      await loadRecordingArt(context, const ['Marshmallows']);
      for (final name in ['bag', palette.name]) {
        await precacheImage(AssetImage('assets/market/$name.png'), context);
      }
    });
    await tester.pumpAndSettle();
  }
  return app;
}

Future<void> _tap(WidgetTester tester, String key) async {
  final target = _key(key);
  await tester.ensureVisible(target);
  await tester.pumpAndSettle();
  expect(target.hitTestable(), findsOneWidget, reason: key);
  await tester.tap(target);
  await tester.pumpAndSettle();
}

Future<void> _open(WidgetTester tester) => _tap(tester, 'list-switcher');

Future<void> _manage(WidgetTester tester) async {
  await _open(tester);
  await _tap(tester, 'manage-list-weekend');
}

Future<void> _invite(WidgetTester tester) async {
  await _manage(tester);
  await _tap(tester, 'switcher-members-invite');
}

List<double> _bounds(WidgetTester tester, String key) {
  final target = _key(key);
  final rect = tester.getRect(target);
  expect(rect.shortestSide, greaterThanOrEqualTo(48), reason: key);
  expect(target.hitTestable(), findsOneWidget, reason: key);
  return [rect.left, rect.top - 47, rect.width, rect.height];
}

final _header = find.byType(SharingHeader);
final _title = find.descendant(of: _header, matching: find.byType(Text));

void _fullTitle(WidgetTester tester, double scale) {
  final heading = tester.widget<SharingHeader>(_header).title;
  final text = tester.renderObject<RenderParagraph>(
    find.descendant(of: _title, matching: find.byType(RichText)),
  );
  expect(text.didExceedMaxLines, isFalse, reason: heading);
  expect(text.textScaler.scale(MarketTokens.body), MarketTokens.body * scale);
  expect(
    tester.getSemantics(_title),
    isSemantics(label: heading, isHeader: true),
  );
  expect(
    tester.getBottomLeft(_title).dy,
    lessThanOrEqualTo(tester.getBottomLeft(_header).dy),
  );
  _bounds(tester, 'switcher-close');
  if (tester.widget<SharingHeader>(_header).back != null) {
    _bounds(tester, 'switcher-back');
  }
}

/// The review uses actual sheet motion at 30 fps. A normal test run
/// pumps to rest without capturing images or changing frame timings.
Future<void> _film(
  WidgetTester tester,
  String id,
  String beat,
  String key,
) async {
  final owner = Platform.environment['MARKET_FILM'];
  final guest = Platform.environment['MARKET_GUEST_FILM'] ?? owner;
  final targetId = switch (beat) {
    'receive' || 'accept' || 'showShared' => guest,
    _ => owner,
  };
  if (Platform.environment['SCREENSHOT_DIR'] == null || targetId != id) {
    await _tap(tester, key);
    return;
  }
  final target = _key(key);
  expect(target.hitTestable(), findsOneWidget);
  final finger = await tester.startGesture(tester.getCenter(target));
  for (var i = 0; i < 19; i++) {
    if (i == 3) {
      await finger.up();
    }
    await tester.pump(const Duration(microseconds: 33333));
    await shoot('sharing-motion-$beat-$i');
  }
  await tester.pumpAndSettle();
}

void main() {
  setUpAll(loadListFonts);
  setUpAll(fakeSupabase);
  const paid = {listDeclutterFlag, paidLiveSharingFlag};
  for (final premium in [false, true]) {
    testWidgets('SP5 post-cutoff account, Premium $premium', (tester) async {
      final app = await _pump(tester, flags: paid, premium: premium);
      await _invite(tester);
      if (premium) {
        await _tap(tester, 'invite-new');
        expect(app.invites.created, isNotEmpty);
      } else {
        expect(_key('sharing-plans'), findsOneWidget);
        expect(_key('invite-new'), findsNothing);
        expect(find.text('Lea'), findsNothing);
        expect(app.invites.created, isEmpty);
      }
    });
  }
  testWidgets('SP5 a paid admin can invite without checking the owner', (
    tester,
  ) async {
    final app = await _pump(
      tester,
      flags: paid,
      premium: true,
      trip: const Household(
        id: 'club',
        listId: 'weekend',
        name: 'Cabin trip',
        role: HouseholdRole.admin,
      ),
    );
    await _invite(tester);
    await _tap(tester, 'invite-new');
    expect(app.invites.created, hasLength(1));
  });

  testWidgets('SP5 contact denial leaves an unrelated error and retry intact', (
    tester,
  ) async {
    final app = await _pump(tester, flags: paid, premium: true);
    await _invite(tester);
    app.invites.next = HouseholdProblem.offline;
    await _tap(tester, 'invite-new');
    final shopper = (app.session as _Shopper)..refuseContact = true;
    await _tap(tester, 'list-contact-action-lea');
    await _tap(tester, 'market-confirm');
    expect(_key('sharing-plans'), findsOneWidget);
    expect(shopper.offered, isEmpty);
    await _tap(tester, 'market-cancel');
    expect(_key('invites-problem'), findsOneWidget);
    shopper.refuseContact = false;
    await _tap(tester, 'list-contact-action-lea');
    await _tap(tester, 'market-confirm');
    expect(shopper.offered, [('weekend', 'lea')]);
  });

  testWidgets(
    'SP5 pending and failed reads dismiss an open Premium explanation',
    (tester) async {
      final app = await _pump(tester, flags: paid, premium: true);
      await _invite(tester);
      final flags = tester.element(_key('invite-new')).read<Flags>();
      app.invites.next = HouseholdProblem.sharingPremiumRequired;
      await _tap(tester, 'invite-new');
      final explanation = find.textContaining('You need Premium');
      expect(explanation, findsOneWidget);

      final read = Completer<bool?>();
      final refresh = flags.refreshSharing(() => read.future);
      await tester.pumpAndSettle();
      expect(explanation, findsNothing);
      expect(_key('sharing-plans'), findsNothing);
      expect(_key('invite-new').hitTestable(), findsOneWidget);

      read.complete(null);
      await refresh;
      await tester.pumpAndSettle();
      expect(explanation, findsNothing);
      flags.sharingSwitch(false);
    },
  );

  testWidgets('SP5 code denial is transient even with a known off switch', (
    tester,
  ) async {
    final app = await _pump(tester);
    await _invite(tester);
    app.invites.next = HouseholdProblem.sharingPremiumRequired;
    await _tap(tester, 'invite-new');
    expect(find.textContaining('You need Premium'), findsNothing);
    expect(_key('invite-new'), findsOneWidget);
    final notice = tester.widget<SnackBar>(find.byType(SnackBar));
    await tester.pump(notice.duration);
    await tester.pumpAndSettle();
    expect(_key('invites-problem'), findsNothing);
    expect(_key('sharing-plans'), findsNothing);
    await _tap(tester, 'invite-new');
    expect(app.invites.created, hasLength(1));
  });

  testWidgets('SP5 free managers can revoke existing codes and offers', (
    tester,
  ) async {
    final app = await _pump(tester, flags: paid);
    await app.invites.create('club');
    app.session.partners[0] = (user: 'lea', name: 'Lea', offer: 'personal');
    await _invite(tester);
    expect(_key('invite-new'), findsNothing);
    expect(_key('invite-qr'), findsOneWidget);
    await _tap(tester, 'invite-revoke');
    expect(app.invites.revoked, hasLength(1));
    await _tap(tester, 'list-contact-action-lea');
    expect(app.session.answered, [('personal', false)]);
  });

  testWidgets('SP5 pre-cutoff account can invite without Premium', (
    tester,
  ) async {
    final app = await _pump(tester, flags: paid);
    await _invite(tester);
    final flags = tester.element(_key('sharing-plans')).read<Flags>();
    await flags.refreshSharing(() async => false);
    await tester.pumpAndSettle();
    expect(_key('sharing-plans'), findsNothing);
    await _tap(tester, 'invite-new');
    expect(app.invites.created, hasLength(1));
  });

  testWidgets('SP5 off keeps free invitation creation', (tester) async {
    final app = await _pump(tester);
    await _invite(tester);
    await _tap(tester, 'invite-new');
    expect(app.invites.created, isNotEmpty);
    expect(_key('sharing-plans'), findsNothing);
  });
  testWidgets(
    'SP5 failed refresh excludes stale Premium and reopening retries',
    (tester) async {
      final app = await _pump(tester, flags: paid, premium: true);
      app.rows.offline = true;
      await _invite(tester);
      expect(_key('invite-new'), findsNothing);
      expect(_key('sharing-plans'), findsOneWidget);
      await _tap(tester, 'switcher-back');
      app.rows.offline = false;
      await _tap(tester, 'switcher-members-invite');
      expect(_key('invite-new'), findsOneWidget);
      app.rows
        ..unlockedNow = false
        ..change();
      await tester.pumpAndSettle();
      expect(_key('invite-new'), findsNothing);
    },
  );

  testWidgets('SP5 an open sheet recovers on a fresh account read', (
    tester,
  ) async {
    final app = await _pump(tester, flags: paid, premium: true);
    app.rows.offline = true;
    await _invite(tester);
    expect(_key('invite-new'), findsNothing);
    app.rows
      ..offline = false
      ..change();
    await tester.pumpAndSettle();
    expect(_key('invite-new'), findsOneWidget);
  });

  testWidgets('SP5 free owners retain the list and members after lapse', (
    tester,
  ) async {
    final app = await _pump(tester, flags: paid, premium: true);
    await _open(tester);
    await _tap(tester, 'manage-list-weekly');
    expect(find.text('Lea'), findsWidgets);
    await _tap(tester, 'switcher-members-invite');
    expect(_key('invite-new'), findsOneWidget);
    await _tap(tester, 'switcher-back');
    app.rows.unlockedNow = false;
    await _tap(tester, 'switcher-members-invite');
    expect(_key('sharing-plans'), findsOneWidget);
    expect(_key('invite-new'), findsNothing);
    await _tap(tester, 'switcher-close');
    expect(find.text('Bread'), findsOneWidget);
  });

  testWidgets(
    'a 60-character list name leaves the sharing controls reachable',
    (tester) async {
      final name = 'W' * 60;
      await _pump(
        tester,
        trip: _trip.copyWith(name: name),
        size: const Size(320, 568),
        scale: 2,
      );
      await _manage(tester);
      final close = tester.getRect(_key('switcher-close'));
      final title = tester.getRect(_title);
      expect(title.bottom, greaterThan(tester.getBottomLeft(_header).dy));
      await tester.dragFrom(tester.getCenter(_header), const Offset(0, -450));
      await tester.pumpAndSettle();
      expect(
        tester.getBottomLeft(_title).dy,
        lessThanOrEqualTo(tester.getBottomLeft(_header).dy),
      );
      expect(tester.getRect(_key('switcher-close')), close);
      expect(
        tester.getSemantics(_title),
        isSemantics(label: name, isHeader: true),
      );
      _bounds(tester, 'switcher-back');
      _bounds(tester, 'switcher-members-invite');

      Future<void> press(LogicalKeyboardKey key) async {
        await tester.sendKeyEvent(key);
        await tester.pumpAndSettle();
      }

      bool focused(String id) {
        final icon = find.descendant(of: _key(id), matching: find.byType(Icon));
        return Focus.of(tester.element(icon)).hasFocus;
      }

      // Back, the overflowing title, then Close. Keyboard scrolling
      // changes only the name, never the positions of those actions.
      await press(LogicalKeyboardKey.tab);
      expect(focused('switcher-back'), isTrue);
      await press(LogicalKeyboardKey.tab);
      expect(Focus.of(tester.element(_title)).hasFocus, isTrue);
      await press(LogicalKeyboardKey.pageUp);
      expect(tester.getRect(_title).top, closeTo(title.top, .5));
      await press(LogicalKeyboardKey.arrowDown);
      expect(tester.getRect(_title).top, lessThan(title.top));
      expect(tester.getRect(_key('switcher-close')), close);
      _bounds(tester, 'switcher-members-invite');
      await press(LogicalKeyboardKey.tab);
      expect(focused('switcher-close'), isTrue);
      await _tap(tester, 'switcher-close');
    },
  );

  testWidgets('Tab and Enter open management without switching or inviting', (
    tester,
  ) async {
    final app = await _pump(tester);
    await _open(tester);
    final glyph = find.descendant(
      of: _key('manage-list-weekend'),
      matching: find.byIcon(Icons.more_horiz),
    );
    bool focused() => Focus.of(tester.element(glyph)).hasFocus;
    for (var i = 0; i < 10 && !focused(); i++) {
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pumpAndSettle();
    }
    expect(focused(), isTrue);
    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    await tester.pumpAndSettle();
    expect(_key('switcher-members-page'), findsOneWidget);
    expect((app.session.state as InHousehold).household, _home);
    expect(app.session.offered, isEmpty);
    expect(app.invites.created, isEmpty);
  });

  testWidgets(
    'a dragged list keeps its palette and order without opening a page',
    (tester) async {
      final app = await _pump(tester, palette: MarketPalette.berry);
      await _open(tester);
      final from = _key('household-row-club');
      final height = tester.getSize(from).height;
      final drag = await tester.startGesture(tester.getCenter(from));
      await tester.pump(kLongPressTimeout + const Duration(milliseconds: 50));
      for (var i = 0; i < 10; i++) {
        await drag.moveBy(Offset(0, -height * .15));
        await tester.pump(const Duration(milliseconds: 16));
      }
      expect(marketPalette(tester.element(from)), MarketPalette.berry);
      await drag.up();
      await tester.pumpAndSettle();
      expect(app.session.reorders, [
        ['club', 'home'],
      ]);
      expect(_key('switcher-households'), findsOneWidget);
      expect((app.session.state as InHousehold).household, _home);
    },
  );

  testWidgets(
    'a pending offer is visible without disclosing names on the list',
    (tester) async {
      final app = await _pump(tester);
      final shopper = app.session as _Shopper;
      expect(_key('list-incoming-invite'), findsNothing);
      final reads = shopper.offerReads;
      app.home.remoteAdd('Milk', listId: 'weekly');
      await tester.pumpAndSettle();
      expect(shopper.offerReads, reads);
      shopper.offers.add((
        id: 'waiting',
        name: 'Surprise party',
        inviter: 'Ida',
      ));
      shopper.accessChanged();
      await tester.pumpAndSettle();
      expect(_key('list-incoming-invite'), findsOneWidget);
      expect(find.text('Invite waiting'), findsOneWidget);
      expect(find.textContaining('Surprise'), findsNothing);
      expect(find.textContaining('Ida'), findsNothing);
      expect(tester.getSemantics(_key('list-switcher')).label, 'Groceries');
      shopper.offers.clear();
      shopper.accessChanged();
      await tester.pumpAndSettle();
      expect(_key('list-incoming-invite'), findsNothing);
      shopper
        ..offline = true
        ..accessChanged();
      await tester.pumpAndSettle();
      expect(_key('list-incoming-invite'), findsNothing);
      expect(_key('list-switcher').hitTestable(), findsOneWidget);
    },
  );

  testWidgets(
    'a matching title keeps its audience and announces the invitation',
    (tester) async {
      const other = Household(id: 'club', listId: 'weekend', name: 'Groceries');
      final app = await _pump(
        tester,
        trip: other,
        size: const Size(320, 642),
        scale: 2,
      );
      final shopper = app.session as _Shopper;
      shopper.offers.add((id: 'waiting', name: 'Cabin trip', inviter: 'Lea'));
      shopper.accessChanged();
      await tester.pumpAndSettle();
      expect(find.text('2 people'), findsOneWidget);
      expect(_key('list-incoming-invite'), findsOneWidget);
      final label = tester.getSemantics(_key('list-switcher'));
      expect(label.label, 'Groceries · 2 people');
      expect(label.hint, contains('Invite waiting'));
      await _open(tester);
      expect(_key('list-join-waiting'), findsOneWidget);
    },
  );

  for (final (width, height, scale) in [
    (320, 568, 2.0),
    (358, 780, 3.1),
    (684, 320, 1.3),
    (1180, 820, 1.0),
  ]) {
    testWidgets('DE $width×$height at $scale keeps both ways reachable', (
      tester,
    ) async {
      final app = await _pump(
        tester,
        trip: _trip.copyWith(
          name: 'Hüttenwochenende mit den Freunden aus München',
        ),
        palette: MarketPalette.lemon,
        locale: const Locale('de'),
        scale: scale,
        brightness: Brightness.dark,
        size: Size(width.toDouble(), height.toDouble()),
      );
      app.session.partners.add((
        user: 't',
        name: 'Theresa aus der Nachbarschaft mit einem sehr langen Namen',
        offer: null,
      ));
      await _open(tester);
      await shoot('sharing-de-$width-lists');
      await _tap(tester, 'manage-list-weekend');
      _bounds(tester, 'switcher-back');
      _bounds(tester, 'switcher-close');
      _fullTitle(tester, scale.clamp(1, 2));
      await shoot('sharing-de-$width-manage');
      await _tap(tester, 'switcher-members-invite');
      await shoot('sharing-de-$width-invite');
      await _tap(tester, 'list-contact-action-t');
      await shoot('sharing-de-$width-confirm');
      if (height > width) {
        _bounds(tester, 'market-confirm');
        _bounds(tester, 'market-cancel');
      }
      await _tap(tester, 'market-cancel');
      expect(app.session.offered, isEmpty);
      await _tap(tester, 'invite-new');
      expect(app.invites.created, hasLength(1));
      await tester.ensureVisible(_key('invite-qr'));
      await tester.pumpAndSettle();
      await shoot('sharing-de-$width-qr');
      await _tap(tester, 'invite-revoke');
      expect(app.invites.revoked, hasLength(1));
      _bounds(tester, 'switcher-close');
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(_key('switcher-members-page'), findsOneWidget);
      await _tap(tester, 'switcher-close');
      expect(_key('switcher-sheet'), findsNothing);
    });
  }

  testWidgets('a fast data reply still animates height with one active page', (
    tester,
  ) async {
    await _pump(tester);
    await _open(tester);
    double top() => tester.getTopLeft(_key('switcher-sheet')).dy;
    final start = top();
    await tester.tap(_key('manage-list-weekend'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 16));
    expect(_key('household-row-club'), findsNothing);
    expect(_key('switcher-members-invite'), findsOneWidget);
    await tester.pump(const Duration(milliseconds: 48));
    final middle = top();
    await tester.pumpAndSettle();
    expect(middle, inExclusiveRange(top(), start));
  });

  testWidgets('reduced motion goes straight to the new size', (tester) async {
    tester.binding.platformDispatcher.accessibilityFeaturesTestValue =
        const FakeAccessibilityFeatures(disableAnimations: true);
    addTearDown(
      tester.binding.platformDispatcher.clearAccessibilityFeaturesTestValue,
    );
    await _pump(tester);
    await _open(tester);
    await tester.tap(_key('manage-list-weekend'));
    await tester.pump();
    await tester.pump();
    await tester.pump();
    final rect = tester.getRect(_key('switcher-sheet'));
    _bounds(tester, 'switcher-members-invite');
    await tester.pumpAndSettle();
    expect(tester.getRect(_key('switcher-sheet')), rect);
    await _tap(tester, 'switcher-members-invite');
    await _tap(tester, 'invite-new');
    expect(_key('invite-qr'), findsOneWidget);
    await _tap(tester, 'switcher-close');
  });

  testWidgets('a direct invite and code are distinct accessible actions', (
    tester,
  ) async {
    await _pump(tester);
    await _open(tester);
    expect(find.byTooltip('Manage Cabin trip'), findsOneWidget);
    await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
    await _tap(tester, 'manage-list-weekend');
    await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
    await _tap(tester, 'switcher-members-invite');
    expect(find.bySemanticsLabel('Invite Lea'), findsOneWidget);
    await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
    await _tap(tester, 'list-contact-action-lea');
    await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
    await _tap(tester, 'market-cancel');
    await _tap(tester, 'invite-new');
    await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
    expect(find.bySemanticsLabel('Code TRIP231X'), findsOneWidget);
  });

  testWidgets('sharing uses Market without any design flags', (tester) async {
    await _pump(tester, flags: {listDeclutterFlag});
    await _invite(tester);
    expect(_key('list-sharing-warning'), findsOneWidget);
    expect(_key('invite-new'), findsOneWidget);
    expect(_key('invite-sheet'), findsOneWidget);
  });

  const guest = Household(
    id: 'club',
    listId: 'weekend',
    name: 'Cabin trip',
    memberCount: 2,
  );
  testWidgets('SP5 invited shoppers join for free', (tester) async {
    await _pump(tester, flags: paid, incoming: true, trip: guest);
    await _open(tester);
    await _tap(tester, 'list-join-trip');
    expect(find.text('Marshmallows'), findsOneWidget);
    expect(_key('sharing-plans'), findsNothing);
  });
  testWidgets('a tap opens a different list without moving the default', (
    tester,
  ) async {
    final app = await _pump(tester);
    await _open(tester);
    await _tap(tester, 'household-row-club');
    final state = app.session.state as InHousehold;
    expect(state.household.listId, 'weekend');
    expect(state.defaultHousehold.listId, 'weekly');
    expect(app.session.defaults, isEmpty);
    expect(_key('switcher-sheet'), findsNothing);
    expect(find.text('500 g Tomatoes'), findsOneWidget);
    expect(find.text('Bread'), findsNothing);
    await _open(tester);
    expect(_key('household-current'), findsOneWidget);
    expect(
      find.descendant(
        of: _key('household-row-home'),
        matching: find.textContaining('Voice default'),
      ),
      findsOneWidget,
    );
  });

  testWidgets('a shopper chooses one capture default across all lists', (
    tester,
  ) async {
    final app = await _pump(tester);

    void expectLists(String defaultRow) {
      expect(find.text('Lists'), findsOneWidget);
      expect(find.text('New list'), findsOneWidget);
      expect(
        find.textContaining(RegExp('household', caseSensitive: false)),
        findsNothing,
      );
      expect(_key('household-default-row'), findsNothing);
      expect(_key('household-default-list-row'), findsNothing);
      expect(find.textContaining('Voice default'), findsOneWidget);
      expect(
        find.descendant(
          of: _key(defaultRow),
          matching: find.textContaining('Voice default'),
        ),
        findsOneWidget,
      );
    }

    await _open(tester);
    expectLists('household-row-home');
    await shoot('lists');
    await _tap(tester, 'manage-list-weekend');
    expect(find.text('Set as default list'), findsOneWidget);
    await shoot('list-details');
    await _tap(tester, 'pin-list');
    await _tap(tester, 'switcher-back');
    expectLists('household-row-club');
    await shoot('list-default');
    final state = app.session.state as InHousehold;
    expect(state.defaultHousehold.listId, 'weekend');
    expect(state.household.listId, 'weekly');
  });

  testWidgets('a member can change their own default, but cannot invite', (
    tester,
  ) async {
    final app = await _pump(tester, trip: guest);
    await _manage(tester);
    for (final name in [
      'switcher-members-invite',
      'switcher-rename',
      'join-approval-switch',
    ]) {
      expect(_key(name), findsNothing);
    }
    await _tap(tester, 'pin-list');
    expect(app.session.defaults, ['club']);
    expect((app.session.state as InHousehold).household.id, 'home');
    await _tap(tester, 'switcher-back');
    expect(
      find.descendant(
        of: _key('household-row-club'),
        matching: find.textContaining('Voice default'),
      ),
      findsOneWidget,
    );
    await _tap(tester, 'switcher-close');
    unawaited(
      showSwitcherSheet(
        tester.element(find.byType(ListScreen)),
        initial: const InvitePage('club'),
      ),
    );
    await tester.pumpAndSettle();
    expect(_key('switcher-members-page'), findsOneWidget);
    expect(_key('invite-new'), findsNothing);
  });

  testWidgets('one destination is distinct even when the names match', (
    tester,
  ) async {
    const other = Household(
      id: 'club',
      listId: 'weeeee',
      name: 'Groceries',
      memberCount: 2,
    );
    await _pump(tester, trip: other);
    await _open(tester);
    for (final label in ['WEEK', 'WEEE']) {
      expect(
        find.descendant(
          of: _key('switcher-sheet'),
          matching: find.textContaining(label),
        ),
        findsOneWidget,
      );
    }
    expect(find.byTooltip('Manage Groceries · WEEE'), findsOneWidget);
    await _tap(tester, 'manage-list-weeeee');
    expect(find.text('Groceries · WEEE'), findsOneWidget);
  });

  testWidgets('no direct invitation on cancel, ambiguous or blank names', (
    tester,
  ) async {
    final app = await _pump(tester);
    app.session.partners.addAll([
      (user: 'other', name: 'Max', offer: null),
      (user: 'third', name: '  mAx ', offer: null),
      (user: 'none', name: null, offer: null),
      (user: 'blank', name: '  ', offer: null),
    ]);
    await _invite(tester);
    for (final id in ['other', 'third', 'none', 'blank']) {
      expect(_key('list-contact-$id'), findsNothing);
    }
    await _tap(tester, 'list-contact-action-lea');
    await _tap(tester, 'market-cancel');
    expect(app.session.offered, isEmpty);
    expect(app.invites.created, isEmpty);
    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    await tester.pumpAndSettle();
    expect(_key('switcher-sheet'), findsNothing);
  });

  testWidgets('losing management or the list closes the invitation path', (
    tester,
  ) async {
    final app = await _pump(tester);
    final shopper = app.session as _Shopper;
    await _invite(tester);
    await _tap(tester, 'list-contact-action-lea');
    shopper.replace(const InHousehold('peter', _home, [_home, guest]));
    await tester.pumpAndSettle();
    expect(_key('market-confirm'), findsNothing);
    expect(shopper.offered, isEmpty);
    expect(_key('switcher-members-page'), findsOneWidget);
    expect(_key('invite-new'), findsNothing);
    expect(_key('switcher-members-invite'), findsNothing);
    shopper.replace(const InHousehold('peter', _home, [_home]));
    await tester.pumpAndSettle();
    expect(_key('switcher-households'), findsOneWidget);
    expect(_key('household-row-club'), findsNothing);
  });

  testWidgets(
    'a direct invite sheet closes on lost access, even outside the picker',
    (tester) async {
      final app = await _pump(tester);
      unawaited(
        showInviteSheet(
          tester.element(find.byType(ListScreen)),
          _trip,
          from: InviteContext.household,
        ),
      );
      await tester.pumpAndSettle();
      expect(_key('invite-new'), findsOneWidget);
      (app.session as _Shopper).replace(
        const InHousehold('peter', _home, [_home, guest]),
      );
      await tester.pumpAndSettle();
      expect(_key('invite-sheet'), findsNothing);
      expect(_key('list-switcher').hitTestable(), findsOneWidget);
      expect(app.invites.created, isEmpty);
    },
  );

  testWidgets('permission switch changes now and reverts on refusal', (
    tester,
  ) async {
    final app = await _pump(tester);
    await _manage(tester);
    const key = 'join-approval-switch';
    bool enabled() => tester.widget<MarketToggleRow>(_key(key)).value;
    final hold = Completer<void>();
    app.invites
      ..hold = hold
      ..next = HouseholdProblem.offline;
    expect(enabled(), isFalse);
    await tester.tap(_key(key));
    await tester.pump();
    expect(enabled(), isTrue);
    expect(app.invites.approvals, [('club', true)]);
    hold.complete();
    await tester.pumpAndSettle();
    expect(enabled(), isFalse);
    expect(find.byType(SnackBar), findsOneWidget);
  });

  testWidgets('one-time invitations wait for the first read and can retry', (
    tester,
  ) async {
    final app = await _pump(tester);
    await _manage(tester);
    app.invites.next = HouseholdProblem.offline;
    await _tap(tester, 'switcher-members-invite');
    expect(_key('invites-problem'), findsOneWidget);
    await _tap(tester, 'invite-new');
    expect(app.invites.created, isEmpty);
    await _tap(tester, 'invites-retry');
    await _tap(tester, 'invite-new');
    expect(app.invites.created, hasLength(1));
    expect(_key('invite-qr'), findsOneWidget);
    await _tap(tester, 'invite-revoke');
    expect(app.invites.revoked, [app.invites.created.single.id]);
    expect(_key('invite-qr'), findsNothing);
  });

  testWidgets('an old group stays usable with no new group link on a list', (
    tester,
  ) async {
    final app = await _pump(tester);
    await app.invites.create('club', kind: InviteKind.group);
    await _invite(tester);
    expect(_key('invite-group'), findsOneWidget);
    expect(_key('invite-group-copy-code'), findsOneWidget);
    expect(_key('invite-group-revoke'), findsOneWidget);
    expect(_key('invite-group-create'), findsNothing);
    expect(_key('invite-group-renew'), findsNothing);
    await _tap(tester, 'invite-group-revoke');
    expect(find.byType(MarketConfirm), findsOneWidget);
    expect(find.textContaining('People already on the list'), findsOneWidget);
    await shoot('sharing-revoke-link');
    await _tap(tester, 'market-cancel');
    expect(app.invites.revoked, isEmpty);
    await _tap(tester, 'invite-group-revoke');
    await _tap(tester, 'invite-group-revoke-dialog-confirm');
    expect(app.invites.revoked, [app.invites.created.single.id]);
  });

  for (final (locale, title) in const [
    (Locale('en'), 'Joined the list'),
    (Locale('de'), 'Liste beigetreten'),
  ]) {
    testWidgets('first steps names the single list after joining ($locale)', (
      tester,
    ) async {
      await _pump(
        tester,
        locale: locale,
        incoming: true,
        trip: guest,
        returning: false,
      );
      await _open(tester);
      await _tap(tester, 'list-join-trip');
      expect(find.text(title), findsOneWidget);
      expect(find.text('Joined the household'), findsNothing);
      expect(find.text('Haushalt beigetreten'), findsNothing);
    });
  }

  testWidgets('the accepting picker keeps its layout until dismissed', (
    tester,
  ) async {
    await _pump(tester, incoming: true, trip: guest);
    await _open(tester);
    final first = _key('household-row-home');
    final before = tester.getTopLeft(first).dy;
    await tester.tap(_key('list-join-trip'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 32));
    expect(_key('list-offer-trip'), findsOneWidget);
    expect(_key('household-row-club'), findsNothing);
    expect(tester.getTopLeft(first).dy, greaterThanOrEqualTo(before));
    await tester.pumpAndSettle();
    expect(_key('list-offer-trip'), findsNothing);
    expect(find.text('Marshmallows'), findsOneWidget);
  });

  testWidgets('an offer read failure can recover without a response', (
    tester,
  ) async {
    final app = await _pump(tester, incoming: true, trip: guest);
    final shopper = app.session as _Shopper;
    expect(_key('list-incoming-invite'), findsOneWidget);
    shopper.offline = true;
    await _open(tester);
    expect(find.text('Couldn’t check for invitations.'), findsOneWidget);
    expect(_key('list-offer-trip'), findsNothing);
    expect(_key('manage-list-weekly').hitTestable(), findsOneWidget);
    shopper.offline = false;
    await _tap(tester, 'list-offers-retry');
    expect(_key('list-offers-retry'), findsNothing);
    expect(_key('list-join-trip').hitTestable(), findsOneWidget);
    expect(shopper.answered, isEmpty);
    expect((shopper.state as InHousehold).household, _home);
  });

  testWidgets('retrying partners never creates a code or sends an invite', (
    tester,
  ) async {
    final app = await _pump(tester, locale: const Locale('de'), scale: 2);
    final shopper = app.session as _Shopper;
    await _manage(tester);
    shopper.offline = true;
    await _tap(tester, 'switcher-members-invite');
    expect(_key('list-contact-action-lea'), findsNothing);
    expect(_key('invite-new'), findsOneWidget);
    shopper.offline = false;
    await _tap(tester, 'list-contacts-retry');
    expect(_key('list-contacts-retry'), findsNothing);
    expect(_key('list-contact-action-lea'), findsOneWidget);
    expect(shopper.offered, isEmpty);
    expect(app.invites.created, isEmpty);
  });

  testWidgets('a failed join unfreezes the picker and permits retry', (
    tester,
  ) async {
    final app = await _pump(tester, incoming: true, trip: guest);
    await _open(tester);
    final hold = Completer<void>();
    app.session
      ..hold = hold
      ..fail = HouseholdProblem.offline;
    await tester.tap(_key('list-join-trip'));
    await tester.pump();
    expect(_key('manage-list-weekly').hitTestable(), findsNothing);
    hold.complete();
    await tester.pumpAndSettle();
    expect(_key('list-offer-trip'), findsOneWidget);
    expect(_key('manage-list-weekly').hitTestable(), findsOneWidget);
    expect(app.session.answered, isEmpty);
    await _tap(tester, 'list-join-trip');
    expect(app.session.answered, [('trip', true)]);
    expect(_key('switcher-sheet'), findsNothing);
  });

  for (final palette in MarketPalette.values) {
    for (final mode in Brightness.values) {
      final id = 'sharing-${palette.name}-${mode.name}';
      testWidgets('$id accepts only after a choice and keeps the default', (
        tester,
      ) async {
        final app = await _pump(
          tester,
          palette: palette,
          brightness: mode,
          incoming: true,
          trip: guest,
        );
        expect(_key('list-incoming-invite'), findsOneWidget);
        expect(
          tester.getSemantics(_key('list-switcher')).hint,
          contains('Invite waiting'),
        );
        final receive = _bounds(tester, 'list-switcher');
        await shoot('$id-receive');
        await _film(tester, id, 'receive', 'list-switcher');
        expect(_key('household-row-club'), findsNothing);
        expect(app.session.answered, isEmpty);
        expect(find.text('Invited by Peter'), findsOneWidget);
        await shoot('$id-offer');
        final offer = _bounds(tester, 'list-join-trip');
        final decline = _bounds(tester, 'list-decline-trip');
        await _film(tester, id, 'accept', 'list-join-trip');
        expect(app.session.answered, [('trip', true)]);
        expect((app.session.state as InHousehold).defaultHousehold, _home);
        expect(_key('switcher-sheet'), findsNothing);
        await tester.pump(const Duration(seconds: 5));
        await tester.pumpAndSettle();
        expect(_key('list-incoming-invite'), findsNothing);
        await shoot('$id-arrived');
        final arrived = _bounds(tester, 'list-switcher');
        await _film(tester, id, 'showShared', 'list-switcher');
        await shoot('$id-shared');
        final shared = _bounds(tester, 'switcher-close');
        expect(find.text('2 people'), findsOneWidget);
        if (Platform.environment['SCREENSHOT_DIR'] case final dir?) {
          File('$dir/$id-guest.json').writeAsStringSync(
            jsonEncode({
              'receive': receive,
              'offer': offer,
              'decline': decline,
              'arrived': arrived,
              'shared': shared,
            }),
          );
        }
      });
      testWidgets('$id declines and removes the invitation cue', (
        tester,
      ) async {
        final app = await _pump(
          tester,
          palette: palette,
          brightness: mode,
          incoming: true,
          trip: guest,
        );
        await _open(tester);
        await _tap(tester, 'list-decline-trip');
        expect(app.session.answered, [('trip', false)]);
        expect(_key('list-incoming-invite'), findsNothing);
        expect(_key('list-offer-trip'), findsNothing);
        expect(_key('household-row-club'), findsNothing);
        expect((app.session.state as InHousehold).household, _home);
        await shoot('$id-declined');
      });

      testWidgets('$id shows scope before a direct offer or code', (
        tester,
      ) async {
        final sharer = FakeSharer();
        final app = await _pump(
          tester,
          palette: palette,
          brightness: mode,
          sharer: sharer,
        );
        final dir = Platform.environment['SCREENSHOT_DIR'];
        final targets = <String, List<double>>{};
        Future<void> frame(String name, String next) async {
          await shoot('$id-$name');
          targets[name] = _bounds(tester, next);
        }

        await frame('list', 'list-switcher');
        await _film(tester, id, 'open', 'list-switcher');
        expect(find.text('Only you'), findsOneWidget);
        expect(find.textContaining('Voice default'), findsOneWidget);
        await frame('picker', 'manage-list-weekend');
        await _film(tester, id, 'details', 'manage-list-weekend');
        expect(app.session.defaults, isEmpty);
        expect((app.session.state as InHousehold).household, _home);
        await frame('details', 'switcher-members-invite');
        await _film(tester, id, 'invite', 'switcher-members-invite');
        expect(_key('list-sharing-warning'), findsOneWidget);
        expect(_key('invite-group'), findsNothing);
        expect(app.invites.created, isEmpty);
        await frame('invite', 'list-contact-action-lea');
        targets['create'] = _bounds(tester, 'invite-new');
        await _film(tester, id, 'confirm', 'list-contact-action-lea');
        expect(app.session.offered, isEmpty);
        await frame('confirm', 'market-confirm');
        targets['cancel'] = _bounds(tester, 'market-cancel');
        await _film(tester, id, 'send', 'market-confirm');
        expect(app.session.offered, [('weekend', 'lea')]);
        expect(find.text('Invited'), findsOneWidget);
        await frame('sent', 'list-contact-action-lea');
        await _tap(tester, 'list-contact-action-lea');
        expect(app.session.answered, [('personal', false)]);
        expect(sharer.shared, isEmpty);
        await _tap(tester, 'invite-new');
        expect(app.invites.created.single.kind, InviteKind.person);
        expect(sharer.shared.single, contains('Cabin trip'));
        final code = app.invites.created.single.code;
        expect(
          tester.widget<InviteQr>(find.byType(InviteQr)).data,
          inviteLink(code) ?? code,
        );
        await frame('ticket', 'invite-copy-code');
        targets['revoke'] = _bounds(tester, 'invite-revoke');
        await _tap(tester, 'invite-copy-code');
        expect(sharer.copied, [code]);
        await shoot('$id-copied');
        if (dir != null) {
          File('$dir/$id.json').writeAsStringSync(jsonEncode(targets));
        }
      });
    }
  }
}
