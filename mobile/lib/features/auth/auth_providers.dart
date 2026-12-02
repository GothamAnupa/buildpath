import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../data/auth_repository.dart';
import '../../data/api_client.dart';
import '../../data/profile_repository.dart';
import '../../domain/profile.dart';

/// Must be overridden in main() (Supabase) or in tests (fake).
final authRepositoryProvider = Provider<AuthRepository>(
  (ref) => throw UnimplementedError('authRepositoryProvider not overridden'),
);

/// Emits the current user immediately, then every auth change.
final authStateProvider = StreamProvider<AuthUser?>((ref) async* {
  final repo = ref.watch(authRepositoryProvider);
  yield repo.currentUser;
  yield* repo.authChanges;
});

final profileRepositoryProvider =
    Provider<ProfileRepository>((ref) => ProfileRepository(ref.watch(dioProvider)));

/// The signed-in user's profile; recomputed whenever the user changes.
final profileProvider = FutureProvider<Profile?>((ref) async {
  final user = ref.watch(authStateProvider).value;
  if (user == null) return null;
  return ref.watch(profileRepositoryProvider).getMe();
});
