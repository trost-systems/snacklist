import 'package:family_groceries/analytics/internal.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  bool internal({
    bool release = true,
    Set<String> groups = const {},
    String? household,
    String? email,
    Set<String> households = const {},
    Set<String> domains = const {},
    String? tester,
    bool emulator = false,
    bool testFlight = false,
    bool testLab = false,
  }) => isInternal(
    releaseBuild: release,
    testerGroups: groups,
    householdId: household,
    email: email,
    internalHouseholds: households,
    internalEmailDomains: domains,
    testerHousehold: tester,
    emulator: emulator,
    testFlight: testFlight,
    testLab: testLab,
  );

  test('a customer is not internal', () {
    expect(internal(email: 'anna@gmail.com', household: 'h1'), isFalse);
    expect(internal(email: 'anna@test.de'), isFalse);
    expect(internal(email: 'anna@invalid.com'), isFalse);
    expect(internal(), isFalse);
  });

  test('debug and profile builds are internal', () {
    expect(internal(release: false, email: 'anna@gmail.com'), isTrue);
  });

  test('an emulator, TestFlight or Firebase Test Lab is internal', () {
    expect(internal(emulator: true, email: 'anna@gmail.com'), isTrue);
    expect(internal(testFlight: true, email: 'anna@gmail.com'), isTrue);
    expect(internal(testLab: true, email: 'anna@gmail.com'), isTrue);
    expect(internal(email: 'anna@gmail.com'), isFalse);
  });

  test('Firebase Test Lab is the setting string true and nothing else', () {
    expect(isFirebaseTestLab('true'), isTrue);
    expect(isFirebaseTestLab('TRUE'), isFalse);
    expect(isFirebaseTestLab('false'), isFalse);
    expect(isFirebaseTestLab('1'), isFalse);
    expect(isFirebaseTestLab(true), isFalse);
    expect(isFirebaseTestLab(null), isFalse);
  });

  test('the tester group internal is internal; other groups are not', () {
    expect(internal(groups: {'internal'}), isTrue);
    expect(internal(groups: {'beta-de', 'internal'}), isTrue);
    expect(internal(groups: {'beta-de'}), isFalse);
    expect(internal(groups: {'internal-de'}), isFalse);
  });

  test('a release build alone is not internal: no mark on the device', () {
    expect(internal(email: 'lea@gmail.com', household: 'h1'), isFalse);
  });

  test('the tester_groups flag property is sorted and comma-joined', () {
    expect(testerGroupsProperty({}), '');
    expect(testerGroupsProperty({'internal'}), 'internal');
    expect(
      testerGroupsProperty({'internal', 'beta-de', 'alexa'}),
      'alexa,beta-de,internal',
    );
  });

  test('listed households are internal', () {
    expect(internal(household: 'h1', households: {'h1'}), isTrue);
    expect(internal(household: 'h2', households: {'h1'}), isFalse);
  });

  test(
    'a household with a RevenueCat promotional grant (testers) is internal',
    () {
      expect(internal(household: 'h1', tester: 'h1'), isTrue);
      expect(
        internal(household: 'h2', tester: 'h1'),
        isFalse,
        reason: 'moved on',
      );
      expect(internal(tester: 'h1'), isFalse, reason: 'no household');
    },
  );

  test('test domains are internal', () {
    for (final email in [
      'peter@fg.test',
      'Lea@FG-TEST.invalid',
      'e2e-1@example.test',
      'x@sub.example.com',
      'x@example.org',
      'x@localhost',
    ]) {
      expect(internal(email: email), isTrue, reason: email);
    }
  });

  test('extra domains count with their subdomains', () {
    expect(
      internal(email: 'p@petertrost.com', domains: {'petertrost.com'}),
      isTrue,
    );
    expect(
      internal(email: 'p@mail.petertrost.com', domains: {'petertrost.com'}),
      isTrue,
    );
    expect(
      internal(email: 'p@notpetertrost.com', domains: {'petertrost.com'}),
      isFalse,
    );
  });

  group('Play review addresses', () {
    final matches = <String?>[
      'johnsmith.12345@gmail.com',
      'a.12345@gmail.com',
      'ab.00000@gmail.com',
      '  JohnSmith.12345@Gmail.COM ',
    ];
    final misses = <String?>[
      'johnsmith.1234@gmail.com',
      'johnsmith.123456@gmail.com',
      'john.smith.12345@gmail.com',
      'john-smith.12345@gmail.com',
      'johnsmith12345@gmail.com',
      'johnsmith.12345@googlemail.com',
      'johnsmith.12345@gmail.com.example.de',
      'anna.mueller@gmail.com',
      'anna@gmail.com',
      'johnsmith.12345@example.com',
      null,
    ];
    // Named by index: no e-mail in the test output.
    for (final (index, email) in matches.indexed) {
      test('matches case $index', () {
        expect(isPlayReviewEmail(email), isTrue);
        expect(
          isTestAccount(email: email, providers: const {'google'}),
          isFalse,
          reason: 'a Play review address still sends',
        );
        expect(
          isInternal(
            releaseBuild: true,
            testerGroups: const {},
            householdId: null,
            email: email,
            providers: const {'google'},
          ),
          isFalse,
          reason: 'play_test, not is_internal',
        );
      });
    }
    for (final (index, email) in misses.indexed) {
      test('misses case $index', () {
        expect(isPlayReviewEmail(email), isFalse);
      });
    }
  });

  group('test accounts (job 466)', () {
    const google = {'google'};
    final cases = <(String?, Set<String>, bool)>[
      // Reserved test domains, whatever the provider. Play review addresses
      // are not test accounts.
      ('johnsmith.12345@gmail.com', google, false),
      ('lea@fg-test.invalid', {'email'}, true),
      ('peter@fg.test', {}, true),
      ('e2e-1@example.test', {'email'}, true),
      ('x@sub.example.com', google, true),
      ('x@localhost', {'email'}, true),
      ('anna@test.de', {'email'}, false),
      (null, google, false),
    ];
    // Named by index: no e-mail in the test output.
    for (final (index, (email, providers, expected)) in cases.indexed) {
      test('case $index', () {
        expect(isTestAccount(email: email, providers: providers), expected);
      });
    }

    test('a reserved-domain account is internal, in any build', () {
      expect(
        isInternal(
          releaseBuild: true,
          testerGroups: const {},
          householdId: null,
          email: 'lea@fg-test.invalid',
          providers: const {'email'},
        ),
        isTrue,
      );
    });

    test('the extra internal domains are people, not test accounts', () {
      expect(
        isTestAccount(email: 'p@petertrost.com', providers: {'email'}),
        isFalse,
      );
    });
  });

  test('csvSet trims, lower-cases and drops blanks', () {
    expect(csvSet(' A, b ,,'), {'a', 'b'});
    expect(csvSet(''), isEmpty);
  });
}
