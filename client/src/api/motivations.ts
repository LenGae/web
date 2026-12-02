import { apiGet, apiPost, apiPatch, apiDelete } from './http';
import type { Motivation } from '../types';

export interface CreateMotivationData {
    description: string;
    id_role: number;
}

export const motivationsApi = {
    list:   ()                        => apiGet<Motivation[]>('/motivations'),
    byRole: (id_role: number)         => apiGet<Motivation[]>(`/motivations/role/${id_role}`),
    create: (data: CreateMotivationData) => apiPost<Motivation>('/motivations', data),
    update: (id: number, data: Partial<Motivation>) => apiPatch<Motivation>(`/motivations/${id}`, data),
    remove: (id: number | string)     => apiDelete<{ ok: boolean }>(`/motivations/${id}`),
};