import 'dart:async';

import 'package:buildpath/data/auth_repository.dart';
import 'package:buildpath/data/profile_repository.dart';
import 'package:buildpath/domain/profile.dart';
import 'package:dio/dio.dart';

class FakeAuthRepository implements AuthRepository {
  FakeAuthRepository({this._user});

  AuthUser? _user;
  final _controller = StreamController<AuthUser?>.broadcast();

  // Call recording / scripting
  final calls = <String>[];
  AuthFailure? failWith;
  SignUpResult signUpResult = SignUpResult.signedIn;

  @override
  AuthUser? get currentUser => _user;

  @override
  Stream<AuthUser?> get authChanges => _controller.stream;

  @override
  String? get accessToken => _user == null ? null : 'test-token';

  void _setUser(AuthUser? u) {
    _user = u;
    _controller.add(u);
  }

  @override
  Future<void> signIn(String email, String password) async {
    calls.add('signIn:$email');
    if (failWith != null) throw failWith!;
    _setUser(const AuthUser(id: 'user-1', email: 'a@b.co'));
  }

  @override
  Future<SignUpResult> signUp(String email, String password) async {
    calls.add('signUp:$email');
    if (failWith != null) throw failWith!;
    if (signUpResult == SignUpResult.signedIn) {
      _setUser(const AuthUser(id: 'user-1', email: 'a@b.co'));
    }
    return signUpResult;
  }

  @override
  Future<void> signInWithGoogle() async {
    calls.add('google');
    if (failWith != null) throw failWith!;
  }

  @override
  Future<void> signOut() async {
    calls.add('signOut');
    _setUser(null);
  }
}

class FakeProfileRepository extends ProfileRepository {
  FakeProfileRepository(this.profile) : super(Dio());

  Profile profile;
  final updates = <Map<String, dynamic>>[];
  DioException? failUpdateWith;

  @override
  Future<Profile> getMe() async => profile;

  @override
  Future<Profile> update(Map<String, dynamic> patch) async {
    updates.add(patch);
    if (failUpdateWith != null) throw failUpdateWith!;
    profile = Profile(
      id: profile.id,
      displayName: patch['display_name'] as String?,
      skillLevel: patch['skill_level'] as String?,
      timezone: (patch['timezone'] as String?) ?? 'UTC',
      reminderTime: patch['reminder_time'] as String?,
      hoursPerDay: (patch['hours_per_day'] as num?)?.toDouble(),
      workingDays: (patch['working_days'] as List?)?.cast<int>(),
      notifEnabled: (patch['notif_enabled'] as bool?) ?? true,
      onboardingCompleted: (patch['onboarding_completed'] as bool?) ?? false,
    );
    return profile;
  }
}

const testUser = AuthUser(id: 'user-1', email: 'a@b.co');
const freshProfile = Profile(id: 'user-1');
const doneProfile = Profile(
  id: 'user-1',
  displayName: 'Asha',
  skillLevel: 'beginner',
  hoursPerDay: 2,
  workingDays: [1, 2, 3, 4, 5],
  onboardingCompleted: true,
);
