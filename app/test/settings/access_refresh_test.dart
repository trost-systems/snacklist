import 'dart:async';

import 'package:family_groceries/settings/access_cubit.dart';
import 'package:family_groceries/settings/access_repository.dart';
import 'package:flutter_test/flutter_test.dart';

class _ReadBack() extends Fake implements AccessRepository {
  final reads = <Completer<List<ConnectedApp>>>[];
  final keys = <Completer<List<AccessToken>>>[];
  final tools = <Completer<bool>>[];

  @override
  Future<List<AccessToken>> fetchTokens() {
    final read = Completer<List<AccessToken>>();
    keys.add(read);
    return read.future;
  }

  final revoked = <String>[];

  @override
  Future<List<ConnectedApp>> fetchApps() {
    final read = Completer<List<ConnectedApp>>();
    reads.add(read);
    return read.future;
  }

  @override
  Future<bool> listsStores() {
    final read = Completer<bool>();
    tools.add(read);
    return read.future;
  }

  @override
  Future<void> disconnect(String clientId) async => revoked.add(clientId);
}

final _app = ConnectedApp(
  clientId: 'recipe',
  name: 'Recipe book',
  grantedAt: DateTime.utc(2026, 12, 20),
  scopes: const ['email'],
  grantedLists: const ['Groceries'],
  listAccess: 'create',
);

List<ConnectedApp> _apps(AccessCubit cubit) =>
    (cubit.state.apps as SectionLoaded<List<ConnectedApp>>).value;

void main() {
  test('a slow retry never brings back a revoked key', () async {
    final server = _ReadBack();
    final cubit = AccessCubit(server);
    addTearDown(cubit.close);
    final first = cubit.refreshTokens();
    server.keys.single.completeError(const AccessError('offline'));
    await first;
    expect(cubit.state.tokens, isA<SectionFailed<List<AccessToken>>>());
    final retry = cubit.refreshTokens();
    final afterRevoke = cubit.refreshTokens();
    server.keys.last.complete([]);
    await afterRevoke;
    server.keys[1].complete([
      AccessToken(
        id: '1',
        name: 'Laptop',
        hint: '0123',
        createdAt: DateTime.utc(2026),
      ),
    ]);
    await retry;
    expect(
      (cubit.state.tokens as SectionLoaded<List<AccessToken>>).value,
      isEmpty,
    );
  });

  test(
    'an out-of-order return cannot restore the app just disconnected',
    () async {
      final server = _ReadBack();
      final cubit = AccessCubit(server);
      addTearDown(cubit.close);
      final first = cubit.refreshApps();
      server.reads.single.complete([_app]);
      server.tools.single.complete(true);
      await first;

      final older = cubit.refreshApps();
      expect(cubit.state.refreshingApps, isTrue);
      expect(_apps(cubit), [_app]);
      final removal = cubit.disconnect(_app.clientId);
      await pumpEventQueue();
      expect(server.revoked, ['recipe']);
      expect(server.reads, hasLength(3));
      server.reads.last.complete([]);
      await removal;
      expect(_apps(cubit), isEmpty);
      expect(cubit.state.refreshingApps, isFalse);
      server.reads[1].complete([_app]);
      server.tools.last.complete(false);
      await older;
      expect(_apps(cubit), isEmpty);
      expect(cubit.state.listsStores, isFalse);
      expect(cubit.state.refreshingApps, isFalse);
    },
  );

  test(
    'the latest refresh owns both the scope and the server capability',
    () async {
      final server = _ReadBack();
      final cubit = AccessCubit(server);
      addTearDown(cubit.close);
      final older = cubit.refreshApps();
      final newest = cubit.refreshApps();
      server.reads.last.complete([_app]);
      server.tools.last.complete(false);
      await newest;
      server.tools.first.complete(true);
      server.reads.first.completeError(const AccessError('offline'));
      await older;
      expect(_apps(cubit), [_app]);
      expect(cubit.state.listsStores, isFalse);
      expect(cubit.state.refreshingApps, isFalse);
    },
  );

  test('error, retry, then leaving while another read is in flight', () async {
    final server = _ReadBack();
    final cubit = AccessCubit(server);
    final failed = cubit.refreshApps();
    server.reads.single.completeError(const AccessError('offline'));
    server.tools.single.complete(false);
    await failed;
    expect(cubit.state.apps, isA<SectionFailed<List<ConnectedApp>>>());
    final retry = cubit.refreshApps();
    server.reads.last.complete([_app]);
    server.tools.last.complete(true);
    await retry;
    expect(_apps(cubit), [_app]);
    final later = cubit.refreshApps();
    await cubit.close();
    server.reads.last.complete([]);
    server.tools.last.complete(false);
    await later;
    expect(_apps(cubit), [_app]);
    expect(cubit.state.listsStores, isTrue);
  });
}
