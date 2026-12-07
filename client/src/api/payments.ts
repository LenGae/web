import { apiGet, apiPost, apiPatch, apiDelete } from './http';

export const paymentsApi = {
    list:   ()                        => apiGet<any[]>('/payments'),
    my:     ()                        => apiGet<any[]>('/payments/my'),
    get:    (id: number)              => apiGet<any>(`/payments/${id}`),
    create: (data: any)               => apiPost<any>('/payments', data),
    update: (id: number, data: any)   => apiPatch<any>(`/payments/${id}/status`, { status: data.status }),
    remove: (id: number | string)     => apiDelete<{ ok: boolean }>(`/payments/${id}`),
};
