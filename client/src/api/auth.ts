import { apiPost, apiDelete } from './http';

export interface LoginData {
    login: string;
    password: string;
}

export interface LoginResponse {
    ok: boolean;
    user: { id: number; login: string };
}

export const authApi = {
    login:  (data: LoginData) => apiPost<LoginResponse>('/auth', data),
    logout: ()                => apiDelete<{ ok: boolean }>('/auth'),
    refresh:()                => apiPost<{ ok: boolean }>('/auth/refresh'),
};