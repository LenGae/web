<template>
    <div>
        <div class="head">
            <h1>Управление VPN-серверами (Узлами связи)</h1>
            <n-button type="primary" @click="showModal = true">+ Добавить сервер</n-button>
        </div>

        <n-spin :show="loading">
            <n-data-table :columns="columns" :data="servers" :bordered="false" striped />
        </n-spin>

        <EntityFormModal
            :visible="showModal"
            title="Добавить новый VPN-узел"
            :fields="formFields"
            :submit-fn="vpnApi.createServer"
            @close="showModal = false"
            @saved="loadServers"
        />
    </div>
</template>

<script setup lang="ts">
import { ref, onMounted, h } from 'vue';
import { NButton, NDataTable, NSpin, NTag, NSpace, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { vpnApi } from '../api/vpn';
import type { VpnServer } from '../types';
import EntityFormModal, { type FormField } from '../components/EntityFormModal.vue';

const message = useMessage();
const servers = ref<VpnServer[]>([]);
const loading = ref(true);
const showModal = ref(false);

const formFields: FormField[] = [
    { name: 'name',         label: 'Название узла', type: 'text',   required: true },
    { name: 'country_code', label: 'Код страны (DE, NL)', type: 'text', required: true },
    { name: 'city',         label: 'Город',         type: 'text',   required: true },
    { name: 'ip_address',   label: 'IP-адрес',      type: 'text',   required: true },
    { name: 'port',         label: 'Порт',          type: 'number' },
    {
        name: 'is_premium',
        label: 'Доступ',
        type: 'select',
        options: [
            { label: 'Премиум (по подписке)', value: 1 },
            { label: 'Бесплатный (базовый)', value: 0 }
        ]
    }
];

async function loadServers() {
    loading.value = true;
    const res = await vpnApi.getServers();
    loading.value = false;
    if (res.ok && Array.isArray(res.data)) servers.value = res.data;
}

async function restartNode(row: VpnServer) {
    const res = await vpnApi.restartServer(row.id_server);
    if (res.ok) {
        message.success(`Служба на узле ${row.name} перезапущена`);
        await loadServers();
    } else {
        message.error((res.data as any)?.message || 'Ошибка перезапуска');
    }
}

async function toggleActive(row: VpnServer) {
    const res = await vpnApi.updateServer(row.id_server, { is_active: row.is_active ? 0 : 1 });
    if (res.ok) {
        message.info(row.is_active ? 'Узел отключен' : 'Узел включен');
        await loadServers();
    }
}

async function removeNode(row: VpnServer) {
    const res = await vpnApi.deleteServer(row.id_server);
    if (res.ok) {
        message.success('Сервер удален');
        await loadServers();
    }
}

const columns: DataTableColumns<VpnServer> = [
    { title: 'ID', key: 'id_server', width: 60 },
    { title: 'Узел', key: 'name' },
    { title: 'Город', key: 'city' },
    { title: 'IP:Порт', key: 'ip_address', render: (r) => `${r.ip_address}:${r.port}` },
    { title: 'Пинг', key: 'ping_ms', render: (r) => `${r.ping_ms} ms` },
    { title: 'Нагрузка', key: 'current_load', render: (r) => `${r.current_load}%` },
    {
        title: 'Статус',
        key: 'is_active',
        render: (r) => h(NTag, { size: 'small', type: r.is_active ? 'success' : 'error' }, { default: () => (r.is_active ? 'Онлайн' : 'Выключен') })
    },
    {
        title: 'Действия',
        key: 'actions',
        width: 260,
        render: (r) => h(NSpace, { size: 'small' }, {
            default: () => [
                h(NButton, { size: 'small', type: 'info', secondary: true, onClick: () => restartNode(r) }, { default: () => 'Перезапуск' }),
                h(NButton, { size: 'small', secondary: true, onClick: () => toggleActive(r) }, { default: () => (r.is_active ? 'Откл' : 'Вкл') }),
                h(NButton, { size: 'small', type: 'error', secondary: true, onClick: () => removeNode(r) }, { default: () => 'Удалить' }),
            ]
        })
    }
];

onMounted(loadServers);
</script>

<style scoped>
.head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 18px;
}
</style>
