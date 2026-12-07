import 'dart:async';
import 'package:flutter/foundation.dart';
import '../models/models.dart';
import '../services/api_client.dart';
import '../services/tunnel_bridge.dart';

class AppState extends ChangeNotifier {
  final ApiClient api;
  final TunnelBridge bridge;

  UserModel? user;
  SubscriptionInfoModel subscription = SubscriptionInfoModel();
  List<VpnServerModel> servers = [];
  List<TariffModel> tariffs = [];
  List<VpnKeyModel> keys = [];
  List<TicketModel> tickets = [];

  int currentTab = 0;
  int? selectedServerId;
  bool loading = true;
  bool offlineMode = false;
  String? errorMessage;

  bool isConnected = false;
  bool killSwitch = true;
  bool autoWifi = true;
  String protocol = 'Custom UDP';
  int elapsedSeconds = 0;
  int rxBytes = 0;
  int txBytes = 0;

  String? appliedPromoCode;
  int appliedDiscount = 0;
  Timer? _tickTimer;

  AppState({ApiClient? apiClient, TunnelBridge? tunnelBridge})
      : api = apiClient ?? ApiClient(),
        bridge = tunnelBridge ?? TunnelBridge();

  VpnServerModel? get selectedServer {
    if (servers.isEmpty) return null;
    return servers.firstWhere(
      (s) => s.idServer == selectedServerId,
      orElse: () => servers.firstWhere((s) => s.availableForUser, orElse: () => servers.first),
    );
  }

  Future<void> initialize() async {
    loading = true;
    notifyListeners();

    await api.init();
    bridge.listenStateChanges(_applyNativeSnapshot);
    final nativeSnap = await bridge.getState();
    _applyNativeSnapshot(nativeSnap);

    await restoreOrLoadSession();
    loading = false;
    notifyListeners();
  }

  Future<void> restoreOrLoadSession() async {
    final me = await api.request('GET', '/user');
    if (me.ok && me.data is Map<String, dynamic> && me.data['id_user'] != null) {
      user = UserModel.fromJson(me.data as Map<String, dynamic>);
      await refreshAllData();
    } else if (me.data is Map && me.data['offline'] == true) {
      // Оффлайн-режим: загружаем сохранённый кэш серверов из SQLite (TC-MOB-03)
      offlineMode = true;
      servers = await bridge.loadOfflineServers();
      _ensureSelectedServer();
    } else {
      user = null;
    }
  }

  Future<String?> login(String login, String password, {String? customApiUrl}) async {
    if (customApiUrl != null && customApiUrl.trim().isNotEmpty) {
      await api.setBaseUrl(customApiUrl);
    }
    final res = await api.request('POST', '/auth', body: {'login': login, 'password': password});
    if (!res.ok) {
      return (res.data is Map ? res.data['message'] : null)?.toString() ?? 'Ошибка авторизации';
    }
    await restoreOrLoadSession();
    notifyListeners();
    return null;
  }

  Future<String?> register(String login, String password, String? email, {String? customApiUrl}) async {
    if (customApiUrl != null && customApiUrl.trim().isNotEmpty) {
      await api.setBaseUrl(customApiUrl);
    }
    final res = await api.request('POST', '/auth/register', body: {
      'login': login,
      'password': password,
      if (email != null && email.trim().isNotEmpty) 'email': email.trim(),
    });
    if (!res.ok) {
      return (res.data is Map ? res.data['message'] : null)?.toString() ?? 'Ошибка регистрации';
    }
    await restoreOrLoadSession();
    notifyListeners();
    return null;
  }

  Future<void> logout() async {
    if (isConnected) {
      await bridge.stopVpn();
      _stopTicker();
      isConnected = false;
    }
    await api.request('DELETE', '/auth');
    await api.clearCookies();
    user = null;
    keys = [];
    tickets = [];
    subscription = SubscriptionInfoModel();
    notifyListeners();
  }

  Future<void> refreshAllData() async {
    final results = await Future.wait([
      api.request('GET', '/vpn/subscription/my'),
      api.request('GET', '/vpn/servers'),
      api.request('GET', '/vpn/tariffs'),
      api.request('GET', '/vpn/keys/my'),
      api.request('GET', '/tickets/my'),
    ]);

    final subRes = results[0];
    final srvRes = results[1];
    final tarRes = results[2];
    final keyRes = results[3];
    final tickRes = results[4];

    if (subRes.ok && subRes.data is Map<String, dynamic>) {
      subscription = SubscriptionInfoModel.fromJson(subRes.data as Map<String, dynamic>);
    }

    if (srvRes.ok && srvRes.data is List) {
      offlineMode = false;
      servers = (srvRes.data as List).map((e) => VpnServerModel.fromJson(e as Map<String, dynamic>)).toList();
      await bridge.saveOfflineServers(servers);
    } else {
      offlineMode = true;
      final cached = await bridge.loadOfflineServers();
      if (cached.isNotEmpty) servers = cached;
    }
    _ensureSelectedServer();

    if (tarRes.ok && tarRes.data is List) {
      tariffs = (tarRes.data as List).map((e) => TariffModel.fromJson(e as Map<String, dynamic>)).toList();
    }
    if (keyRes.ok && keyRes.data is List) {
      keys = (keyRes.data as List).map((e) => VpnKeyModel.fromJson(e as Map<String, dynamic>)).toList();
    }
    if (tickRes.ok && tickRes.data is List) {
      tickets = (tickRes.data as List).map((e) => TicketModel.fromJson(e as Map<String, dynamic>)).toList();
    }
    notifyListeners();
  }

  void _ensureSelectedServer() {
    if (servers.isEmpty) return;
    if (selectedServerId != null && servers.any((s) => s.idServer == selectedServerId)) return;
    final pref = servers.firstWhere(
      (s) => s.availableForUser && s.isPremium == 1,
      orElse: () => servers.firstWhere((s) => s.availableForUser, orElse: () => servers.first),
    );
    selectedServerId = pref.idServer;
  }

  void selectTab(int index) {
    currentTab = index;
    notifyListeners();
  }

  Future<String?> toggleVpn() async {
    if (isConnected) {
      await bridge.stopVpn();
      isConnected = false;
      elapsedSeconds = 0;
      _stopTicker();
      notifyListeners();
      return null;
    }

    final srv = selectedServer;
    if (srv == null) return 'Нет доступного сервера';
    if (!srv.availableForUser && user != null) {
      return 'Для выбранной локации подключите тариф в разделе «Тарифы»';
    }

    await bridge.startVpn(srv, protocol: protocol);
    isConnected = true;
    _startTicker();
    notifyListeners();
    return null;
  }

  Future<void> connectToServer(VpnServerModel srv) async {
    selectedServerId = srv.idServer;
    await bridge.startVpn(srv, protocol: protocol);
    isConnected = true;
    _startTicker();
    currentTab = 0;
    notifyListeners();
  }

  Future<void> toggleKillSwitch() async {
    killSwitch = !killSwitch;
    await bridge.setKillSwitch(killSwitch);
    notifyListeners();
  }

  Future<void> toggleAutoWifi(bool next) async {
    autoWifi = next;
    await bridge.setAutoWifi(next);
    notifyListeners();
  }

  Future<void> refreshServerPings() async {
    await refreshAllData();
    for (final s in servers) {
      s.pingMs = await bridge.probePing(s);
    }
    notifyListeners();
  }

  Future<String?> validatePromo(String rawCode) async {
    final code = rawCode.trim();
    if (code.isEmpty) {
      appliedPromoCode = null;
      appliedDiscount = 0;
      notifyListeners();
      return null;
    }
    final res = await api.request('POST', '/vpn/promocodes/validate', body: {'code': code});
    if (res.ok && res.data is Map && res.data['valid'] == true) {
      appliedPromoCode = res.data['code'] as String;
      appliedDiscount = (res.data['discount_percent'] as num?)?.toInt() ?? 0;
      notifyListeners();
      return null;
    }
    appliedPromoCode = null;
    appliedDiscount = 0;
    notifyListeners();
    return (res.data is Map ? res.data['message'] : null)?.toString() ?? 'Промокод недействителен';
  }

  Future<String?> subscribe(TariffModel tariff) async {
    final res = await api.request('POST', '/vpn/subscribe', body: {
      'id_tariff': tariff.idTariff,
      if (appliedPromoCode != null) 'promo_code': appliedPromoCode,
    });
    if (!res.ok) {
      return (res.data is Map ? res.data['message'] : null)?.toString() ?? 'Ошибка оформления подписки';
    }
    await refreshAllData();
    return null;
  }

  Future<String?> createTicket(String subject) async {
    final res = await api.request('POST', '/tickets', body: {'subject': subject});
    if (!res.ok) {
      return (res.data is Map ? res.data['message'] : null)?.toString() ?? 'Ошибка создания тикета';
    }
    await refreshAllData();
    return null;
  }

  Future<List<ChatMessageModel>> loadTicketMessages(int idTicket) async {
    final res = await api.request('GET', '/messages/$idTicket');
    if (res.ok && res.data is List) {
      return (res.data as List).map((e) => ChatMessageModel.fromJson(e as Map<String, dynamic>)).toList();
    }
    return [];
  }

  Future<bool> sendTicketMessage(int idTicket, String text) async {
    final res = await api.request('POST', '/messages', body: {
      'id_ticket': idTicket,
      'text': text,
      'is_support': 0,
    });
    return res.ok;
  }

  void _applyNativeSnapshot(Map<String, dynamic> snap) {
    if (snap.isEmpty) return;
    if (snap['connected'] is bool) isConnected = snap['connected'] as bool;
    if (snap['killSwitch'] is bool) killSwitch = snap['killSwitch'] as bool;
    if (snap['autoWifi'] is bool) autoWifi = snap['autoWifi'] as bool;
    if (snap['protocol'] is String) protocol = snap['protocol'] as String;
    if (snap['elapsedSeconds'] is int) elapsedSeconds = snap['elapsedSeconds'] as int;
    if (snap['rxBytes'] is num) rxBytes = (snap['rxBytes'] as num).toInt();
    if (snap['txBytes'] is num) txBytes = (snap['txBytes'] as num).toInt();
    if (isConnected) {
      _startTicker();
    } else {
      _stopTicker();
    }
    notifyListeners();
  }

  void _startTicker() {
    _tickTimer ??= Timer.periodic(const Duration(seconds: 1), (_) async {
      elapsedSeconds += 1;
      final snap = await bridge.getState();
      if (snap['rxBytes'] is num && snap['txBytes'] is num) {
        rxBytes = (snap['rxBytes'] as num).toInt();
        txBytes = (snap['txBytes'] as num).toInt();
      } else {
        rxBytes += 24576;
        txBytes += 6144;
      }
      notifyListeners();
    });
  }

  void _stopTicker() {
    _tickTimer?.cancel();
    _tickTimer = null;
  }

  @override
  void dispose() {
    _stopTicker();
    super.dispose();
  }
}
