import 'package:buildpath/core/redirect.dart';
import 'package:buildpath/domain/profile.dart';
import 'package:buildpath/features/auth/validators.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fakes.dart';

String? _r(
  String location, {
  bool signedIn = true,
  bool loading = false,
  bool failed = false,
  Profile? profile,
}) =>
    redirectFor(
      location: location,
      user: signedIn ? testUser : null,
      profileLoading: loading,
      profileFailed: failed,
      profile: profile,
    );

void main() {
  group('validators', () {
    test('email', () {
      expect(validateEmail(''), isNotNull);
      expect(validateEmail('   '), isNotNull);
      expect(validateEmail('no-at-sign'), isNotNull);
      expect(validateEmail('a@b'), isNotNull);
      expect(validateEmail('a@b.co'), isNull);
      expect(validateEmail(' a@b.co '), isNull);
    });

    test('password', () {
      expect(validatePassword(''), isNotNull);
      expect(validatePassword('short'), isNull); // sign-in accepts any non-empty
      expect(validatePassword('short', signUp: true), isNotNull);
      expect(validatePassword('longenough', signUp: true), isNull);
    });
  });

  group('redirectFor', () {
    test('signed out goes to login from anywhere', () {
      expect(_r('/', signedIn: false), routeLogin);
      expect(_r(routeOnboarding, signedIn: false), routeLogin);
      expect(_r(routeLogin, signedIn: false), isNull);
    });

    test('signed in but profile loading/failed waits on splash', () {
      expect(_r(routeLogin, loading: true), routeSplash);
      expect(_r('/', failed: true), routeSplash);
      expect(_r(routeSplash, loading: true), isNull);
      expect(_r('/', profile: null), routeSplash);
    });

    test('not onboarded is forced to onboarding', () {
      expect(_r('/', profile: freshProfile), routeOnboarding);
      expect(_r(routeSplash, profile: freshProfile), routeOnboarding);
      expect(_r(routeOnboarding, profile: freshProfile), isNull);
    });

    test('onboarded users leave auth/onboarding screens', () {
      expect(_r(routeLogin, profile: doneProfile), routeHome);
      expect(_r(routeSplash, profile: doneProfile), routeHome);
      expect(_r(routeOnboarding, profile: doneProfile), routeHome);
      expect(_r('/', profile: doneProfile), isNull);
    });
  });

  group('profile', () {
    test('fromJson parses server response', () {
      final p = Profile.fromJson({
        'id': 'u',
        'display_name': 'Asha',
        'skill_level': 'beginner',
        'timezone': 'Asia/Kolkata',
        'reminder_time': '19:30:00',
        'hours_per_day': 2,
        'working_days': [1, 2],
        'notif_enabled': false,
        'onboarding_completed': true,
      });
      expect(p.displayName, 'Asha');
      expect(p.hoursPerDay, 2.0);
      expect(p.workingDays, [1, 2]);
      expect(p.notifEnabled, isFalse);
      expect(p.onboardingCompleted, isTrue);
    });

    test('fromJson tolerates a fresh profile with nulls', () {
      final p = Profile.fromJson({'id': 'u', 'timezone': 'UTC'});
      expect(p.onboardingCompleted, isFalse);
      expect(p.workingDays, isNull);
    });

    test('onboardingPayload sorts days, trims name, marks complete', () {
      final m = onboardingPayload(
        displayName: '  Asha ',
        skillLevel: 'beginner',
        hoursPerDay: 2.5,
        workingDays: [5, 1, 3],
        timezone: 'Asia/Kolkata',
        reminderTime: '19:00:00',
        notifEnabled: true,
      );
      expect(m['display_name'], 'Asha');
      expect(m['working_days'], [1, 3, 5]);
      expect(m['onboarding_completed'], isTrue);
      expect(m['hours_per_day'], 2.5);
    });
  });
}
