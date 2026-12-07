import { apiGet, apiPost, apiPatch, apiDelete } from './http';
import type { User } from '../types';

export interface UpdateUserData {
    login?: string;
    password?: string;
    email?: string;
    phone?: string;
    age?: number;
    education?: string;
    id_role?: number;
}

export const usersApi = {
    me: () => apiGet<User>('/user'),
    updateMe: (data: UpdateUserData) => apiPatch<User>('/user', data),
    list: () => apiGet<User[]>('/user/all'),
    create: (data: Record<string, unknown>) => apiPost<User>('/user', data),
    update: (id: number | string, data: Partial<User>) => apiPatch<User>(`/user/${id}`, data),
    remove: (id: number | string) => apiDelete<{ ok: boolean }>(`/user/${id}`),
};
