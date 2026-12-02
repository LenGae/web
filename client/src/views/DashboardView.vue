<template>
    <div>
        <h1>Дашборд</h1>
        <p style="color: #666; margin-bottom: 24px;">Привет, <strong>{{ user?.login }}</strong>! Вот статистика системы.</p>

        <n-grid x-gap="24" y-gap="24" cols="1 800:2">
            <n-gi>
                <n-card title="Статусы тикетов" :bordered="false">
                    <v-chart class="chart" :option="ticketChartOption" autoresize />
                </n-card>
            </n-gi>

            <n-gi>
                <n-card title="Активность платежей" :bordered="false">
                    <v-chart class="chart" :option="paymentChartOption" autoresize />
                </n-card>
            </n-gi>
        </n-grid>

        <n-grid x-gap="24" y-gap="24" cols="1 600:3" style="margin-top: 24px;">
            <n-gi>
                <n-card :bordered="false" class="stat-card">
                    <n-statistic label="Всего тикетов" :value="stats.tickets" />
                </n-card>
            </n-gi>
            <n-gi>
                <n-card :bordered="false" class="stat-card">
                    <n-statistic label="Платежей" :value="stats.payments" />
                </n-card>
            </n-gi>
            <n-gi>
                <n-card :bordered="false" class="stat-card">
                    <n-statistic label="Логов" :value="stats.logs" />
                </n-card>
            </n-gi>
        </n-grid>
    </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { NCard, NGrid, NGi, NStatistic } from 'naive-ui';
import { useAuth } from '../stores/auth';
import VChart from 'vue-echarts';
import { use } from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { PieChart, BarChart } from 'echarts/charts';
import { TitleComponent, TooltipComponent, LegendComponent, GridComponent } from 'echarts/components';
use([CanvasRenderer, PieChart, BarChart, TitleComponent, TooltipComponent, LegendComponent, GridComponent]);

const { user } = useAuth();

const ticketChartOption = ref({
    tooltip: { trigger: 'item' },
    legend: { bottom: '0%' },
    series: [{
        name: 'Тикеты',
        type: 'pie',
        radius: ['40%', '70%'],
        itemStyle: { borderRadius: 10, borderColor: '#fff', borderWidth: 2 },
        data: [
            { value: 4, name: 'Открытые' },
            { value: 2, name: 'В работе' },
            { value: 1, name: 'Закрытые' }
        ]
    }]
});

const paymentChartOption = ref({
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'] },
    yAxis: { type: 'value' },
    series: [{
        data: [120, 200, 150, 80, 70, 110, 130],
        type: 'bar',
        itemStyle: { color: '#3b82f6', borderRadius: [4, 4, 0, 0] }
    }]
});

const stats = ref({ tickets: 7, payments: 12, logs: 45 });

onMounted(async () => {
});
</script>

<style scoped>
.chart {
    height: 300px;
    width: 100%;
}
.stat-card {
    text-align: center;
    box-shadow: 0 1px 3px rgba(0,0,0,0.05);
}
</style>