<template>
    <EntityList
        title="Роли"
        :loader="rolesApi.list"
        :deleter="rolesApi.remove"
        :on-create="rolesApi.create"
        :on-update="(id, data) => rolesApi.update(Number(id), data)"
        id-field="id_role"
        :fields="['id_role', 'name', 'description']"
        :form-fields="formFields"
        :headers="{ id_role: 'ID', name: 'Название', description: 'Описание' }"
    />
</template>

<script setup lang="ts">
import EntityList from '../components/EntityList.vue';
import { rolesApi } from '../api/roles';
import type { FormField } from '../components/EntityFormModal.vue';

const formFields: FormField[] = [
    { name: 'name',        label: 'Название', type: 'text',     required: true },
    { name: 'description', label: 'Описание', type: 'textarea' },
];
</script>