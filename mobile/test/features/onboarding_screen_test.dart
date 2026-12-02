import 'package:buildpath/features/auth/auth_providers.dart';
import 'package:buildpath/features/onboarding/onboarding_screen.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../fakes.dart';

Future<FakeProfileRepository> _pump(WidgetTester tester) async {
  tester.view.physicalSize = const Size(800, 2400);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);

  final profiles = FakeProfileRepository(freshProfile);
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        authRepositoryProvider.overrideWithValue(FakeAuthRepository(user: testUser)),
        profileRepositoryProvider.overrideWithValue(profiles),
        deviceTimezoneProvider.overrideWith((ref) async => 'Asia/Kolkata'),
      ],
      child: const MaterialApp(home: OnboardingScreen()),
    ),
  );
  await tester.pump();
  return profiles;
}

Future<void> _fillValid(WidgetTester tester) async {
  await tester.enterText(find.byKey(const Key('name')), 'Asha');
  await tester.tap(find.byKey(const Key('skill')));
  await tester.pumpAndSettle();
  await tester.tap(find.text('Beginner').last);
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('blank name and missing skill level are rejected', (tester) async {
    final profiles = await _pump(tester);
    await tester.tap(find.byKey(const Key('finish')));
    await tester.pump();
    expect(find.text('Enter a name'), findsOneWidget);
    expect(find.text('Choose a skill level'), findsOneWidget);
    expect(profiles.updates, isEmpty);
  });

  testWidgets('deselecting every working day is rejected', (tester) async {
    final profiles = await _pump(tester);
    await _fillValid(tester);
    for (var d = 1; d <= 5; d++) {
      await tester.tap(find.byKey(Key('day-$d')));
    }
    await tester.pump();
    await tester.tap(find.byKey(const Key('finish')));
    await tester.pump();
    expect(find.text('Pick at least one working day'), findsOneWidget);
    expect(profiles.updates, isEmpty);
  });

  testWidgets('valid form submits the expected payload', (tester) async {
    final profiles = await _pump(tester);
    await _fillValid(tester);
    await tester.tap(find.byKey(const Key('day-6'))); // add Saturday
    await tester.tap(find.byKey(const Key('finish')));
    await tester.pumpAndSettle();

    expect(profiles.updates, hasLength(1));
    final body = profiles.updates.single;
    expect(body['display_name'], 'Asha');
    expect(body['skill_level'], 'beginner');
    expect(body['working_days'], [1, 2, 3, 4, 5, 6]);
    expect(body['hours_per_day'], 2.0);
    expect(body['timezone'], 'Asia/Kolkata');
    expect(body['reminder_time'], '19:00:00');
    expect(body['notif_enabled'], isTrue);
    expect(body['onboarding_completed'], isTrue);
  });

  testWidgets('server error message is shown and form stays usable', (tester) async {
    final profiles = await _pump(tester);
    profiles.failUpdateWith = DioException(
      requestOptions: RequestOptions(path: '/me'),
      response: Response(
        requestOptions: RequestOptions(path: '/me'),
        statusCode: 422,
        data: {'code': 'http_422', 'message': 'Cannot complete onboarding', 'details': {}},
      ),
    );
    await _fillValid(tester);
    await tester.tap(find.byKey(const Key('finish')));
    await tester.pumpAndSettle();
    expect(find.text('Cannot complete onboarding'), findsOneWidget);
    expect(find.byKey(const Key('finish')), findsOneWidget);
  });

  test('formatReminder pads to HH:mm:00', () {
    expect(formatReminder(const TimeOfDay(hour: 7, minute: 5)), '07:05:00');
    expect(formatReminder(const TimeOfDay(hour: 19, minute: 30)), '19:30:00');
  });
}
