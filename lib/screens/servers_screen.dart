import 'package:flutter/material.dart';
import '../state/app_state.dart';

class ServersScreen extends StatelessWidget {
  final AppState appState;

  const ServersScreen({super.key, required this.appState});

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 8),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Expanded(
                  child: Text(
                    'Сетевые узлы',
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontSize: 21, fontWeight: FontWeight.w800),
                  ),
                ),
                TextButton.icon(
                  onPressed: () => appState.refreshServerPings(),
                  icon: const Icon(Icons.refresh, size: 18),
                  label: const Text('Пинг'),
                ),
              ],
            ),
          ),
          if (appState.offlineMode)
            Container(
              margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: const Color(0xFF2B2111),
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: const Color(0xFFF59E0B)),
              ),
              child: const Row(
                children: [
                  Icon(Icons.storage, color: Color(0xFFF59E0B), size: 18),
                  SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Оффлайн-режим: список серверов загружен из локальной БД SQLite',
                      style: TextStyle(fontSize: 12, color: Color(0xFFFCD34D)),
                    ),
                  ),
                ],
              ),
            ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () => appState.refreshServerPings(),
              child: appState.servers.isEmpty
                  ? ListView(
                      children: const [
                        SizedBox(height: 80),
                        Center(child: Text('Серверы пока не загружены', style: TextStyle(color: Color(0xFF8B9BB0)))),
                      ],
                    )
                  : ListView.separated(
                      padding: const EdgeInsets.all(16),
                      itemCount: appState.servers.length,
                      separatorBuilder: (_, _) => const SizedBox(height: 10),
                      itemBuilder: (context, idx) {
                        final s = appState.servers[idx];
                        final selected = s.idServer == appState.selectedServerId;
                        return InkWell(
                          onTap: () {
                            if (!s.availableForUser && !appState.offlineMode) {
                              ScaffoldMessenger.of(context).showSnackBar(
                                const SnackBar(content: Text('Для этого узла требуется активная подписка')),
                              );
                              appState.selectTab(2);
                              return;
                            }
                            appState.connectToServer(s);
                          },
                          borderRadius: BorderRadius.circular(12),
                          child: Container(
                            padding: const EdgeInsets.all(14),
                            decoration: BoxDecoration(
                              color: const Color(0xFF111822),
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(
                                color: selected ? const Color(0xFF00E676) : const Color(0xFF1E2B3A),
                                width: selected ? 1.5 : 1,
                              ),
                            ),
                            child: Row(
                              children: [
                                Container(
                                  width: 38,
                                  height: 30,
                                  alignment: Alignment.center,
                                  decoration: BoxDecoration(
                                    color: const Color(0xFF213144),
                                    borderRadius: BorderRadius.circular(6),
                                  ),
                                  child: Text(
                                    s.countryCode,
                                    style: const TextStyle(fontWeight: FontWeight.w800, color: Color(0xFF93C5FD)),
                                  ),
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text('${s.city} (${s.name})', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
                                      const SizedBox(height: 2),
                                      Text(
                                        '${s.protocol} · Загрузка ${s.currentLoad}%',
                                        style: const TextStyle(fontSize: 12, color: Color(0xFF8B9BB0)),
                                      ),
                                    ],
                                  ),
                                ),
                                Column(
                                  crossAxisAlignment: CrossAxisAlignment.end,
                                  children: [
                                    Text(
                                      '${s.pingMs} ms',
                                      style: const TextStyle(color: Color(0xFF00E676), fontWeight: FontWeight.w700),
                                    ),
                                    const SizedBox(height: 2),
                                    Text(
                                      s.isPremium == 1 ? (s.availableForUser ? 'Премиум' : 'Нужен тариф') : 'Базовый',
                                      style: const TextStyle(fontSize: 11, color: Color(0xFF8B9BB0)),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
            ),
          ),
        ],
      ),
    );
  }
}
