<template>
    <div>
        <h1>Дашборд администратора</h1>
        <p style="color: #8b9bb0; margin-bottom: 20px;">
            Привет, <strong>{{ user?.login }}</strong>! Актуальная сводка по работе VPN-комплекса из базы SQLite.
        </p>

        <n-grid x-gap="16" y-gap="16" cols="1 600:4" style="margin-bottom: 24px;">
            <n-gi>
                <n-card class="stat-card" size="small">
                    <n-statistic label="Активных подписок" :value="stats.activeSubs" />
                </n-card>
            </n-gi>
            <n-gi>
                <n-card class="stat-card" size="small">
                    <n-statistic label="Выручка (оплачено)" :value="`${stats.paidRevenue} ₽`" />
                </n-card>
            </n-gi>
            <n-gi>
                <n-card class="stat-card" size="small">
                    <n-statistic label="Серверов онлайн" :value="stats.activeSrvs" />
                </n-card>
            </n-gi>
            <n-gi>
                <n-card class="stat-card" size="small">
                    <n-statistic label="Открытых тикетов" :value="stats.openTickets" />
                </n-card>
            </n-gi>
        </n-grid>

        <n-grid x-gap="20" y-gap="20" cols="1 800:2">
            <n-gi>
                <n-card title="Статусы тикетов поддержки">
                    <v-chart class="chart" :option="ticketChartOption" autoresize />
                </n-card>
            </n-gi>

            <n-gi>
                <n-card title="Загрузка VPN-серверов (%)">
                    <v-chart class="chart" :option="serverChartOption" autoresize />
                </n-card>
            </n-gi>
        </n-grid>
    </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { NCard, NGrid, NGi, NStatistic } from 'naive-ui';
import { useAuth } from '../stores/auth';
import { vpnApi } from '../api/vpn';
import type { AdminDashboardStats } from '../types';
import VChart from 'vue-echarts';
import { use } from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { PieChart, BarChart } from 'echarts/charts';
import { TitleComponent, TooltipComponent, LegendComponent, GridComponent } from 'echarts/components';

use([CanvasRenderer, PieChart, BarChart, TitleComponent, TooltipComponent, LegendComponent, GridComponent]);

const { user } = useAuth();

const stats = ref<AdminDashboardStats>({
    usersCnt: 0,
    activeSubs: 0,
    activeSrvs: 0,
    openTickets: 0,
    totalTickets: 0,
    totalPayments: 0,
    paidRevenue: 0,
    totalLogs: 0,
    ticketByStatus: [],
    serverLoad: [],
});

const statusLabels: Record<string, string> = {
    open: 'Открыт',
    in_progress: 'В работе',
    closed: 'Закрыт',
    resolved: 'Решён',
};

const ticketChartOption = computed(() => ({
    backgroundColor: 'transparent',
    tooltip: { trigger: 'item' },
    legend: { bottom: '0%', textStyle: { color: '#c9d1d9' } },
    series: [{
        name: 'Тикеты',
        type: 'pie',
        radius: ['42%', '70%'],
        itemStyle: { borderRadius: 6, borderColor: '#131b24', borderWidth: 2 },
        data: stats.value.ticketByStatus.length
            ? stats.value.ticketByStatus.map(s => ({ value: s.value, name: statusLabels[s.status] || s.status }))
            : [{ value: 0, name: 'Нет тикетов' }]
    }]
}));

const serverChartOption = computed(() => ({
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis' },
    grid: { containLabel: true, left: 12, right: 16, top: 20, bottom: 12 },
    xAxis: {
        type: 'category',
        data: stats.value.serverLoad.map(s => s.name),
        axisLabel: { color: '#9cb0c5', interval: 0, rotate: 12 }
    },
    yAxis: {
        type: 'value',
        max: 100,
        axisLabel: { color: '#9cb0c5', formatter: '{value}%' }
    },
    series: [{
        data: stats.value.serverLoad.map(s => s.current_load),
        type: 'bar',
        itemStyle: { color: '#00E676', borderRadius: [4, 4, 0, 0] }
    }]
}));

onMounted(async () => {
    const res = await vpnApi.getAdminStats();
    if (res.ok && res.data) {
        stats.value = res.data;
    }
});
</script>

<style scoped>
.chart {
    height: 300px;
    width: 100%;
}
.stat-card {
    text-align: center;
}
</style>
