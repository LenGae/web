<template>
    <EntityList
        title="Логи"
        :loader="logsApi.list"
        :deleter="logsApi.remove"
        :on-create="logsApi.create"
        :on-update="(id, data) => logsApi.update(Number(id), data)"
        id-field="id_log"
        :fields="['id_log', 'id_user', 'event', 'level', 'created_at']"
        :form-fields="formFields"
        :headers="{ 
            id_log: 'ID', 
            id_user: 'Пользователь', 
            event: 'Событие', 
            level: 'Уровень', 
            created_at: 'Дата' 
        }"
        :renderers="{ level: (value) => levelMap[value] || value }"
    />
</template>

<script setup lang="ts">
import { computed } from 'vue';
import EntityList from '../components/EntityList.vue';
import { logsApi } from '../api/logs';
import type { FormField } from '../components/EntityFormModal.vue';

const levelMap: Record<string, string> = {
    'info': 'Инфо',
    'warn': 'Предупреждение',
    'error': 'Ошибка'
};

const formFields = computed<FormField[]>(() => [
    { name: 'event', label: 'Событие', type: 'text', required: true },
    {
        name: 'level',
        label: 'Уровень',
        type: 'select',
        options: [
            { value: 'info',  label: 'Инфо' },
            { value: 'warn',  label: 'Предупреждение' },
            { value: 'error', label: 'Ошибка' },
        ],
    },
]);
</script>