import 'dart:async';
import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

class ApiResponse {
  final int status;
  final bool ok;
  final dynamic data;

  ApiResponse(this.status, this.ok, this.data);
}

class ApiClient {
  static String get defaultUrl =>
      (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) ? 'http://10.0.2.2:3001' : 'http://127.0.0.1:3001';
  static const String _prefUrlKey = 'securenet_api_url';
  static const String _prefCookiesKey = 'securenet_cookies_json';

  final http.Client _http;
  final Map<String, String> _cookies = {};
  String _baseUrl;
  Future<bool>? _refreshFuture;

  ApiClient({http.Client? httpClient, String? baseUrl})
      : _http = httpClient ?? http.Client(),
        _baseUrl = baseUrl ?? defaultUrl;

  String get baseUrl => _baseUrl;

  Future<void> init() async {
    final prefs = await SharedPreferences.getInstance();
    final savedUrl = prefs.getString(_prefUrlKey);
    if (savedUrl != null && savedUrl.trim().isNotEmpty) {
      _baseUrl = savedUrl.trim();
    }
    final rawCookies = prefs.getString(_prefCookiesKey);
    if (rawCookies != null && rawCookies.isNotEmpty) {
      try {
        final map = jsonDecode(rawCookies) as Map<String, dynamic>;
        map.forEach((k, v) => _cookies[k] = v.toString());
      } catch (_) {}
    }
  }

  Future<void> setBaseUrl(String url) async {
    _baseUrl = url.trim().replaceAll(RegExp(r'/+$'), '');
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_prefUrlKey, _baseUrl);
  }

  Future<void> clearCookies() async {
    _cookies.clear();
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_prefCookiesKey);
  }

  Future<ApiResponse> request(
    String method,
    String path, {
    Map<String, dynamic>? body,
    bool retry = false,
  }) async {
    final clean = path.startsWith('/') ? path : '/$path';
    final uri = Uri.parse('$_baseUrl$clean');

    final headers = <String, String>{
      'Content-Type': 'application/json',
    };
    if (_cookies.isNotEmpty) {
      headers['Cookie'] = _cookies.entries.map((e) => '${e.key}=${e.value}').join('; ');
    }

    http.Response res;
    try {
      final upper = method.toUpperCase();
      final encoded = body != null ? jsonEncode(body) : null;
      if (upper == 'POST') {
        res = await _http.post(uri, headers: headers, body: encoded).timeout(const Duration(seconds: 6));
      } else if (upper == 'PATCH') {
        res = await _http.patch(uri, headers: headers, body: encoded).timeout(const Duration(seconds: 6));
      } else if (upper == 'DELETE') {
        res = await _http.delete(uri, headers: headers, body: encoded).timeout(const Duration(seconds: 6));
      } else {
        res = await _http.get(uri, headers: headers).timeout(const Duration(seconds: 6));
      }
    } catch (e) {
      return ApiResponse(0, false, {'offline': true, 'message': 'Нет связи с сервером: $e'});
    }

    await _captureCookies(res.headers['set-cookie']);

    if (res.statusCode == 401 && !retry && !clean.startsWith('/auth/refresh')) {
      final refreshed = await _tryRefresh();
      if (refreshed) {
        return request(method, path, body: body, retry: true);
      }
    }

    dynamic parsed;
    try {
      parsed = res.body.isEmpty ? {'ok': res.statusCode < 400} : jsonDecode(res.body);
    } catch (_) {
      parsed = {'message': res.body};
    }

    return ApiResponse(res.statusCode, res.statusCode >= 200 && res.statusCode < 300, parsed);
  }

  Future<bool> _tryRefresh() async {
    if (_refreshFuture != null) return _refreshFuture!;
    _refreshFuture = () async {
      try {
        final r = await request('POST', '/auth/refresh', retry: true);
        return r.ok;
      } finally {
        _refreshFuture = null;
      }
    }();
    return _refreshFuture!;
  }

  Future<void> _captureCookies(String? setCookieHeader) async {
    if (setCookieHeader == null || setCookieHeader.isEmpty) return;
    // Извлекаем access_token=... и refresh_token=... даже если склеены в один заголовок
    final matches = RegExp(r'(?:^|,\s*)([A-Za-z0-9_\-]+)=([^;]*)').allMatches(setCookieHeader);
    var changed = false;
    for (final m in matches) {
      final name = m.group(1)!;
      final val = m.group(2) ?? '';
      if (name == 'access_token' || name == 'refresh_token') {
        if (val.isEmpty) {
          _cookies.remove(name);
        } else {
          _cookies[name] = val;
        }
        changed = true;
      }
    }
    if (changed) {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_prefCookiesKey, jsonEncode(_cookies));
    }
  }
}
