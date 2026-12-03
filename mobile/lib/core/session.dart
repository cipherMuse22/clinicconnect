import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../models/models.dart';
import 'api_client.dart';

enum AuthState { loading, signedOut, signedIn }

/// Holds the login token and the current patient. Screens read it with `context.watch<Session>()`.
class Session extends ChangeNotifier {
  Session() {
    api = ApiClient(
      tokenReader: () => _token,
      refreshReader: () => _refresh,
      onTokens: (access, refresh) {
        _token = access;
        if (refresh != null) _refresh = refresh;
        _persist();
      },
      onUnauthorized: _expired,
    );
  }

  static const _tokenKey = 'access_token';
  static const _refreshKey = 'refresh_token';
  final _storage = const FlutterSecureStorage();
  late final ApiClient api;

  String? _token;
  String? _refresh;
  AuthState state = AuthState.loading;
  Profile? profile;
  String? notice;
  /// After sign-up we send people to the login screen with their email filled in.
  String? prefillEmail;
  String? successNotice;

  Future<void> init() async {
    try {
      _token = await _storage.read(key: _tokenKey);
      _refresh = await _storage.read(key: _refreshKey);
    } catch (_) {
      _token = null;
      _refresh = null;
    }
    if (_token == null) {
      state = AuthState.signedOut;
    } else {
      state = AuthState.signedIn;
      await loadProfile();
    }
    notifyListeners();
  }

  Future<void> loadProfile() async {
    try {
      profile = Profile.fromJson(await api.get('/me'));
    } catch (_) {
      // A 401 already signed us out. Other errors (offline) just leave the profile empty for now.
    }
    notifyListeners();
  }

  Future<void> login(String email, String password) async {
    final data = await api.post('/auth/login', data: {'email': email.trim(), 'password': password});
    await _setToken(data['access_token'] as String, data['refresh_token'] as String?);
  }

  Future<void> register(Map<String, dynamic> body) async {
    await api.post('/auth/register', data: body);
    // Deliberately not signed in: they confirm with their password on the login screen.
    prefillEmail = (body['email'] as String?)?.trim();
    successNotice = 'Account created successfully! Please sign in to continue.';
    notice = null;
    notifyListeners();
  }

  Future<void> _persist() async {
    try {
      if (_token != null) await _storage.write(key: _tokenKey, value: _token);
      if (_refresh != null) await _storage.write(key: _refreshKey, value: _refresh);
    } catch (_) {}
  }

  Future<void> _setToken(String token, String? refresh) async {
    _token = token;
    _refresh = refresh;
    notice = null;
    successNotice = null;
    prefillEmail = null;
    await _persist();
    state = AuthState.signedIn;
    notifyListeners();
    await loadProfile();
  }

  Future<void> logout() async {
    final refresh = _refresh;
    _token = null;
    _refresh = null;
    profile = null;
    if (refresh != null) {
      // End the session on the server too, so a copied refresh token is useless. Failure here does not matter.
      api.post('/auth/logout', data: {'refresh_token': refresh}).catchError((_) => null);
    }
    try {
      await _storage.delete(key: _tokenKey);
      await _storage.delete(key: _refreshKey);
    } catch (_) {}
    state = AuthState.signedOut;
    notifyListeners();
  }

  void _expired() {
    if (state != AuthState.signedIn) return;
    notice = 'Your session expired. Please sign in again.';
    logout();
  }
}
