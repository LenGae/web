<template>
    <EntityList
        title="Требования к ПО"
        :loader="softwareRequirementsApi.list"
        :deleter="softwareRequirementsApi.remove"
        :on-create="softwareRequirementsApi.create"
        :on-update="(id, data) => softwareRequirementsApi.update(Number(id), data)"
        id-field="id_req"
        :fields="['id_req', 'description', 'id_role']"
        :form-fields="formFields"
        :headers="{ id_req: 'ID', description: 'Описание', id_role: 'Роль' }"
        :renderers="{ id_role: (value) => roleMap[value] || value }"
    />
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import EntityList from '../components/EntityList.vue';
import { softwareRequirementsApi } from '../api/softwareRequirements';
import { rolesApi } from '../api/roles';
import type { FormField } from '../components/EntityFormModal.vue';

const roleMap = ref<Record<number, string>>({});
const roleOptions = ref<{ label: string; value: number }[]>([]);

const formFields = computed<FormField[]>(() => [
    { name: 'description', label: 'Описание', type: 'textarea', required: true },
    { name: 'id_role',     label: 'Роль',     type: 'select',   required: true, options: roleOptions.value },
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