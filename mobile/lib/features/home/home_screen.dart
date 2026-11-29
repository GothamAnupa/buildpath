import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'health_provider.dart';

class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final health = ref.watch(healthProvider);
    return Scaffold(
      appBar: AppBar(title: const Text('BuildPath')),
      body: Center(
        child: health.when(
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
      ),
    );
  }
}
