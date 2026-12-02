<template>
    <div class="layout">
        <aside class="sidebar">
            <h2>{{ isAdmin ? 'Admin' : 'Кабинет' }}</h2>
            <nav>
                <template v-if="isAdmin">
                    <RouterLink to="/dashboard">Дашборд</RouterLink>
                    <RouterLink to="/users">Пользователи</RouterLink>
                    <RouterLink to="/roles">Роли</RouterLink>
                    <RouterLink to="/skills">Навыки</RouterLink>
                    <RouterLink to="/tasks">Задачи</RouterLink>
                    <RouterLink to="/tickets">Тикеты</RouterLink>
                    <RouterLink to="/payments">Платежи</RouterLink>
                    <RouterLink to="/logs">Логи</RouterLink>
                    <RouterLink to="/software-versions">Версии ПО</RouterLink>
                    <RouterLink to="/work-environments">Рабочие окружения</RouterLink>
                    <RouterLink to="/software-requirements">Требования</RouterLink>
                    <RouterLink to="/motivations">Мотивации</RouterLink>
                </template>
                <template v-else>
                    <RouterLink to="/user">Личный кабинет</RouterLink>
                </template>
            </nav>
        </aside>

        <main class="content">
            <header>
                <span>Привет, {{ user?.login }}</span>
                <div class="header-actions">
                    <button v-if="isAdmin && route.path === '/user'" @click="goToAdmin" class="admin-btn">
                        В админку
                    </button>
                    <button v-if="isAdmin && route.path !== '/user'" @click="goToUser" class="admin-btn">
                        В личный кабинет
                    </button>
                    <button @click="logout">Выйти</button>
                </div>
            </header>

            <RouterView />
        </main>
    </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink, RouterView, useRouter, useRoute } from 'vue-router';
import { useAuth } from '../stores/auth';

const { user, logout: doLogout } = useAuth();
const router = useRouter();
const route = useRoute();

const isAdmin = computed(() => user.value?.id_role === 3);

function goToAdmin() {
    router.push('/dashboard');
}

function goToUser() {
    router.push('/user');
}

async function logout() {
    await doLogout();
    router.push('/login');
}
</script>

<style scoped>
.layout {
    display: flex;
    min-height: 100vh;
    font-family: system-ui, -apple-system, sans-serif;
    background: #f8fafc;
}
.sidebar {
    width: 240px;
    background: #1e293b;
    color: #cbd5e1;
    padding: 20px 12px;
    flex-shrink: 0;
}
.sidebar h2 {
    color: #fff;
    margin: 0 0 20px 8px;
    font-size: 20px;
}
.sidebar nav {
    display: flex;
    flex-direction: column;
    gap: 2px;
}
.sidebar a {
    color: #cbd5e1;
    text-decoration: none;
    padding: 9px 12px;
    border-radius: 6px;
    font-size: 14px;
    transition: background 0.15s;
}
.sidebar a:hover {
    background: #334155;
    color: #fff;
}
.sidebar a.router-link-active {
    background: #3b82f6;
    color: #fff;
}

.content {
    flex: 1;
    padding: 24px 32px;
    overflow-x: auto;
}
header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 24px;
    padding-bottom: 16px;
    border-bottom: 1px solid #e5e7eb;
}
header span {
    font-size: 14px;
    color: #6b7280;
}
header button {
    padding: 8px 16px;
    border: 1px solid #d1d5db;
    background: #fff;
    border-radius: 6px;
    cursor: pointer;
    font-size: 14px;
}
header button:hover {
    background: #f9fafb;
}
</style>