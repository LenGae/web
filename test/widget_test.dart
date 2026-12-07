import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:securenet_mobile/main.dart';
import 'package:securenet_mobile/models/models.dart';
import 'package:securenet_mobile/services/api_client.dart';
import 'package:securenet_mobile/services/tunnel_bridge.dart';
import 'package:securenet_mobile/state/app_state.dart';
import 'package:shared_preferences/shared_preferences.dart';

class _FakeBridge extends TunnelBridge {
  bool started = false;
  bool ks = true;

  @override
  Future<Map<String, dynamic>> startVpn(VpnServerModel server, {String protocol = 'Custom UDP'}) async {
    started = true;
    return {'connected': true, 'protocol': protocol};
  }

  @override
  Future<Map<String, dynamic>> stopVpn() async {
    started = false;
    return {'connected': false};
  }

  @override
  Future<Map<String, dynamic>> setKillSwitch(bool enabled) async {
    ks = enabled;
    return {'killSwitch': enabled};
  }

  @override
  Future<Map<String, dynamic>> getState() async => {'connected': started, 'killSwitch': ks};
}

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  AppState buildTestState({bool offline = false}) {
    final bridge = _FakeBridge();
    final st = AppState(
      apiClient: ApiClient(baseUrl: 'http://127.0.0.1:3001'),
      tunnelBridge: bridge,
    );
    st.loading = false;
    st.offlineMode = offline;
    st.user = UserModel(idUser: 1, idRole: 1, login: 'sergey_client');
    st.subscription = SubscriptionInfoModel(isPremium: true, daysLeft: 365, tariffName: 'Оптимальный (12 месяцев)');
    st.servers = [
      VpnServerModel(
        idServer: 2,
        name: 'DE-Frankfurt-04',
        countryCode: 'DE',
        city: 'Франкфурт #04',
        ipAddress: '185.143.220.14',
        port: 443,
        protocol: 'Custom UDP + VLESS',
        pingMs: 24,
        currentLoad: 27,
        isPremium: 1,
        availableForUser: true,
      ),
      VpnServerModel(
        idServer: 1,
        name: 'NL-Amsterdam-01',
        countryCode: 'NL',
        city: 'Амстердам',
        ipAddress: '91.107.18.42',
        port: 51820,
        protocol: 'Custom UDP',
        pingMs: 34,
        currentLoad: 48,
        isPremium: 0,
        availableForUser: true,
      ),
    ];
    st.selectedServerId = 2;
    st.tariffs = [
      TariffModel(idTariff: 2, name: 'Оптимальный (12 месяцев)', price: 4590, durationDays: 365, devicesLimit: 7, description: 'Макс. скорость', isPopular: 1),
    ];
    return st;
  }

  testWidgets('MOB-UT-01: Protect screen displays Quick Settings banner, KillSwitch and toggles VPN', (tester) async {
    tester.view.physicalSize = const Size(412, 892);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(() => tester.view.resetPhysicalSize());

    final st = buildTestState();
    addTearDown(st.dispose);
    await tester.pumpWidget(SecureNetMobileApp(initialState: st));

    expect(find.text('Шторка быстрых настроек Android'), findsOneWidget);
    expect(find.text('KillSwitch: ON'), findsOneWidget);
    expect(find.text('ПОДКЛЮЧИТЬСЯ'), findsOneWidget);

    await tester.tap(find.byKey(const Key('mobile_vpn_toggle_btn')));
    await tester.pump();

    expect(st.isConnected, isTrue);
    expect(find.text('ПОДКЛЮЧЕНО'), findsOneWidget);
    expect(find.text('АКТИВНО'), findsOneWidget);
    expect(find.text('185.143.220.14'), findsOneWidget);

    await tester.tap(find.byKey(const Key('mobile_vpn_toggle_btn')));
    await tester.pump();
    expect(st.isConnected, isFalse);
    expect(find.text('ПОДКЛЮЧИТЬСЯ'), findsOneWidget);
  });

  testWidgets('MOB-UT-02: Offline SQLite banner appears and Tariffs screen has no example promo hint', (tester) async {
    tester.view.physicalSize = const Size(412, 892);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(() => tester.view.resetPhysicalSize());

    final st = buildTestState(offline: true);
    await tester.pumpWidget(SecureNetMobileApp(initialState: st));

    await tester.tap(find.text('Серверы'));
    await tester.pumpAndSettle();
    expect(find.textContaining('SQLite'), findsOneWidget);
    expect(find.textContaining('DE-Frankfurt-04'), findsOneWidget);

    await tester.tap(find.text('Тарифы'));
    await tester.pumpAndSettle();
    expect(find.textContaining('NSU_STUDENT_2026'), findsNothing);
    expect(find.text('Оплатить тариф'), findsOneWidget);
  });

  test('MOB-UT-03: Offline server serialization roundtrip works without error', () async {
    final bridge = TunnelBridge();
    final srv = [
      VpnServerModel(
        idServer: 3,
        name: 'FI-Helsinki-02',
        countryCode: 'FI',
        city: 'Хельсинки',
        ipAddress: '194.87.105.77',
        port: 443,
        protocol: 'Custom UDP + VLESS',
        pingMs: 19,
        currentLoad: 18,
        isPremium: 1,
        availableForUser: true,
      ),
    ];
    await bridge.saveOfflineServers(srv);
    final loaded = await bridge.loadOfflineServers();
    expect(loaded.length, 1);
    expect(loaded.first.name, 'FI-Helsinki-02');
    expect(loaded.first.pingMs, 19);
  });
}
