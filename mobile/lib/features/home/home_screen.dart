import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../auth/auth_providers.dart';
import 'health_provider.dart';

class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final health = ref.watch(healthProvider);
    final name = ref.watch(profileProvider).value?.displayName;
    return Scaffold(
      appBar: AppBar(
        title: const Text('BuildPath'),
        actions: [
          IconButton(
            key: const Key('sign-out'),
            tooltip: 'Sign out',
            icon: const Icon(Icons.logout),
            onPressed: () => ref.read(authRepositoryProvider).signOut(),
          ),
        ],
      ),
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(name == null ? 'Welcome' : 'Welcome, $name'),
            const SizedBox(height: 16),
            health.when(
              loading: () => const CircularProgressIndicator(),
              error: (_, _) => Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Text('Server unreachable'),
                  const SizedBox(height: 12),
                  FilledButton(
                    onPressed: () => ref.invalidate(healthProvider),
                    child: const Text('Retry'),
                  ),
                ],
              ),
              data: (status) => Text('Server status: $status'),
            ),
          ],
        ),
      ),
    );
  }
}
