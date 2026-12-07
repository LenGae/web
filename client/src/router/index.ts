import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import { useAuth } from '../stores/auth';

import LoginView from '../views/LoginView.vue';
import DashboardView from '../views/DashboardView.vue';
import ServersView from '../views/ServersView.vue';
import TariffsView from '../views/TariffsView.vue';
import RolesView from '../views/RolesView.vue';
import TicketsView from '../views/TicketsView.vue';
import PaymentsView from '../views/PaymentsView.vue';
import LogsView from '../views/LogsView.vue';
import SoftwareVersionsView from '../views/SoftwareVersionsView.vue';
import UsersView from '../views/UsersView.vue';
import UserDashboardView from '../views/user/UserDashboardView.vue';
import AppLayout from '../components/AppLayout.vue';

const routes: RouteRecordRaw[] = [
    { path: '/login', component: LoginView },
    {
        path: '/',
        component: AppLayout,
        meta: { requiresAuth: true },
        children: [
            { path: '',                  redirect: '/user' },
            { path: 'dashboard',         component: DashboardView,        meta: { staffOnly: true } },
            { path: 'servers',           component: ServersView,          meta: { staffOnly: true } },
            { path: 'tariffs',           component: TariffsView,          meta: { adminOnly: true } },
            { path: 'users',             component: UsersView,            meta: { adminOnly: true } },
            { path: 'roles',             component: RolesView,            meta: { adminOnly: true } },
            { path: 'tickets',           component: TicketsView,          meta: { staffOnly: true } },
            { path: 'payments',          component: PaymentsView,         meta: { adminOnly: true } },
            { path: 'logs',              component: LogsView,             meta: { staffOnly: true } },
            { path: 'software-versions', component: SoftwareVersionsView, meta: { staffOnly: true } },
            { path: 'user',              component: UserDashboardView },
        ],
    },
];

const router = createRouter({
    history: createWebHistory(),
    routes,
});

router.beforeEach(async (to) => {
    const { user, ready, fetchMe } = useAuth();

    if (!ready.value) {
        await fetchMe();
    }

    if (to.meta.requiresAuth && !user.value) {
        return { path: '/login' };
    }
    if (to.path === '/login' && user.value) {
        const isStaff = user.value.id_role === 2 || user.value.id_role === 3;
        return { path: isStaff ? '/dashboard' : '/user' };
    }
    if (to.meta.adminOnly && user.value && user.value.id_role !== 3) {
        return { path: '/user' };
    }
    if (to.meta.staffOnly && user.value && user.value.id_role !== 2 && user.value.id_role !== 3) {
        return { path: '/user' };
    }
});

export default router;
