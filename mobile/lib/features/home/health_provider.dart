import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../data/api_client.dart';

/// Calls GET /health on the backend and returns the reported status.
final healthProvider = FutureProvider.autoDispose<String>((ref) async {
  final res = await ref.watch(dioProvider).get<Map<String, dynamic>>('/health');
  return (res.data?['status'] as String?) ?? 'unknown';
});
