<template>
    <div>
        <header class="head">
            <h1>Личный кабинет</h1>
            <div class="head-actions">
                <n-button v-if="isAdmin" type="info" @click="goToAdmin">
                    В админку
                </n-button>
                <n-button type="primary" @click="showCreateModal = true">
                    + Создать тикет
                </n-button>
            </div>
        </header>

        <p style="color: #666; margin-bottom: 24px;">
            Привет, <strong>{{ user?.login }}</strong>!
        </p>

        <n-grid x-gap="24" y-gap="24" cols="1 600:3" style="margin-bottom: 24px;">
            <n-gi>
                <n-card :bordered="false" class="stat-card">
                    <n-statistic label="Всего тикетов" :value="tickets.length" />
                </n-card>
            </n-gi>
            <n-gi>
                <n-card :bordered="false" class="stat-card">
                    <n-statistic label="Открытых" :value="openTicketsCount" />
                </n-card>
            </n-gi>
            <n-gi>
                <n-card :bordered="false" class="stat-card">
                    <n-statistic label="Платежей" :value="payments.length" />
                </n-card>
            </n-gi>
        </n-grid>

        <n-tabs type="line" animated>
            <n-tab-pane name="tickets" tab="Мои тикеты">
                <n-spin :show="loadingTickets">
                    <n-data-table
                        v-if="tickets.length"
                        :columns="ticketColumns"
                        :data="tickets"
                        :bordered="false"
                        :single-line="false"
                        striped
                        :pagination="{ pageSize: 10, showSizePicker: true, pageSizes: [10, 20, 50] }"
                    />
                    <n-empty v-else description="У вас пока нет тикетов" style="margin-top: 40px" />
                </n-spin>
            </n-tab-pane>

            <n-tab-pane name="payments" tab="Мои платежи">
                <n-spin :show="loadingPayments">
                    <n-data-table
                        v-if="payments.length"
                        :columns="paymentColumns"
                        :data="payments"
                        :bordered="false"
                        :single-line="false"
                        striped
                        :pagination="{ pageSize: 10, showSizePicker: true, pageSizes: [10, 20, 50] }"
                    />
                    <n-empty v-else description="У вас пока нет платежей" style="margin-top: 40px" />
                </n-spin>
            </n-tab-pane>
        </n-tabs>

        <EntityFormModal
            :visible="showCreateModal"
            title="Создать новый тикет"
            :fields="ticketFormFields"
            :submit-fn="createTicket"
            @close="showCreateModal = false"
            @saved="onTicketSaved"
        />

        <TicketChatModal
            :visible="chatVisible"
            :ticket-id="selectedTicketId"
            :ticket-subject="selectedTicketSubject"
            :from-admin="false"
            @close="chatVisible = false"
        />
    </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, h } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NGrid, NGi, NStatistic, NTabs, NTabPane, NSpin, NDataTable, NEmpty, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useAuth } from '../../stores/auth';
import { ticketsApi } from '../../api/tickets';
import { paymentsApi } from '../../api/payments';
import EntityFormModal, { type FormField } from '../../components/EntityFormModal.vue';
import TicketChatModal from '../../components/TicketChatModal.vue';

const router = useRouter();
const { user } = useAuth();
const message = useMessage();

const isAdmin = computed(() => user.value?.id_role === 3);

function goToAdmin() {
    router.push('/dashboard');
}

const tickets = ref<any[]>([]);
const payments = ref<any[]>([]);
const loadingTickets = ref(true);
const loadingPayments = ref(true);

const openTicketsCount = computed(() =>
    tickets.value.filter(t => t.status === 'open').length
);

const showCreateModal = ref(false);
const chatVisible = ref(false);
const selectedTicketId = ref<number | null>(null);
const selectedTicketSubject = ref('');

const ticketFormFields: FormField[] = [
    { name: 'subject', label: 'Тема', type: 'text', required: true },
];

async function createTicket(data: Record<string, unknown>) {
    return await ticketsApi.create(data);
}

async function loadTickets() {
    loadingTickets.value = true;
    const res = await ticketsApi.my();
    loadingTickets.value = false;
    if (res.ok) tickets.value = Array.isArray(res.data) ? res.data : [];
}

async function loadPayments() {
    loadingPayments.value = true;
    const res = await paymentsApi.my();
    loadingPayments.value = false;
    if (res.ok) payments.value = Array.isArray(res.data) ? res.data : [];
}

function onTicketSaved() {
    showCreateModal.value = false;
    loadTickets();
    message.success('Тикет успешно создан');
}

function openChat(row: any) {
    selectedTicketId.value = row.id_ticket;
    selectedTicketSubject.value = row.subject;
    chatVisible.value = true;
}

const ticketStatusMap: Record<string, string> = {
    'open': 'Открыт',
    'in_progress': 'В работе',
    'closed': 'Закрыт',
    'resolved': 'Решён'
};

const paymentStatusMap: Record<string, string> = {
    'pending': 'В ожидании',
    'paid': 'Оплачено',
    'cancelled': 'Отменён',
    'failed': 'Ошибка'
};

const ticketColumns = computed<DataTableColumns<any>>(() => [
    { title: 'Тема', key: 'subject', ellipsis: { tooltip: true } },
    { 
        title: 'Статус', 
        key: 'status',
        render: (row: any) => ticketStatusMap[row.status] || row.status
    },
    { title: 'SLA дедлайн', key: 'sla_deadline' },
    { title: 'Создан', key: 'created_at' },
    {
        title: 'Действия',
        key: 'actions',
        width: 100,
        align: 'center',
        render(row: any) {
            return h(NButton, {
                size: 'small',
                type: 'info',
                quaternary: true,
                onClick: () => openChat(row)
            }, { default: () => 'Чат' });
        }
    }
]);

const paymentColumns: DataTableColumns<any> = [
    { title: 'Сумма', key: 'amount' },
    { 
        title: 'Статус', 
        key: 'status',
        render: (row: any) => paymentStatusMap[row.status] || row.status
    },
    { title: 'Дата оплаты', key: 'paid_at' },
];

onMounted(() => {
    loadTickets();
    loadPayments();
});
</script>

<style scoped>
.head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 20px;
}
.head h1 {
    margin: 0;
    font-size: 24px;
    color: #333;
}
.head-actions {
    display: flex;
    gap: 8px;
}
.stat-card {
    text-align: center;
    box-shadow: 0 1px 3px rgba(0,0,0,0.05);
}
</style>