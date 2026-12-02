import 'package:buildpath/data/auth_repository.dart';
import 'package:buildpath/features/auth/auth_providers.dart';
import 'package:buildpath/features/auth/login_screen.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../fakes.dart';

Future<FakeAuthRepository> _pump(WidgetTester tester) async {
  final repo = FakeAuthRepository();
  await tester.pumpWidget(
    ProviderScope(
      overrides: [authRepositoryProvider.overrideWithValue(repo)],
      child: const MaterialApp(home: LoginScreen()),
    ),
  );
  return repo;
}

Future<void> _fill(WidgetTester tester, {String email = 'a@b.co', String pw = 'password1'}) async {
  await tester.enterText(find.byKey(const Key('email')), email);
  await tester.enterText(find.byKey(const Key('password')), pw);
}

void main() {
  testWidgets('invalid email blocks sign-in', (tester) async {
    final repo = await _pump(tester);
    await _fill(tester, email: 'nope');
    await tester.tap(find.byKey(const Key('submit')));
    await tester.pump();
    expect(find.text('Enter a valid email address'), findsOneWidget);
    expect(repo.calls, isEmpty);
  });

  testWidgets('empty fields show both errors', (tester) async {
    final repo = await _pump(tester);
    await tester.tap(find.byKey(const Key('submit')));
    await tester.pump();
    expect(find.text('Enter your email'), findsOneWidget);
    expect(find.text('Enter your password'), findsOneWidget);
    expect(repo.calls, isEmpty);
  });

  testWidgets('valid credentials call signIn', (tester) async {
    final repo = await _pump(tester);
    await _fill(tester);
    await tester.tap(find.byKey(const Key('submit')));
    await tester.pumpAndSettle();
    expect(repo.calls, ['signIn:a@b.co']);
  });

  testWidgets('auth failure message is shown', (tester) async {
    final repo = await _pump(tester);
    repo.failWith = const AuthFailure('Invalid login credentials');
    await _fill(tester);
    await tester.tap(find.byKey(const Key('submit')));
    await tester.pumpAndSettle();
    expect(find.text('Invalid login credentials'), findsOneWidget);
  });

  testWidgets('sign-up enforces 8+ char password', (tester) async {
    final repo = await _pump(tester);
    await tester.tap(find.byKey(const Key('toggle')));
    await tester.pump();
    await _fill(tester, pw: 'short');
    await tester.tap(find.byKey(const Key('submit')));
    await tester.pump();
    expect(find.text('Use at least 8 characters'), findsOneWidget);
    expect(repo.calls, isEmpty);
  });

  testWidgets('sign-up needing email confirmation shows guidance', (tester) async {
    final repo = await _pump(tester);
    repo.signUpResult = SignUpResult.confirmationRequired;
    await tester.tap(find.byKey(const Key('toggle')));
    await tester.pump();
    await _fill(tester);
    await tester.tap(find.byKey(const Key('submit')));
    await tester.pumpAndSettle();
    expect(repo.calls, ['signUp:a@b.co']);
    expect(find.byKey(const Key('auth-info')), findsOneWidget);
  });

  testWidgets('Google button starts OAuth', (tester) async {
    final repo = await _pump(tester);
    await tester.tap(find.byKey(const Key('google')));
    await tester.pumpAndSettle();
    expect(repo.calls, ['google']);
  });
}
