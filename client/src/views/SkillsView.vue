<template>
    <EntityList
        title="Навыки"
        :loader="skillsApi.list"
        :deleter="skillsApi.remove"
        :on-create="skillsApi.create"
        :on-update="(id, data) => skillsApi.update(Number(id), data)"
        id-field="id_skill"
        :fields="['id_skill', 'name', 'id_role']"
        :form-fields="formFields"
        :headers="{ id_skill: 'ID', name: 'Название', id_role: 'Роль' }"
        :renderers="{ id_role: (value) => roleMap[value] || value }"
    />
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import EntityList from '../components/EntityList.vue';
import { skillsApi } from '../api/skills';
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