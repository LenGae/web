<template>
    <EntityList
        title="Версии ПО"
        :loader="softwareVersionsApi.list"
        :deleter="softwareVersionsApi.remove"
        :on-create="softwareVersionsApi.create"
        :on-update="(id, data) => softwareVersionsApi.update(Number(id), data)"
        id-field="id_version"
        :fields="['id_version', 'version', 'published_by', 'created_at']"
        :form-fields="formFields"
        :headers="{ 
            id_version: 'ID', 
            version: 'Версия', 
            published_by: 'Кем опубликовано', 
            created_at: 'Дата создания' 
        }"
    />
</template>

<script setup lang="ts">
import EntityList from '../components/EntityList.vue';
import { softwareVersionsApi } from '../api/softwareVersions';
import type { FormField } from '../components/EntityFormModal.vue';

const formFields: FormField[] = [
    { name: 'version', label: 'Версия', type: 'text', required: true },
];
</script>