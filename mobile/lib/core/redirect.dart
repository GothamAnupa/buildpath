import '../data/auth_repository.dart';
import '../domain/profile.dart';

const routeLogin = '/login';
const routeSplash = '/splash';
const routeOnboarding = '/onboarding';
const routeHome = '/';

/// Pure routing rule so it can be unit-tested. Returns null to stay on [location].
String? redirectFor({
  required String location,
  required AuthUser? user,
  required bool profileLoading,
  required bool profileFailed,
  required Profile? profile,
}) {
  String? go(String target) => location == target ? null : target;

  if (user == null) return go(routeLogin);
  if (profileLoading || profileFailed || profile == null) return go(routeSplash);
  if (!profile.onboardingCompleted) return go(routeOnboarding);
  if (location == routeLogin || location == routeSplash || location == routeOnboarding) {
    return routeHome;
  }
  return null;
}
