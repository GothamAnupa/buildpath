import 'package:dio/dio.dart';

import '../domain/profile.dart';

class ProfileRepository {
  ProfileRepository(this._dio);
  final Dio _dio;

  Future<Profile> getMe() async {
    final res = await _dio.get<Map<String, dynamic>>('/me');
    return Profile.fromJson(res.data!);
  }

  Future<Profile> update(Map<String, dynamic> patch) async {
    final res = await _dio.patch<Map<String, dynamic>>('/me', data: patch);
    return Profile.fromJson(res.data!);
  }
}
