export interface Role {
    id_role: number;
    name: string;
    description: string | null;
}

export interface User {
    id_user: number;
    id_role: number;
    login: string;
    email: string | null;
    phone: string | null;
    age: number | null;
    education: string | null;
    created_at: string;
}

export interface Tariff {
    id_tariff: number;
    name: string;
    price: number;
    duration_days: number;
    devices_limit: number;
    description: string | null;
    is_popular: number;
    is_active: number;
}

export interface PromoCode {
    id_promocode: number;
    code: string;
    discount_percent: number;
    max_uses: number;
    used_count: number;
    valid_until: string;
    is_active: number;
}

export interface SubscriptionRecord {
    id_subscription: number;
    id_user: number;
    id_tariff: number;
    tariff_name: string;
    devices_limit: number;
    duration_days: number;
    start_date: string;
    end_date: string;
    status: string;
}

export interface SubscriptionInfo {
    active: boolean;
    isPremium: boolean;
    daysLeft: number;
    subscription: SubscriptionRecord | null;
}

export interface VpnServer {
    id_server: number;
    name: string;
    country_code: string;
    city: string;
    ip_address: string;
    port: number;
    protocol: string;
    ping_ms: number;
    current_load: number;
    is_premium: number;
    is_active: number;
    available_for_user?: boolean;
}

export interface VpnKey {
    id_key: number;
    id_user: number;
    id_server: number;
    vless_uuid: string;
    vless_uri: string;
    server_name: string;
    country_code: string;
    city: string;
    ping_ms: number;
    created_at: string;
}

export interface AdminDashboardStats {
    usersCnt: number;
    activeSubs: number;
    activeSrvs: number;
    openTickets: number;
    totalTickets: number;
    totalPayments: number;
    paidRevenue: number;
    totalLogs: number;
    ticketByStatus: { status: string; value: number }[];
    serverLoad: { name: string; current_load: number; ping_ms: number }[];
}

export interface SoftwareVersion {
    id_version: number;
    version: string;
    published_by: number;
    created_at: string;
}

export interface Ticket {
    id_ticket: number;
    id_user: number;
    id_specialist: number | null;
    subject: string;
    status: string;
    sla_deadline: string | null;
    created_at: string;
}

export interface Payment {
    id_payment: number;
    id_user: number;
    amount: number;
    status: string;
    paid_at: string;
}

export interface LogEntry {
    id_log: number;
    id_user: number | null;
    event: string;
    level: string;
    created_at: string;
}

export interface ApiResult<T> {
    status: number;
    ok: boolean;
    data: T;
}
