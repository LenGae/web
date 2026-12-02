<template>
    <div class="login">
        <h1>Вход</h1>
        <input v-model="loginValue" placeholder="Логин" @keyup.enter="submit" />
        <input v-model="password" type="password" placeholder="Пароль" @keyup.enter="submit" />
        <button @click="submit" :disabled="loading">
            {{ loading ? '...' : 'Войти' }}
        </button>
        <p v-if="error" class="error">{{ error }}</p>
    </div>
</template>

<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuth } from '../stores/auth';

const loginValue = ref('');
const password   = ref('');
const error      = ref('');
const loading    = ref(false);

const { login } = useAuth();
const router = useRouter();

async function submit() {
    error.value = '';
    loading.value = true;
    const res = await login(loginValue.value, password.value);
    loading.value = false;

    if (res.ok) {
        router.push('/dashboard');
    } else {
        error.value = res.data?.message || 'Ошибка входа';
    }
}
</script>

<style scoped>
.login {
    max-width: 300px;
    margin: 100px auto;
    display: flex;
    flex-direction: column;
    gap: 12px;
    font-family: system-ui, sans-serif;
}
input, button { padding: 8px 12px; font-size: 16px; }
button { cursor: pointer; }
.error { color: #c00; margin: 0; }
</style>