import { apiGet, apiPost, apiPatch, apiDelete } from './http';
import type { Tariff, PromoCode, SubscriptionInfo, VpnServer, VpnKey, AdminDashboardStats } from '../types';

export const vpnApi = {
    getTariffs: () => apiGet<Tariff[]>('/vpn/tariffs'),
    createTariff: (data: Partial<Tariff>) => apiPost<Tariff>('/vpn/tariffs', data),
    deleteTariff: (id: number) => apiDelete<{ ok: boolean }>(`/vpn/tariffs/${id}`),

    validatePromo: (code: string, id_tariff?: number) =>
        apiPost<{ valid: boolean; code: string; discount_percent: number; original_price: number | null; final_price: number | null; message?: string }>(
            '/vpn/promocodes/validate',
            { code, id_tariff }
        ),
    getPromocodes: () => apiGet<PromoCode[]>('/vpn/promocodes'),
    createPromocode: (data: Partial<PromoCode>) => apiPost<PromoCode>('/vpn/promocodes', data),
    deletePromocode: (id: number) => apiDelete<{ ok: boolean }>(`/vpn/promocodes/${id}`),

    getMySubscription: () => apiGet<SubscriptionInfo>('/vpn/subscription/my'),
    subscribe: (id_tariff: number, promo_code?: string) =>
        apiPost<{ ok: boolean; subscription: any; payment: any; finalAmount: number; message?: string }>(
            '/vpn/subscribe',
            { id_tariff, promo_code }
        ),

    getServers: () => apiGet<VpnServer[]>('/vpn/servers'),
    createServer: (data: Partial<VpnServer>) => apiPost<VpnServer>('/vpn/servers', data),
    updateServer: (id: number, data: Partial<VpnServer>) => apiPatch<VpnServer>(`/vpn/servers/${id}`, data),
    restartServer: (id: number) => apiPost<VpnServer>(`/vpn/servers/${id}/restart`),
    deleteServer: (id: number) => apiDelete<{ ok: boolean }>(`/vpn/servers/${id}`),

    getMyKeys: () => apiGet<VpnKey[]>('/vpn/keys/my'),
    generateKey: (id_server: number) => apiPost<VpnKey>('/vpn/keys/generate', { id_server }),

    getAdminStats: () => apiGet<AdminDashboardStats>('/vpn/stats/admin'),
};
