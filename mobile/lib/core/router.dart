import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../features/auth/auth_providers.dart';
import '../features/auth/login_screen.dart';
import '../features/auth/splash_screen.dart';
import '../features/home/home_screen.dart';
import '../features/onboarding/onboarding_screen.dart';
import 'redirect.dart';

final routerProvider = Provider<GoRouter>((ref) {
  final refresh = ValueNotifier<int>(0);
  ref.listen(authStateProvider, (_, _) => refresh.value++);
  ref.listen(profileProvider, (_, _) => refresh.value++);
  ref.onDispose(refresh.dispose);

  return GoRouter(
    initialLocation: routeSplash,
    refreshListenable: refresh,
    redirect: (context, state) {
      final auth = ref.read(authStateProvider);
      final profile = ref.read(profileProvider);
      // While reloading, keep the old profile only if it belongs to the current user.
      final stale = profile.value != null && profile.value!.id != auth.value?.id;
      final waiting = profile.isLoading && (profile.value == null || stale);
      return redirectFor(
        location: state.matchedLocation,
        user: auth.value,
        // Wait for the first auth event before deciding.
        profileLoading: auth.isLoading || waiting,
        profileFailed: profile.hasError,
        profile: stale ? null : profile.value,
      );
    },
    routes: [
      GoRoute(path: routeHome, builder: (_, _) => const HomeScreen()),
      GoRoute(path: routeLogin, builder: (_, _) => const LoginScreen()),
      GoRoute(path: routeSplash, builder: (_, _) => const SplashScreen()),
      GoRoute(path: routeOnboarding, builder: (_, _) => const OnboardingScreen()),
    ],
  );
});
