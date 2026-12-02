import { apiGet, apiPost, apiPatch, apiDelete } from './http';
import type { WorkEnvironment } from '../types';

export interface CreateWorkEnvironmentData {
    name: string;
    id_role: number;
}

export const workEnvironmentsApi = {
    list:   ()                           => apiGet<WorkEnvironment[]>('/work-environments'),
    byRole: (id_role: number)            => apiGet<WorkEnvironment[]>(`/work-environments/role/${id_role}`),
    create: (data: CreateWorkEnvironmentData) => apiPost<WorkEnvironment>('/work-environments', data),
    update: (id: number, data: Partial<WorkEnvironment>) => apiPatch<WorkEnvironment>(`/work-environments/${id}`, data),
    remove: (id: number | string)        => apiDelete<{ ok: boolean }>(`/work-environments/${id}`),
};