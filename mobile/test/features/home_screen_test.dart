import 'package:buildpath/app.dart';
import 'package:buildpath/core/config.dart';
import 'package:buildpath/features/home/health_provider.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';

Widget _app(Override health) =>
    ProviderScope(overrides: [health], child: const BuildPathApp());

void main() {
  testWidgets('shows server status when health succeeds', (tester) async {
    await tester.pumpWidget(
      _app(healthProvider.overrideWith((ref) async => 'ok')),
    );
    await tester.pumpAndSettle();
    expect(find.text('BuildPath'), findsOneWidget);
    expect(find.text('Server status: ok'), findsOneWidget);
  });

  testWidgets('shows retry when server is unreachable', (tester) async {
    await tester.pumpWidget(
      _app(healthProvider.overrideWith((ref) async => throw Exception('down'))),
    );
    await tester.pumpAndSettle();
    expect(find.text('Server unreachable'), findsOneWidget);
    expect(find.widgetWithText(FilledButton, 'Retry'), findsOneWidget);
  });

  test('config defaults: emulator API URL, Supabase not configured', () {
    expect(AppConfig.apiBaseUrl, contains('/api/v1'));
    expect(AppConfig.supabaseConfigured, isFalse);
  });
}
