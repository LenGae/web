import { apiGet, apiPost, apiPatch, apiDelete } from './http';
import type { Role } from '../types';

export interface CreateRoleData {
    name: string;
    description?: string;
}

export const rolesApi = {
    list:   ()                        => apiGet<Role[]>('/roles'),
    get:    (id: number)              => apiGet<Role>(`/roles/${id}`),
    create: (data: CreateRoleData)    => apiPost<Role>('/roles', data),
    update: (id: number, data: Partial<Role>) => apiPatch<Role>(`/roles/${id}`, data),
    remove: (id: number | string)     => apiDelete<{ ok: boolean }>(`/roles/${id}`),
};