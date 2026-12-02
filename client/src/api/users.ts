import { apiGet, apiPost, apiPatch, apiDelete } from './http';
import type { User } from '../types';

export interface RegisterData {
    login: string;
    password: string;
    email?: string;
    phone?: string;
    age?: number;
    education?: string;
    id_role: number;
}

export interface CreateUserData {
    login: string;
    password: string;
    id_role: number;
    email?: string;
}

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
    list:   () => apiGet<User[]>('/user/all'),
    create: (data: CreateUserData) => apiPost<User>('/user', data),
    register: (data: RegisterData) => apiPost<User>('/user', data),
    update: (id: number, data: Partial<User>) => apiPatch<User>(`/user/${id}`, data),
    remove: (id: number | string) => apiDelete<{ ok: boolean }>(`/user/${id}`),
};