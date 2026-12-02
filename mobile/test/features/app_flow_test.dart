import 'package:buildpath/app.dart';
import 'package:buildpath/domain/profile.dart';
import 'package:buildpath/features/auth/auth_providers.dart';
import 'package:buildpath/features/home/health_provider.dart';
import 'package:buildpath/features/onboarding/onboarding_screen.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../fakes.dart';

Future<(FakeAuthRepository, FakeProfileRepository)> _pump(
  WidgetTester tester, {
  bool signedIn = true,
  Profile profile = freshProfile,
}) async {
  tester.view.physicalSize = const Size(800, 2400);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);

  final auth = FakeAuthRepository(user: signedIn ? testUser : null);
  final profiles = FakeProfileRepository(profile);
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        authRepositoryProvider.overrideWithValue(auth),
        profileRepositoryProvider.overrideWithValue(profiles),
        healthProvider.overrideWith((ref) async => 'ok'),
        deviceTimezoneProvider.overrideWith((ref) async => 'UTC'),
      ],
      child: const BuildPathApp(),
    ),
  );
  await tester.pumpAndSettle();
  return (auth, profiles);
}

void main() {
  testWidgets('signed-out user lands on login', (tester) async {
    await _pump(tester, signedIn: false);
    expect(find.byKey(const Key('submit')), findsOneWidget);
    expect(find.text('Welcome back'), findsOneWidget);
  });

  testWidgets('signed-in new user is sent to onboarding', (tester) async {
    await _pump(tester);
    expect(find.text('Set up BuildPath'), findsOneWidget);
  });

  testWidgets('onboarded user lands on home with their name', (tester) async {
    await _pump(tester, profile: doneProfile);
    expect(find.text('Welcome, Asha'), findsOneWidget);
    expect(find.text('Server status: ok'), findsOneWidget);
  });

  testWidgets('signing in moves a new user through to onboarding', (tester) async {
    final (auth, _) = await _pump(tester, signedIn: false);
    await tester.enterText(find.byKey(const Key('email')), 'a@b.co');
    await tester.enterText(find.byKey(const Key('password')), 'password1');
    await tester.tap(find.byKey(const Key('submit')));
    await tester.pumpAndSettle();
    expect(auth.calls, ['signIn:a@b.co']);
    expect(find.text('Set up BuildPath'), findsOneWidget);
  });

  testWidgets('completing onboarding reaches home', (tester) async {
    await _pump(tester);
    await tester.enterText(find.byKey(const Key('name')), 'Asha');
    await tester.tap(find.byKey(const Key('skill')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Beginner').last);
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('finish')));
    await tester.pumpAndSettle();
    expect(find.text('Welcome, Asha'), findsOneWidget);
  });

  testWidgets('sign out returns to login', (tester) async {
    final (auth, _) = await _pump(tester, profile: doneProfile);
    await tester.tap(find.byKey(const Key('sign-out')));
    await tester.pumpAndSettle();
    expect(auth.calls, ['signOut']);
    expect(find.text('Welcome back'), findsOneWidget);
  });
}
