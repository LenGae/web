class UserModel {
  final int idUser;
  final int idRole;
  final String login;
  final String? email;

  UserModel({
    required this.idUser,
    required this.idRole,
    required this.login,
    this.email,
  });

  factory UserModel.fromJson(Map<String, dynamic> json) => UserModel(
        idUser: (json['id_user'] as num?)?.toInt() ?? 0,
        idRole: (json['id_role'] as num?)?.toInt() ?? 1,
        login: (json['login'] as String?) ?? '',
        email: json['email'] as String?,
      );
}

class VpnServerModel {
  final int idServer;
  final String name;
  final String countryCode;
  final String city;
  final String ipAddress;
  final int port;
  final String protocol;
  int pingMs;
  final int currentLoad;
  final int isPremium;
  final bool availableForUser;

  VpnServerModel({
    required this.idServer,
    required this.name,
    required this.countryCode,
    required this.city,
    required this.ipAddress,
    required this.port,
    required this.protocol,
    required this.pingMs,
    required this.currentLoad,
    required this.isPremium,
    required this.availableForUser,
  });

  factory VpnServerModel.fromJson(Map<String, dynamic> json) => VpnServerModel(
        idServer: (json['id_server'] as num?)?.toInt() ?? 0,
        name: (json['name'] as String?) ?? '',
        countryCode: (json['country_code'] as String?) ?? 'NL',
        city: (json['city'] as String?) ?? '',
        ipAddress: (json['ip_address'] as String?) ?? '0.0.0.0',
        port: (json['port'] as num?)?.toInt() ?? 443,
        protocol: (json['protocol'] as String?) ?? 'Custom UDP',
        pingMs: (json['ping_ms'] as num?)?.toInt() ?? 30,
        currentLoad: (json['current_load'] as num?)?.toInt() ?? 20,
        isPremium: (json['is_premium'] as num?)?.toInt() ?? 0,
        availableForUser: json['available_for_user'] == true || json['available_for_user'] == 1,
      );

  Map<String, dynamic> toJson() => {
        'id_server': idServer,
        'name': name,
        'country_code': countryCode,
        'city': city,
        'ip_address': ipAddress,
        'port': port,
        'protocol': protocol,
        'ping_ms': pingMs,
        'current_load': currentLoad,
        'is_premium': isPremium,
        'available_for_user': availableForUser,
      };
}

class TariffModel {
  final int idTariff;
  final String name;
  final num price;
  final int durationDays;
  final int devicesLimit;
  final String description;
  final int isPopular;

  TariffModel({
    required this.idTariff,
    required this.name,
    required this.price,
    required this.durationDays,
    required this.devicesLimit,
    required this.description,
    required this.isPopular,
  });

  factory TariffModel.fromJson(Map<String, dynamic> json) => TariffModel(
        idTariff: (json['id_tariff'] as num?)?.toInt() ?? 0,
        name: (json['name'] as String?) ?? '',
        price: (json['price'] as num?) ?? 0,
        durationDays: (json['duration_days'] as num?)?.toInt() ?? 30,
        devicesLimit: (json['devices_limit'] as num?)?.toInt() ?? 3,
        description: (json['description'] as String?) ?? '',
        isPopular: (json['is_popular'] as num?)?.toInt() ?? 0,
      );
}

class SubscriptionInfoModel {
  final bool isPremium;
  final int daysLeft;
  final String? tariffName;
  final String? endDate;
  final int devicesLimit;

  SubscriptionInfoModel({
    this.isPremium = false,
    this.daysLeft = 0,
    this.tariffName,
    this.endDate,
    this.devicesLimit = 3,
  });

  factory SubscriptionInfoModel.fromJson(Map<String, dynamic> json) {
    final sub = json['subscription'] as Map<String, dynamic>?;
    return SubscriptionInfoModel(
      isPremium: json['isPremium'] == true,
      daysLeft: (json['daysLeft'] as num?)?.toInt() ?? 0,
      tariffName: sub?['tariff_name'] as String?,
      endDate: sub?['end_date'] as String?,
      devicesLimit: (sub?['devices_limit'] as num?)?.toInt() ?? 3,
    );
  }
}

class VpnKeyModel {
  final int idKey;
  final String serverName;
  final String city;
  final int pingMs;
  final String vlessUri;

  VpnKeyModel({
    required this.idKey,
    required this.serverName,
    required this.city,
    required this.pingMs,
    required this.vlessUri,
  });

  factory VpnKeyModel.fromJson(Map<String, dynamic> json) => VpnKeyModel(
        idKey: (json['id_key'] as num?)?.toInt() ?? 0,
        serverName: (json['server_name'] as String?) ?? '',
        city: (json['city'] as String?) ?? '',
        pingMs: (json['ping_ms'] as num?)?.toInt() ?? 0,
        vlessUri: (json['vless_uri'] as String?) ?? '',
      );
}

class TicketModel {
  final int idTicket;
  final String subject;
  final String status;
  final String? slaDeadline;
  final String? createdAt;

  TicketModel({
    required this.idTicket,
    required this.subject,
    required this.status,
    this.slaDeadline,
    this.createdAt,
  });

  factory TicketModel.fromJson(Map<String, dynamic> json) => TicketModel(
        idTicket: (json['id_ticket'] as num?)?.toInt() ?? 0,
        subject: (json['subject'] as String?) ?? '',
        status: (json['status'] as String?) ?? 'open',
        slaDeadline: json['sla_deadline'] as String?,
        createdAt: json['created_at'] as String?,
      );
}

class ChatMessageModel {
  final int idMessage;
  final int idTicket;
  final int idUser;
  final String text;
  final bool isSupport;
  final String userLogin;
  final String createdAt;

  ChatMessageModel({
    required this.idMessage,
    required this.idTicket,
    required this.idUser,
    required this.text,
    required this.isSupport,
    required this.userLogin,
    required this.createdAt,
  });

  factory ChatMessageModel.fromJson(Map<String, dynamic> json) => ChatMessageModel(
        idMessage: (json['id_message'] as num?)?.toInt() ?? 0,
        idTicket: (json['id_ticket'] as num?)?.toInt() ?? 0,
        idUser: (json['id_user'] as num?)?.toInt() ?? 0,
        text: (json['text'] as String?) ?? '',
        isSupport: json['is_support'] == 1 || json['is_support'] == true,
        userLogin: (json['user_login'] as String?) ?? 'Пользователь',
        createdAt: (json['created_at'] as String?) ?? '',
      );
}
