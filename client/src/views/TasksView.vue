<template>
    <EntityList
        title="Мои тикеты"
        :loader="ticketsApi.my"
        :deleter="ticketsApi.remove"
        :on-create="ticketsApi.create"
        :on-update="(id, data) => ticketsApi.update(Number(id), data)"
        id-field="id_ticket"
        :fields="['id_ticket', 'subject', 'status', 'id_specialist', 'sla_deadline', 'created_at']"
        :form-fields="formFields"
        :headers="{ 
            id_ticket: 'ID', 
            subject: 'Тема', 
            status: 'Статус', 
            id_specialist: 'Специалист', 
            sla_deadline: 'SLA дедлайн', 
            created_at: 'Создан' 
        }"
        :renderers="{ status: (value) => statusMap[value] || value }"
    />
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import EntityList from '../components/EntityList.vue';
import { ticketsApi } from '../api/tickets';
import type { FormField } from '../components/EntityFormModal.vue';

const statusMap: Record<string, string> = {
    'open': 'Открыт',
    'in_progress': 'В работе',
    'closed': 'Закрыт',
    'resolved': 'Решён'
};

const formFields = computed<FormField[]>(() => [
    { name: 'subject',      label: 'Тема',        type: 'text', required: true },
    { name: 'sla_deadline', label: 'SLA дедлайн', type: 'text' },
    { 
        name: 'status',       
        label: 'Статус',      
        type: 'select',       
        required: true,
        options: [
            { value: 'open', label: 'Открыт' },
            { value: 'in_progress', label: 'В работе' },
            { value: 'closed', label: 'Закрыт' },
            { value: 'resolved', label: 'Решён' }
        ]
    },
]);
</script>