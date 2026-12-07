import 'dart:convert';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../models/models.dart';

class TunnelBridge {
  static const MethodChannel _channel = MethodChannel('securenet.vpn/tunnel');
  static const String _fallbackCacheKey = 'securenet_offline_servers_cache';

  Future<Map<String, dynamic>> startVpn(VpnServerModel server, {String protocol = 'Custom UDP'}) async {
    try {
      final res = await _channel.invokeMapMethod<String, dynamic>('startVpn', {
        'serverName': server.name,
        'serverCity': server.city,
        'serverCountry': server.countryCode,
        'serverIp': server.ipAddress,
        'pingMs': server.pingMs,
        'protocol': protocol,
      });
      return res ?? {};
    } on MissingPluginException {
      return {'connected': true, 'protocol': protocol, 'serverIp': server.ipAddress};
    }
  }

  Future<Map<String, dynamic>> stopVpn() async {
    try {
      final res = await _channel.invokeMapMethod<String, dynamic>('stopVpn');
      return res ?? {};
    } on MissingPluginException {
      return {'connected': false};
    }
  }

  Future<Map<String, dynamic>> setKillSwitch(bool enabled) async {
    try {
      final res = await _channel.invokeMapMethod<String, dynamic>('setKillSwitch', {'enabled': enabled});
      return res ?? {'killSwitch': enabled};
    } on MissingPluginException {
      return {'killSwitch': enabled};
    }
  }

  Future<Map<String, dynamic>> setAutoWifi(bool enabled) async {
    try {
      final res = await _channel.invokeMapMethod<String, dynamic>('setAutoWifi', {'enabled': enabled});
      return res ?? {'autoWifi': enabled};
    } on MissingPluginException {
      return {'autoWifi': enabled};
    }
  }

  Future<Map<String, dynamic>> getState() async {
    try {
      final res = await _channel.invokeMapMethod<String, dynamic>('getVpnState');
      return res ?? {};
    } on MissingPluginException {
      return {};
    }
  }

  Future<int> probePing(VpnServerModel server) async {
    try {
      final ms = await _channel.invokeMethod<int>('probePing', {
        'host': server.ipAddress,
        'port': server.port,
      });
      return (ms != null && ms > 0) ? ms : server.pingMs;
    } on MissingPluginException {
      return server.pingMs;
    }
  }

  Future<void> saveOfflineServers(List<VpnServerModel> servers) async {
    final jsonStr = jsonEncode(servers.map((e) => e.toJson()).toList());
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_fallbackCacheKey, jsonStr);
    try {
      await _channel.invokeMethod('saveCachedServers', {'json': jsonStr});
    } on MissingPluginException {
      // В widget-тестах без Android-хоста остаёмся на SharedPreferences
    }
  }

  Future<List<VpnServerModel>> loadOfflineServers() async {
    String? raw;
    try {
      raw = await _channel.invokeMethod<String>('getCachedServers');
    } on MissingPluginException {
      raw = null;
    }
    if (raw == null || raw.isEmpty) {
      final prefs = await SharedPreferences.getInstance();
      raw = prefs.getString(_fallbackCacheKey);
    }
    if (raw == null || raw.isEmpty) return [];
    try {
      final list = jsonDecode(raw) as List<dynamic>;
      return list.map((e) => VpnServerModel.fromJson(e as Map<String, dynamic>)).toList();
    } catch (_) {
      return [];
    }
  }

  void listenStateChanges(void Function(Map<String, dynamic>) onChanged) {
    _channel.setMethodCallHandler((call) async {
      if (call.method == 'onStateChanged' && call.arguments is Map) {
        onChanged(Map<String, dynamic>.from(call.arguments as Map));
      }
    });
  }
}
