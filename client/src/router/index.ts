import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import { useAuth } from '../stores/auth';

import LoginView from '../views/LoginView.vue';
import DashboardView from '../views/DashboardView.vue';
import RolesView from '../views/RolesView.vue';
import SkillsView from '../views/SkillsView.vue';
import TasksView from '../views/TasksView.vue';
import TicketsView from '../views/TicketsView.vue';
import PaymentsView from '../views/PaymentsView.vue';
import LogsView from '../views/LogsView.vue';
import SoftwareVersionsView from '../views/SoftwareVersionsView.vue';
import WorkEnvironmentsView from '../views/WorkEnvironmentsView.vue';
import SoftwareRequirementsView from '../views/SoftwareRequirementsView.vue';
import MotivationsView from '../views/MotivationsView.vue';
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
            { path: '',                       redirect: '/dashboard' },
            { path: 'dashboard',              component: DashboardView, meta: { adminOnly: true } },
            { path: 'users',                  component: UsersView, meta: { adminOnly: true } },
            { path: 'roles',                  component: RolesView, meta: { adminOnly: true } },
            { path: 'skills',                 component: SkillsView, meta: { adminOnly: true } },
            { path: 'tasks',                  component: TasksView, meta: { adminOnly: true } },
            { path: 'tickets',                component: TicketsView, meta: { adminOnly: true } },
            { path: 'payments',               component: PaymentsView, meta: { adminOnly: true } },
            { path: 'logs',                   component: LogsView, meta: { adminOnly: true } },
            { path: 'software-versions',      component: SoftwareVersionsView, meta: { adminOnly: true } },
            { path: 'work-environments',      component: WorkEnvironmentsView, meta: { adminOnly: true } },
            { path: 'software-requirements',  component: SoftwareRequirementsView, meta: { adminOnly: true } },
            { path: 'motivations',            component: MotivationsView, meta: { adminOnly: true } },
            { path: 'user',                   component: UserDashboardView },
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
        return { path: user.value.id_role === 3 ? '/dashboard' : '/user' };
    }
    if (to.meta.adminOnly && user.value && user.value.id_role !== 3) {
        return { path: '/user' };
    }
});

export default router;