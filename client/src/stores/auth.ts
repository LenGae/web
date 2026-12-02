import { ref } from 'vue';
import { apiGet, apiPost, apiDelete } from '../api';
import type { User } from '../types';

const user  = ref<User | null>(null);
const ready = ref(false);

export function useAuth() {
    async function login(loginValue: string, password: string) {
        const res = await apiPost<{ ok: boolean; user: { id: number; login: string } }>(
            '/auth',
            { login: loginValue, password }
        );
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

    return { user, ready, login, logout, fetchMe };
}