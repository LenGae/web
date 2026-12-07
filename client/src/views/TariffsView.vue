<template>
    <div>
        <div class="block-head">
            <h1>Тарифные планы</h1>
            <n-button type="primary" @click="showTariffModal = true">+ Добавить тариф</n-button>
        </div>
        <n-data-table :columns="tariffCols" :data="tariffs" :bordered="false" striped style="margin-bottom: 32px;" />

        <div class="block-head">
            <h2>Промокоды</h2>
            <n-button type="info" @click="showPromoModal = true">+ Добавить промокод</n-button>
        </div>
        <n-data-table :columns="promoCols" :data="promocodes" :bordered="false" striped />

        <EntityFormModal
            :visible="showTariffModal"
            title="Новый тариф"
            :fields="tariffFields"
            :submit-fn="vpnApi.createTariff"
            @close="showTariffModal = false"
            @saved="loadAll"
        />

        <EntityFormModal
            :visible="showPromoModal"
            title="Новый промокод"
            :fields="promoFields"
            :submit-fn="vpnApi.createPromocode"
            @close="showPromoModal = false"
            @saved="loadAll"
        />
    </div>
</template>

<script setup lang="ts">
import { ref, onMounted, h } from 'vue';
import { NButton, NDataTable, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { vpnApi } from '../api/vpn';
import type { Tariff, PromoCode } from '../types';
import EntityFormModal, { type FormField } from '../components/EntityFormModal.vue';

const message = useMessage();
const tariffs = ref<Tariff[]>([]);
const promocodes = ref<PromoCode[]>([]);
const showTariffModal = ref(false);
const showPromoModal = ref(false);

const tariffFields: FormField[] = [
    { name: 'name',          label: 'Название',        type: 'text',   required: true },
    { name: 'price',         label: 'Цена (руб)',      type: 'number', required: true },
    { name: 'duration_days', label: 'Срок (дней)',     type: 'number', required: true },
    { name: 'devices_limit', label: 'Лимит устройств', type: 'number' },
    { name: 'description',   label: 'Описание',        type: 'text' },
];

const promoFields: FormField[] = [
    { name: 'code',             label: 'Код (например SALE20)', type: 'text',   required: true },
    { name: 'discount_percent', label: 'Скидка (%)',            type: 'number', required: true },
    { name: 'max_uses',         label: 'Лимит использований',   type: 'number' },
    { name: 'valid_until',      label: 'Действует до (ГГГГ-ММ-ДД)', type: 'text' },
];

async function loadAll() {
    const [tRes, pRes] = await Promise.all([vpnApi.getTariffs(), vpnApi.getPromocodes()]);
    if (tRes.ok && Array.isArray(tRes.data)) tariffs.value = tRes.data;
    if (pRes.ok && Array.isArray(pRes.data)) promocodes.value = pRes.data;
}

const tariffCols: DataTableColumns<Tariff> = [
    { title: 'ID', key: 'id_tariff', width: 60 },
    { title: 'Название', key: 'name' },
    { title: 'Цена', key: 'price', render: (r) => `${r.price} ₽` },
    { title: 'Срок', key: 'duration_days', render: (r) => `${r.duration_days} дн.` },
    { title: 'Устройств', key: 'devices_limit' },
    {
        title: 'Удалить',
        key: 'del',
        width: 110,
        render: (r) => h(NButton, {
            size: 'small',
            type: 'error',
            secondary: true,
            onClick: async () => {
                await vpnApi.deleteTariff(r.id_tariff);
                message.success('Тариф удален');
                loadAll();
            }
        }, { default: () => 'Удалить' })
    }
];

const promoCols: DataTableColumns<PromoCode> = [
    { title: 'Код', key: 'code' },
    { title: 'Скидка', key: 'discount_percent', render: (r) => `${r.discount_percent}%` },
    { title: 'Активаций', key: 'used_count', render: (r) => `${r.used_count} / ${r.max_uses}` },
    { title: 'Действует до', key: 'valid_until' },
    {
        title: 'Удалить',
        key: 'del',
        width: 110,
        render: (r) => h(NButton, {
            size: 'small',
            type: 'error',
            secondary: true,
            onClick: async () => {
                await vpnApi.deletePromocode(r.id_promocode);
                message.success('Промокод удален');
                loadAll();
            }
        }, { default: () => 'Удалить' })
    }
];

onMounted(loadAll);
</script>

<style scoped>
.block-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 14px;
}
</style>
