<template>
    <div class="layout">
        <aside class="sidebar">
            <div v-if="isClientView" class="brand brand-client">
                <div class="brand-badge">S</div>
                <span>SecureNet Web</span>
            </div>
            <div v-else class="brand">
                <div class="brand-dot"></div>
                <span>SecureNet Admin</span>
            </div>

            <nav v-if="isClientView">
                <RouterLink
                    v-for="item in clientMenu"
                    :key="item.key"
                    :to="{ path: '/user', query: { tab: item.key } }"
                    class="client-link"
                    :class="{ 'client-active': currentClientTab === item.key }"
                >
                    <span class="nav-ico">{{ item.icon }}</span>
                    <span>{{ item.label }}</span>
                </RouterLink>
            </nav>

            <nav v-else-if="isStaff">
                <RouterLink to="/dashboard">Дашборд</RouterLink>
                <RouterLink to="/servers">VPN-серверы</RouterLink>
                <RouterLink to="/tariffs">Тарифы и промокоды</RouterLink>
                <RouterLink to="/tickets">Тикеты поддержки</RouterLink>
                <RouterLink to="/payments">Платежи</RouterLink>
                <RouterLink v-if="isAdmin" to="/users">Пользователи</RouterLink>
                <RouterLink v-if="isAdmin" to="/roles">Роли доступа</RouterLink>
                <RouterLink to="/software-versions">Версии ПО</RouterLink>
                <RouterLink to="/logs">Журнал логов</RouterLink>
            </nav>
        </aside>

        <main class="content">
            <header class="topbar">
                <div class="user-greet">
                    <n-tag size="small" :type="isAdmin ? 'info' : 'success'" round>
                        {{ roleLabel }}
                    </n-tag>
                    <span><strong>{{ user?.login }}</strong></span>
                </div>
                <div class="header-actions">
                    <n-button v-if="isStaff && isClientView" size="small" type="info" secondary @click="goToAdmin">
                        Панель управления
                    </n-button>
                    <n-button v-if="isStaff && !isClientView" size="small" type="primary" secondary @click="goToUser">
                        Вид клиента
                    </n-button>
                    <n-button size="small" secondary @click="logout">Выйти</n-button>
                </div>
            </header>

            <RouterView />
        </main>
    </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink, RouterView, useRouter, useRoute } from 'vue-router';
import { NButton, NTag } from 'naive-ui';
import { useAuth } from '../stores/auth';
import { useCabinetState } from '../stores/cabinet';

const { user, logout: doLogout } = useAuth();
const { keysCount, openTicketsCount } = useCabinetState();
const router = useRouter();
const route = useRoute();

const isAdmin = computed(() => user.value?.id_role === 3);
const isStaff = computed(() => user.value?.id_role === 2 || user.value?.id_role === 3);
const isClientView = computed(() => route.path === '/user');

const validClientTabs = new Set(['overview', 'billing', 'keys', 'servers', 'tickets', 'profile']);
const currentClientTab = computed(() => {
    const q = typeof route.query.tab === 'string' ? route.query.tab : 'billing';
    return validClientTabs.has(q) ? q : 'billing';
});

const clientMenu = computed(() => [
    { key: 'overview', icon: '📊', label: 'Обзор аккаунта' },
    { key: 'billing', icon: '💳', label: 'Тарифы и биллинг' },
    { key: 'keys', icon: '🔑', label: `VLESS Конфиги (${keysCount.value})` },
    { key: 'servers', icon: '🌐', label: 'Сетевые узлы' },
    { key: 'tickets', icon: '💬', label: `Поддержка (${openTicketsCount.value})` },
    { key: 'profile', icon: '👤', label: 'Оплаты и профиль' },
]);

const roleLabel = computed(() => {
    if (user.value?.id_role === 3) return 'Администратор';
    if (user.value?.id_role === 2) return 'Техподдержка';
    return 'Клиент';
});

function goToAdmin() {
    router.push('/dashboard');
}

function goToUser() {
    router.push({ path: '/user', query: { tab: 'billing' } });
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
    background: #0b0f14;
    color: #e6edf3;
}
.sidebar {
    width: 240px;
    background: #0d131a;
    border-right: 1px solid #1a2431;
    padding: 20px 14px;
    flex-shrink: 0;
}
.brand {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 4px 10px 24px;
    font-size: 16px;
    font-weight: 700;
    color: #f0f6fc;
}
.brand-badge {
    width: 28px;
    height: 28px;
    border-radius: 7px;
    background: #00e676;
    color: #052e16;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 800;
    font-size: 15px;
    flex-shrink: 0;
}
.brand-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: #00e676;
    box-shadow: 0 0 10px #00e676;
}
.sidebar nav {
    display: flex;
    flex-direction: column;
    gap: 5px;
}
.sidebar a {
    color: #8b9bb0;
    text-decoration: none;
    padding: 10px 12px;
    border-radius: 8px;
    font-size: 14px;
    display: flex;
    align-items: center;
    gap: 10px;
    transition: background 0.15s, color 0.15s;
}
.sidebar a:hover {
    background: #16202b;
    color: #f0f6fc;
}
.sidebar a.router-link-active:not(.client-link),
.sidebar a.client-active {
    background: #172330;
    color: #f0f6fc;
    font-weight: 600;
    border-left: 3px solid #00e676;
}
.nav-ico {
    font-size: 14px;
    width: 18px;
    text-align: center;
}
.content {
    flex: 1;
    padding: 20px 28px 32px;
    overflow-x: auto;
    min-width: 0;
}
.topbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 12px;
    margin-bottom: 20px;
    padding-bottom: 12px;
    border-bottom: 1px solid #1a2431;
}
.user-greet {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 14px;
}
.header-actions {
    display: flex;
    gap: 8px;
}
@media (max-width: 760px) {
    .layout {
        flex-direction: column;
    }
    .sidebar {
        width: 100%;
        border-right: none;
        border-bottom: 1px solid #1a2431;
        padding: 12px;
    }
    .sidebar nav {
        flex-direction: row;
        flex-wrap: wrap;
        gap: 6px;
    }
    .content {
        padding: 16px;
    }
}
</style>
