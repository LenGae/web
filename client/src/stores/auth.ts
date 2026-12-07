import { ref } from 'vue';
import { apiGet, apiPost, apiDelete } from '../api/http';
import { authApi } from '../api/auth';
import type { User } from '../types';

const user  = ref<User | null>(null);
const ready = ref(false);

export function useAuth() {
    async function login(loginValue: string, password: string) {
        const res = await apiPost<{ ok: boolean; user: { id_user: number; id_role: number; login: string } }>(
            '/auth',
            { login: loginValue, password }
        );
        if (res.ok) {
            await fetchMe();
            ready.value = true;
        }
        return res;
    }

    async function register(loginValue: string, password: string, email?: string) {
        const res = await authApi.register({ login: loginValue, password, email });
        if (res.ok) {
            await fetchMe();
            ready.value = true;
        }
        return res;
    }

    async function logout() {
        await apiDelete('/auth');
        user.value = null;
    }

    async function fetchMe() {
        const res = await apiGet<User>('/user');
        user.value = res.ok ? res.data : null;
        ready.value = true;
    }

    return { user, ready, login, register, logout, fetchMe };
}
