import { ref } from 'vue';
import { apiGet, apiPost, apiDelete } from '../api';

const user  = ref(null);
const ready = ref(false);

export function useAuth() {
    async function login(loginValue, password) {
        const res = await apiPost('/auth', { login: loginValue, password });
        if (res.ok) {
            user.value = res.data.user;
            ready.value = true;
        }
        return res;
    }

    async function logout() {
        await apiDelete('/auth');
        user.value = null;
    }

    async function fetchMe() {
        const res = await apiGet('/user');
        user.value = res.ok ? res.data : null;
        ready.value = true;
    }

    return { user, ready, login, logout, fetchMe };
}