import 'package:supabase_flutter/supabase_flutter.dart' as sb;

class AuthUser {
  const AuthUser({required this.id, this.email});
  final String id;
  final String? email;
}

enum SignUpResult { signedIn, confirmationRequired }

class AuthFailure implements Exception {
  const AuthFailure(this.message);
  final String message;
  @override
  String toString() => message;
}

abstract class AuthRepository {
  AuthUser? get currentUser;
  Stream<AuthUser?> get authChanges;
  String? get accessToken;
  Future<void> signIn(String email, String password);
  Future<SignUpResult> signUp(String email, String password);
  Future<void> signInWithGoogle();
  Future<void> signOut();
}

/// Supabase-backed implementation. The anon key + user JWT are the only credentials here.
class SupabaseAuthRepository implements AuthRepository {
  SupabaseAuthRepository(this._auth);
  final sb.GoTrueClient _auth;

  static const redirectUrl = 'com.buildpath.buildpath://login-callback';

  AuthUser? _map(sb.User? u) => u == null ? null : AuthUser(id: u.id, email: u.email);

  @override
  AuthUser? get currentUser => _map(_auth.currentUser);

  @override
  Stream<AuthUser?> get authChanges =>
      _auth.onAuthStateChange.map((e) => _map(e.session?.user));

  @override
  String? get accessToken => _auth.currentSession?.accessToken;

  Future<T> _guard<T>(Future<T> Function() run) async {
    try {
      return await run();
    } on sb.AuthException catch (e) {
      throw AuthFailure(e.message);
    } catch (_) {
      throw const AuthFailure('Something went wrong. Check your connection and try again.');
    }
  }

  @override
  Future<void> signIn(String email, String password) => _guard(
        () => _auth.signInWithPassword(email: email.trim(), password: password),
      );

  @override
  Future<SignUpResult> signUp(String email, String password) => _guard(() async {
        final res = await _auth.signUp(
          email: email.trim(),
          password: password,
          emailRedirectTo: redirectUrl,
        );
        return res.session != null ? SignUpResult.signedIn : SignUpResult.confirmationRequired;
      });

  @override
  Future<void> signInWithGoogle() => _guard(
        () => _auth.signInWithOAuth(sb.OAuthProvider.google, redirectTo: redirectUrl),
      );

  @override
  Future<void> signOut() => _guard(() => _auth.signOut());
}
