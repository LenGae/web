<template>
    <div class="login-page">
        <n-card class="login-card" :bordered="true">
            <div class="brand-head">
                <div class="brand-badge">S</div>
                <div>
                    <h1>SecureNet VPN</h1>
                    <p>Личный кабинет и панель управления</p>
                </div>
            </div>

            <n-tabs type="segment" animated v-model:value="activeTab">
                <n-tab-pane name="login" tab="Вход">
                    <n-form @submit.prevent="submitLogin">
                        <n-form-item label="Логин">
                            <n-input
                                v-model:value="loginValue"
                                placeholder="Введите логин"
                                @keyup.enter="submitLogin"
                            />
                        </n-form-item>
                        <n-form-item label="Пароль">
                            <n-input
                                v-model:value="password"
                                type="password"
                                show-password-on="click"
                                placeholder="Введите пароль"
                                @keyup.enter="submitLogin"
                            />
                        </n-form-item>
                        <n-alert v-if="error" type="error" style="margin-bottom: 14px">{{ error }}</n-alert>
                        <n-button type="primary" block size="large" :loading="loading" @click="submitLogin">
                            Войти в систему
                        </n-button>
                    </n-form>
                </n-tab-pane>

                <n-tab-pane name="register" tab="Регистрация">
                    <n-form @submit.prevent="submitRegister">
                        <n-form-item label="Логин">
                            <n-input v-model:value="regLogin" placeholder="Минимум 3 символа" />
                        </n-form-item>
                        <n-form-item label="Email (необязательно)">
                            <n-input v-model:value="regEmail" placeholder="user@example.com" />
                        </n-form-item>
                        <n-form-item label="Пароль">
                            <n-input
                                v-model:value="regPassword"
                                type="password"
                                show-password-on="click"
                                placeholder="Минимум 4 символа"
                                @keyup.enter="submitRegister"
                            />
                        </n-form-item>
                        <n-alert v-if="error" type="error" style="margin-bottom: 14px">{{ error }}</n-alert>
                        <n-button type="primary" block size="large" :loading="loading" @click="submitRegister">
                            Создать аккаунт
                        </n-button>
                    </n-form>
                </n-tab-pane>
            </n-tabs>
        </n-card>
    </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { NCard, NTabs, NTabPane, NForm, NFormItem, NInput, NButton, NAlert, useMessage } from 'naive-ui';
import { useAuth } from '../stores/auth';

const activeTab  = ref<'login' | 'register'>('login');
const loginValue = ref('');
const password   = ref('');
const regLogin   = ref('');
const regEmail   = ref('');
const regPassword = ref('');
const error      = ref('');
const loading    = ref(false);

const { login, register, user } = useAuth();
const router  = useRouter();
const message = useMessage();

async function submitLogin() {
    error.value = '';
    if (!loginValue.value.trim() || !password.value) {
        error.value = 'Введите логин и пароль';
        return;
    }
    loading.value = true;
    const res = await login(loginValue.value.trim(), password.value);
    loading.value = false;

    if (res.ok) {
        const target = user.value?.id_role === 3 || user.value?.id_role === 2 ? '/dashboard' : '/user';
        router.push(target);
    } else {
        error.value = (res.data as any)?.message || 'Неверный логин или пароль';
    }
}

async function submitRegister() {
    error.value = '';
    if (regLogin.value.trim().length < 3 || regPassword.value.length < 4) {
        error.value = 'Логин от 3 символов, пароль от 4 символов';
        return;
    }
    loading.value = true;
    const res = await register(regLogin.value.trim(), regPassword.value, regEmail.value.trim() || undefined);
    loading.value = false;

    if (res.ok) {
        message.success('Аккаунт создан');
        router.push('/user');
    } else {
        error.value = (res.data as any)?.message || 'Ошибка регистрации';
    }
}
</script>

<style scoped>
.login-page {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    background: radial-gradient(circle at top right, #12242d, #0b0f14 60%);
}
.login-card {
    width: 100%;
    max-width: 400px;
    border-radius: 14px;
    box-shadow: 0 20px 50px rgba(0, 0, 0, 0.65);
}
.brand-head {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 20px;
}
.brand-badge {
    width: 42px;
    height: 42px;
    border-radius: 10px;
    background: linear-gradient(135deg, #00e676, #29b6f6);
    color: #06120c;
    font-weight: 900;
    font-size: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}
.brand-head h1 {
    font-size: 20px;
    margin: 0;
    font-weight: 700;
}
.brand-head p {
    margin: 2px 0 0;
    font-size: 12px;
    color: #8b9bb0;
}
</style>
