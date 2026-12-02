<template>
    <EntityList
        title="Пользователи"
        :loader="usersApi.list"
        :deleter="usersApi.remove"
        :on-create="usersApi.create"
        id-field="id_user"
        :fields="['id_user', 'login', 'email', 'id_role']"
        :form-fields="formFields"
        :headers="{ id_user: 'ID', login: 'Логин', email: 'Email', id_role: 'Роль' }"
        :renderers="{ id_role: (value) => roleMap[value] || value }"
    />
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import EntityList from '../components/EntityList.vue';
import { usersApi } from '../api/users';
import { rolesApi } from '../api/roles';
import type { FormField } from '../components/EntityFormModal.vue';

const roleMap = ref<Record<number, string>>({});
const roleOptions = ref<{ label: string; value: number }[]>([]);

const formFields = computed<FormField[]>(() => [
    { name: 'login',    label: 'Логин',  type: 'text',     required: true },
    { name: 'password', label: 'Пароль', type: 'password', required: true },
    { name: 'email',    label: 'Email',  type: 'email' },
    { name: 'id_role',  label: 'Роль',   type: 'select',   required: true, options: roleOptions.value },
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