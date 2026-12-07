import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../state/app_state.dart';

class TariffsScreen extends StatefulWidget {
  final AppState appState;

  const TariffsScreen({super.key, required this.appState});

  @override
  State<TariffsScreen> createState() => _TariffsScreenState();
}

class _TariffsScreenState extends State<TariffsScreen> {
  final _promoCtrl = TextEditingController();
  bool _busy = false;

  @override
  void dispose() {
    _promoCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final st = widget.appState;
    final tariffs = List.of(st.tariffs);
    tariffs.sort((a, b) => b.isPopular.compareTo(a.isPopular));

    return SafeArea(
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Expanded(
                child: Text(
                  'Тарифы и VLESS',
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontSize: 21, fontWeight: FontWeight.w800),
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: st.subscription.isPremium ? const Color(0xFF0E291C) : const Color(0xFF17222F),
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(color: st.subscription.isPremium ? const Color(0xFF00E676) : const Color(0xFF2D3C4E)),
                ),
                child: Text(
                  st.subscription.isPremium ? 'Активна (${st.subscription.daysLeft} дн.)' : 'Базовый',
                  style: TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w700,
                    color: st.subscription.isPremium ? const Color(0xFF00E676) : const Color(0xFF9BB0C7),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),

          // Блок промокода (без примера в тексте)
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: const Color(0xFF111822),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: const Color(0xFF1E2B3A)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('ПРОМОКОД НА СКИДКУ', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Color(0xFF94A3B8))),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _promoCtrl,
                        decoration: const InputDecoration(
                          hintText: 'Введите промокод',
                          isDense: true,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                      ElevatedButton(
                      onPressed: () async {
                        final messenger = ScaffoldMessenger.of(context);
                        final err = await st.validatePromo(_promoCtrl.text);
                        if (err != null) {
                          messenger.showSnackBar(SnackBar(content: Text(err)));
                        }
                      },
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF182738),
                        foregroundColor: const Color(0xFF38BDF8),
                      ),
                      child: const Text('Применить'),
                    ),
                  ],
                ),
                if (st.appliedPromoCode != null) ...[
                  const SizedBox(height: 8),
                  Text(
                    '✓ Промокод ${st.appliedPromoCode} применен (-${st.appliedDiscount}%)',
                    style: const TextStyle(color: Color(0xFF00E676), fontSize: 12.5, fontWeight: FontWeight.w600),
                  ),
                ],
              ],
            ),
          ),

          const SizedBox(height: 14),

          for (final t in tariffs)
            Container(
              margin: const EdgeInsets.only(bottom: 12),
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: const Color(0xFF111822),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: t.isPopular == 1 ? const Color(0xFF00E676) : const Color(0xFF1E2B3A),
                  width: t.isPopular == 1 ? 1.5 : 1,
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Expanded(
                        child: Text(t.name, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                      ),
                      if (t.isPopular == 1)
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(color: const Color(0xFF00E676), borderRadius: BorderRadius.circular(999)),
                          child: const Text('ВЫГОДНО', style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: Color(0xFF042414))),
                        ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    '${st.appliedDiscount > 0 ? (t.price * (1 - st.appliedDiscount / 100)).round() : t.price} ₽ / ${t.durationDays} дн.',
                    style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: Color(0xFF00E676)),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'До ${t.devicesLimit} устройств · Custom UDP + VLESS',
                    style: const TextStyle(fontSize: 12.5, color: Color(0xFF8B9BB0)),
                  ),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      onPressed: _busy
                          ? null
                          : () async {
                              final messenger = ScaffoldMessenger.of(context);
                              setState(() => _busy = true);
                              final err = await st.subscribe(t);
                              if (mounted) {
                                setState(() => _busy = false);
                                messenger.showSnackBar(
                                  SnackBar(content: Text(err ?? 'Подписка «${t.name}» активирована')),
                                );
                              }
                            },
                      style: ElevatedButton.styleFrom(
                        backgroundColor: t.isPopular == 1 ? const Color(0xFF00E676) : const Color(0xFF1A2533),
                        foregroundColor: t.isPopular == 1 ? const Color(0xFF042414) : Colors.white,
                      ),
                      child: Text(t.isPopular == 1 ? 'Оплатить тариф' : 'Выбрать план'),
                    ),
                  ),
                ],
              ),
            ),

          if (st.keys.isNotEmpty) ...[
            const SizedBox(height: 8),
            const Text('МОИ КЛЮЧИ VLESS', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF94A3B8))),
            const SizedBox(height: 8),
            for (final k in st.keys)
              Container(
                margin: const EdgeInsets.only(bottom: 10),
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: const Color(0xFF0E151D),
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: const Color(0xFF233245)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('${k.serverName} (${k.city}) · ${k.pingMs} ms', style: const TextStyle(fontWeight: FontWeight.w700)),
                    const SizedBox(height: 6),
                    Text(k.vlessUri, style: const TextStyle(fontFamily: 'monospace', fontSize: 11, color: Color(0xFF3FE38F))),
                    const SizedBox(height: 8),
                    OutlinedButton.icon(
                      onPressed: () {
                        Clipboard.setData(ClipboardData(text: k.vlessUri));
                        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Ссылка VLESS скопирована')));
                      },
                      icon: const Icon(Icons.copy, size: 16),
                      label: const Text('Копировать VLESS'),
                    ),
                  ],
                ),
              ),
          ],
        ],
      ),
    );
  }
}
