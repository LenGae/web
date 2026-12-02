<template>
    <EntityList
        title="Рабочие окружения"
        :loader="workEnvironmentsApi.list"
        :deleter="workEnvironmentsApi.remove"
        :on-create="workEnvironmentsApi.create"
        :on-update="(id, data) => workEnvironmentsApi.update(Number(id), data)"
        id-field="id_env"
        :fields="['id_env', 'name', 'id_role']"
        :form-fields="formFields"
        :headers="{ id_env: 'ID', name: 'Название', id_role: 'Роль' }"
        :renderers="{ id_role: (value) => roleMap[value] || value }"
    />
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import EntityList from '../components/EntityList.vue';
import { workEnvironmentsApi } from '../api/workEnvironments';
import { rolesApi } from '../api/roles';
import type { FormField } from '../components/EntityFormModal.vue';

const roleMap = ref<Record<number, string>>({});
const roleOptions = ref<{ label: string; value: number }[]>([]);

const formFields = computed<FormField[]>(() => [
    { name: 'name',    label: 'Название', type: 'text',   required: true },
    { name: 'id_role', label: 'Роль',     type: 'select', required: true, options: roleOptions.value },
]);

onMounted(async () => {
    const res = await rolesApi.list();
    if (res.ok && Array.isArray(res.data)) {
        const map: Record<number, string> = {};
        roleOptions.value = res.data.map((r: any) => {
            map[r.id_role] = r.name;
            return { label: r.name, value: r.id_role };
        });
        roleMap.value = map;
    }
});
</script>