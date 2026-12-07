import 'package:flutter/material.dart';
import '../state/app_state.dart';

class ProtectScreen extends StatelessWidget {
  final AppState appState;

  const ProtectScreen({super.key, required this.appState});

  String _formatDuration(int sec) {
    final h = (sec ~/ 3600).toString().padLeft(2, '0');
    final m = ((sec % 3600) ~/ 60).toString().padLeft(2, '0');
    final s = (sec % 60).toString().padLeft(2, '0');
    return '$h:$m:$s';
  }

  String _formatBytes(int bytes) {
    if (bytes <= 0) return '0.0 МБ';
    final mb = bytes / (1024 * 1024);
    if (mb >= 1024) return '${(mb / 1024).toStringAsFixed(2)} ГБ';
    return '${mb.toStringAsFixed(1)} МБ';
  }

  String _countryName(String code) {
    const map = {'DE': 'Германия', 'FI': 'Финляндия', 'NL': 'Нидерланды', 'US': 'США'};
    return map[code] ?? code;
  }

  @override
  Widget build(BuildContext context) {
    final on = appState.isConnected;
    final srv = appState.selectedServer;
    final green = const Color(0xFF00E676);

    return SafeArea(
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 20),
        children: [
          // Верхний баннер шторки быстрых настроек Android (как на макете 3.4)
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
            decoration: BoxDecoration(
              color: const Color(0xFF111822),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: const Color(0xFF1E2B3A)),
            ),
            child: Row(
              children: [
                Container(
                  width: 30,
                  height: 30,
                  decoration: BoxDecoration(
                    color: on ? green : const Color(0xFF233245),
                    shape: BoxShape.circle,
                  ),
                  child: Icon(Icons.bolt, size: 18, color: on ? const Color(0xFF042414) : const Color(0xFF93C5FD)),
                ),
                const SizedBox(width: 10),
                const Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Шторка быстрых настроек Android', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700)),
                      Text('Плитка SecureNet: туннель в 1 клик', style: TextStyle(fontSize: 11, color: Color(0xFF8B9BB0))),
                    ],
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: on ? green.withValues(alpha: 0.14) : const Color(0xFF17222F),
                    borderRadius: BorderRadius.circular(6),
                    border: Border.all(color: on ? green : const Color(0xFF2B3A4D)),
                  ),
                  child: Text(
                    on ? 'АКТИВНО' : 'ГОТОВО',
                    style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: on ? green : const Color(0xFF9BB0C7)),
                  ),
                ),
              ],
            ),
          ),

          const SizedBox(height: 16),

          // Заголовок + тумблер KillSwitch: ON
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'SecureNet Client',
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: 21, fontWeight: FontWeight.w800),
                    ),
                    Text(
                      'Flutter / Android VpnService',
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: 12, color: Color(0xFF8B9BB0)),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              InkWell(
                onTap: () => appState.toggleKillSwitch(),
                borderRadius: BorderRadius.circular(999),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  decoration: BoxDecoration(
                    color: const Color(0xFF101B28),
                    borderRadius: BorderRadius.circular(999),
                    border: Border.all(color: appState.killSwitch ? const Color(0xFF2563EB) : const Color(0xFF334155)),
                  ),
                  child: Text(
                    'KillSwitch: ${appState.killSwitch ? 'ON' : 'OFF'}',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: appState.killSwitch ? const Color(0xFF38BDF8) : const Color(0xFF94A3B8),
                    ),
                  ),
                ),
              ),
            ],
          ),

          const SizedBox(height: 26),

          // Центральная круглая кнопка подключения с двойным кольцом
          Center(
            child: GestureDetector(
              key: const Key('mobile_vpn_toggle_btn'),
              onTap: () async {
                final err = await appState.toggleVpn();
                if (err != null && context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(err)));
                }
              },
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 220),
                width: 166,
                height: 166,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: const Color(0xFF0E161E),
                  border: Border.all(
                    color: on ? green : const Color(0xFF263547),
                    width: 4,
                  ),
                  boxShadow: on
                      ? [BoxShadow(color: green.withValues(alpha: 0.28), blurRadius: 30, spreadRadius: 2)]
                      : [],
                ),
                child: Container(
                  margin: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    border: Border.all(
                      color: on ? green.withValues(alpha: 0.45) : const Color(0xFF1D2938),
                      width: 2,
                    ),
                  ),
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(
                        on ? Icons.shield : Icons.power_settings_new,
                        size: 40,
                        color: on ? green : const Color(0xFF94A3B8),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        on ? 'ПОДКЛЮЧЕНО' : 'ПОДКЛЮЧИТЬСЯ',
                        style: TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 0.5,
                          color: on ? green : const Color(0xFFE2E8F0),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),

          const SizedBox(height: 18),

          // Виртуальный IP и таймер сессии
          Center(
            child: Column(
              children: [
                Text(
                  on && srv != null ? srv.ipAddress : 'Защита отключена',
                  style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700, color: Color(0xFFF8FAFC)),
                ),
                const SizedBox(height: 4),
                Text(
                  on
                      ? 'Сессия активна: ${_formatDuration(appState.elapsedSeconds)} (${appState.protocol})'
                      : 'Нажмите на щит для запуска туннеля (${appState.protocol})',
                  style: const TextStyle(fontSize: 12.5, color: Color(0xFF8B9BB0)),
                ),
              ],
            ),
          ),

          const SizedBox(height: 22),

          // Карточка выбранной локации (тап открывает список серверов)
          InkWell(
            onTap: () => appState.selectTab(1),
            borderRadius: BorderRadius.circular(12),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
              decoration: BoxDecoration(
                color: const Color(0xFF111822),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: const Color(0xFF1E2B3A)),
              ),
              child: Row(
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
                    decoration: BoxDecoration(
                      color: const Color(0xFF213144),
                      borderRadius: BorderRadius.circular(6),
                    ),
                    child: Text(
                      srv?.countryCode ?? 'NL',
                      style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: Color(0xFF93C5FD)),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          srv != null ? '${_countryName(srv.countryCode)} (${srv.city})' : 'Сервер не выбран',
                          style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w700),
                        ),
                        const Text(
                          'Оптимальный маршрут по пингу',
                          style: TextStyle(fontSize: 11.5, color: Color(0xFF8B9BB0)),
                        ),
                      ],
                    ),
                  ),
                  Container(
                    width: 8,
                    height: 8,
                    decoration: BoxDecoration(color: green, shape: BoxShape.circle),
                  ),
                  const SizedBox(width: 6),
                  Text(
                    srv != null ? '${srv.pingMs} ms' : '—',
                    style: TextStyle(color: green, fontWeight: FontWeight.w700, fontSize: 13),
                  ),
                  const SizedBox(width: 4),
                  const Icon(Icons.chevron_right, color: Color(0xFF8B9BB0)),
                ],
              ),
            ),
          ),

          const SizedBox(height: 14),

          // Две карточки трафика снизу (как на макете 3.4)
          Row(
            children: [
              Expanded(
                child: _TrafficCard(
                  label: 'ВХОДЯЩИЙ ТРАФИК',
                  value: _formatBytes(appState.rxBytes),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: _TrafficCard(
                  label: 'ИСХОДЯЩИЙ ТРАФИК',
                  value: _formatBytes(appState.txBytes),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _TrafficCard extends StatelessWidget {
  final String label;
  final String value;

  const _TrafficCard({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: const Color(0xFF111822),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: const Color(0xFF1E2B3A)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, color: Color(0xFF7F91A8))),
          const SizedBox(height: 6),
          Text(value, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
        ],
      ),
    );
  }
}
