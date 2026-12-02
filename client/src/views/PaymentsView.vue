<template>
    <EntityList
        title="Мои платежи"
        :loader="paymentsApi.my"
        :deleter="paymentsApi.remove"
        :on-create="paymentsApi.create"
        :on-update="(id, data) => paymentsApi.update(Number(id), data)"
        id-field="id_payment"
        :fields="['id_payment', 'amount', 'status', 'paid_at']"
        :form-fields="formFields"
        :headers="{ 
            id_payment: 'ID', 
            amount: 'Сумма', 
            status: 'Статус', 
            paid_at: 'Дата оплаты' 
        }"
        :renderers="{ status: (value) => statusMap[value] || value }"
    />
</template>

<script setup lang="ts">
import { computed } from 'vue';
import EntityList from '../components/EntityList.vue';
import { paymentsApi } from '../api/payments';
import type { FormField } from '../components/EntityFormModal.vue';

const statusMap: Record<string, string> = {
    'pending': 'В ожидании',
    'paid': 'Оплачено',
    'cancelled': 'Отменён',
    'failed': 'Ошибка',
    'refunded': 'Возврат'
};

const formFields = computed<FormField[]>(() => [
    { name: 'amount', label: 'Сумма',  type: 'number', required: true },
    { 
        name: 'status', 
        label: 'Статус', 
        type: 'select',
        options: [
            { value: 'pending', label: 'В ожидании' },
            { value: 'paid', label: 'Оплачено' },
            { value: 'cancelled', label: 'Отменён' }
        ]
    },
]);
</script>