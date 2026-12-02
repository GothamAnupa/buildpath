final _emailRe = RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]{2,}$');

String? validateEmail(String? v) {
  final s = (v ?? '').trim();
  if (s.isEmpty) return 'Enter your email';
  if (!_emailRe.hasMatch(s)) return 'Enter a valid email address';
  return null;
}

String? validatePassword(String? v, {bool signUp = false}) {
  final s = v ?? '';
  if (s.isEmpty) return 'Enter your password';
  if (signUp && s.length < 8) return 'Use at least 8 characters';
  return null;
}
