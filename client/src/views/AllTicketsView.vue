<template>
    <EntityList
        title="Все тикеты"
        :loader="ticketsApi.list"
        :deleter="ticketsApi.remove"
        :on-update="(id, data) => ticketsApi.update(Number(id), data)"
        id-field="id_ticket"
        :fields="['id_ticket', 'id_user', 'subject', 'status', 'id_specialist', 'created_at']"
        :form-fields="formFields"
        :headers="{ 
            id_ticket: 'ID', 
            id_user: 'Клиент', 
            subject: 'Тема', 
            status: 'Статус', 
            id_specialist: 'Специалист', 
            created_at: 'Создан' 
        }"
        :renderers="{ status: (value) => statusMap[value] || value }"
    />
</template>

<script setup lang="ts">
import { computed } from 'vue';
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
    { name: 'subject',      label: 'Тема',        type: 'text' },
    { 
        name: 'status',       
        label: 'Статус',      
        type: 'select',       
        options: [
            { value: 'open', label: 'Открыт' },
            { value: 'in_progress', label: 'В работе' },
            { value: 'closed', label: 'Закрыт' },
            { value: 'resolved', label: 'Решён' }
        ]
    },
    { name: 'id_specialist', label: 'Специалист', type: 'number' },
]);
</script>