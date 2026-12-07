import 'package:flutter/material.dart';
import '../models/models.dart';
import '../state/app_state.dart';

class ProfileScreen extends StatefulWidget {
  final AppState appState;

  const ProfileScreen({super.key, required this.appState});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  Future<void> _openCreateTicketDialog() async {
    final ctrl = TextEditingController();
    final subject = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: const Color(0xFF111822),
        title: const Text('Новое обращение'),
        content: TextField(
          controller: ctrl,
          decoration: const InputDecoration(hintText: 'Опишите проблему'),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Отмена')),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, ctrl.text.trim()),
            child: const Text('Создать'),
          ),
        ],
      ),
    );
    if (subject != null && subject.isNotEmpty) {
      final err = await widget.appState.createTicket(subject);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(err ?? 'Тикет создан')));
      }
    }
  }

  void _openTicketChat(TicketModel ticket) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: const Color(0xFF111822),
      builder: (ctx) => _MobileChatSheet(appState: widget.appState, ticket: ticket),
    );
  }

  @override
  Widget build(BuildContext context) {
    final st = widget.appState;
    return SafeArea(
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const Text('Профиль и поддержка', style: TextStyle(fontSize: 21, fontWeight: FontWeight.w800)),
          const SizedBox(height: 14),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: const Color(0xFF111822),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: const Color(0xFF1E2B3A)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(st.user?.login ?? 'Автономный режим', style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
                const SizedBox(height: 4),
                Text(
                  st.subscription.isPremium
                      ? 'Тариф: ${st.subscription.tariffName ?? 'Премиум'} (осталось ${st.subscription.daysLeft} дн.)'
                      : 'Тариф: Базовый доступ',
                  style: const TextStyle(fontSize: 13, color: Color(0xFF8B9BB0)),
                ),
                const Divider(height: 24, color: Color(0xFF1E2B3A)),
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('Автозащита в открытом Wi-Fi', style: TextStyle(fontSize: 14)),
                  subtitle: const Text('Автозапуск VPN при смене сети на Wi-Fi', style: TextStyle(fontSize: 12, color: Color(0xFF8B9BB0))),
                  value: st.autoWifi,
                  activeThumbColor: const Color(0xFF00E676),
                  onChanged: (v) => st.toggleAutoWifi(v),
                ),
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('KillSwitch', style: TextStyle(fontSize: 14)),
                  subtitle: const Text('Блокировать трафик при обрыве туннеля', style: TextStyle(fontSize: 12, color: Color(0xFF8B9BB0))),
                  value: st.killSwitch,
                  activeThumbColor: const Color(0xFF00E676),
                  onChanged: (_) => st.toggleKillSwitch(),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Expanded(
                child: Text(
                  'ТИКЕТЫ ПОДДЕРЖКИ',
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF94A3B8)),
                ),
              ),
              TextButton.icon(
                onPressed: _openCreateTicketDialog,
                icon: const Icon(Icons.add, size: 18),
                label: const Text('Новый тикет'),
              ),
            ],
          ),
          if (st.tickets.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 12),
              child: Text('Обращений пока нет', style: TextStyle(color: Color(0xFF8B9BB0))),
            )
          else
            for (final t in st.tickets)
              Container(
                margin: const EdgeInsets.only(bottom: 8),
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                decoration: BoxDecoration(
                  color: const Color(0xFF111822),
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: const Color(0xFF1E2B3A)),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('#${t.idTicket}: ${t.subject}', style: const TextStyle(fontWeight: FontWeight.w600)),
                          Text('Статус: ${t.status}', style: const TextStyle(fontSize: 12, color: Color(0xFF8B9BB0))),
                        ],
                      ),
                    ),
                    OutlinedButton(
                      onPressed: () => _openTicketChat(t),
                      child: const Text('Чат'),
                    ),
                  ],
                ),
              ),
          const SizedBox(height: 18),
          OutlinedButton.icon(
            onPressed: () => st.logout(),
            icon: const Icon(Icons.logout, color: Color(0xFFFCA5A5)),
            label: const Text('Выйти из аккаунта', style: TextStyle(color: Color(0xFFFCA5A5))),
          ),
        ],
      ),
    );
  }
}

class _MobileChatSheet extends StatefulWidget {
  final AppState appState;
  final TicketModel ticket;

  const _MobileChatSheet({required this.appState, required this.ticket});

  @override
  State<_MobileChatSheet> createState() => _MobileChatSheetState();
}

class _MobileChatSheetState extends State<_MobileChatSheet> {
  final _ctrl = TextEditingController();
  List<ChatMessageModel> _messages = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final list = await widget.appState.loadTicketMessages(widget.ticket.idTicket);
    if (mounted) {
      setState(() {
        _messages = list;
        _loading = false;
      });
    }
  }

  Future<void> _send() async {
    final txt = _ctrl.text.trim();
    if (txt.isEmpty) return;
    final ok = await widget.appState.sendTicketMessage(widget.ticket.idTicket, txt);
    if (ok) {
      _ctrl.clear();
      await _load();
    }
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.of(context).viewInsets.bottom;
    return Padding(
      padding: EdgeInsets.fromLTRB(16, 16, 16, 16 + bottomInset),
      child: SizedBox(
        height: 440,
        child: Column(
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(
                  child: Text('Тикет #${widget.ticket.idTicket}: ${widget.ticket.subject}', style: const TextStyle(fontWeight: FontWeight.w700)),
                ),
                IconButton(onPressed: () => Navigator.pop(context), icon: const Icon(Icons.close)),
              ],
            ),
            const Divider(color: Color(0xFF1E2B3A)),
            Expanded(
              child: _loading
                  ? const Center(child: CircularProgressIndicator())
                  : ListView.builder(
                      itemCount: _messages.length,
                      itemBuilder: (_, idx) {
                        final m = _messages[idx];
                        final support = m.isSupport;
                        final author = support ? 'Поддержка' : m.userLogin;
                        return Align(
                          alignment: support ? Alignment.centerLeft : Alignment.centerRight,
                          child: Container(
                            margin: const EdgeInsets.symmetric(vertical: 4),
                            padding: const EdgeInsets.all(10),
                            constraints: const BoxConstraints(maxWidth: 270),
                            decoration: BoxDecoration(
                              color: support ? const Color(0xFF141F2E) : const Color(0xFF132A20),
                              borderRadius: BorderRadius.circular(10),
                              border: Border.all(color: support ? const Color(0xFF274060) : const Color(0xFF23533D)),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  author,
                                  style: TextStyle(
                                    fontSize: 11,
                                    fontWeight: FontWeight.w700,
                                    color: support ? const Color(0xFF38BDF8) : const Color(0xFF00E676),
                                  ),
                                ),
                                const SizedBox(height: 3),
                                Text(m.text, style: const TextStyle(fontSize: 13)),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _ctrl,
                    decoration: const InputDecoration(hintText: 'Напишите сообщение...', isDense: true),
                  ),
                ),
                const SizedBox(width: 8),
                ElevatedButton(onPressed: _send, child: const Text('Отправить')),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
