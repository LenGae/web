import { apiPost, apiDelete } from './http';

export interface LoginData {
    login: string;
    password: string;
}

export interface RegisterClientData {
    login: string;
    password: string;
    email?: string;
}

export interface LoginResponse {
    ok: boolean;
    user: { id_user: number; id_role: number; login: string };
}

export const authApi = {
    login:    (data: LoginData) => apiPost<LoginResponse>('/auth', data),
    register: (data: RegisterClientData) => apiPost<LoginResponse>('/auth/register', data),
    logout:   () => apiDelete<{ ok: boolean }>('/auth'),
    refresh:  () => apiPost<{ ok: boolean }>('/auth/refresh'),
};
