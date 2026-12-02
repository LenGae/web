<template>
    <div>
        <header class="head">
            <h1>{{ title }}</h1>
            <n-button v-if="onCreate" type="primary" @click="showModal = true">
                + Добавить
            </n-button>
        </header>

        <n-spin :show="loading">
            <n-alert v-if="error" type="error" style="margin-bottom: 16px">{{ error }}</n-alert>

            <n-data-table
                v-else-if="items.length"
                :columns="tableColumns"
                :data="items"
                :bordered="false"
                :single-line="false"
                striped
                :pagination="{ pageSize: 10, showSizePicker: true, pageSizes: [10, 20, 50] }"
            />
            <n-empty v-else description="Нет данных" style="margin-top: 40px" />
        </n-spin>

        <EntityFormModal
            v-if="onCreate && formFields.length > 0"
            :visible="showModal"
            :title="`Добавить: ${title}`"
            :fields="formFields"
            :submit-fn="onCreate"
            @close="showModal = false"
            @saved="onCreated"
        />

        <EntityFormModal
            v-if="onUpdate && formFields.length > 0"
            :visible="editModal"
            :title="`Редактировать: ${title}`"
            :fields="formFields"
            :initial-data="editItem"
            :submit-fn="(data) => handleUpdate(data)"
            @close="editModal = false"
            @saved="onCreated"
        />

        <ConfirmDelete ref="deleteModal" />
    </div>
</template>

<script setup lang="ts" generic="T extends Record<string, unknown>">
import { ref, onMounted, h, computed } from 'vue';
import { NButton, NDataTable, NSpin, NAlert, NEmpty, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { ApiResult } from '../types';
import EntityFormModal, { type FormField } from './EntityFormModal.vue';
import ConfirmDelete from './ConfirmDelete.vue';

const props = withDefaults(defineProps<{
    title: string;
    loader: () => Promise<ApiResult<T[]>>;
    deleter?: (id: number | string) => Promise<ApiResult<{ ok: boolean }>>;
    onCreate?: (data: Record<string, unknown>) => Promise<ApiResult<T>>;
    onUpdate?: (id: number | string, data: Record<string, unknown>) => Promise<ApiResult<T>>;
    fields: string[];
    idField: string;
    formFields?: FormField[];
    deletable?: boolean;
    headers?: Record<string, string>;
    renderers?: Record<string, (value: any, row: any) => string>;
    chatEnabled?: boolean;
}>(), {
    formFields: () => [],
    deletable: true,
    headers: () => ({}),
    renderers: () => ({}),
    chatEnabled: false,
});

const emit = defineEmits<{
    (e: 'open-chat', row: any): void;
}>();

const message = useMessage();
const items = ref<any[]>([]);
const loading = ref(true);
const error = ref('');
const showModal = ref(false);
const editModal = ref(false);
const editItem = ref<Record<string, unknown> | null>(null);
const deleteModal = ref<InstanceType<typeof ConfirmDelete> | null>(null);

const tableColumns = computed<DataTableColumns<any>>(() => {
    const cols: DataTableColumns<any> = props.fields.map((field) => ({
        title: props.headers[field] || field,
        key: field,
        ellipsis: { tooltip: true },
        sorter: (a: any, b: any) => {
            const valA = a[field];
            const valB = b[field];
            if (typeof valA === 'number' && typeof valB === 'number') return valA - valB;
            return String(valA).localeCompare(String(valB));
        },
        render: props.renderers[field]
            ? (row: any) => props.renderers[field](row[field], row)
            : undefined
    }));

    if (props.chatEnabled || props.onUpdate || (props.deletable && props.deleter)) {
        cols.push({
            title: 'Действия',
            key: 'actions',
            width: 200,
            align: 'center',
            render(row: any) {
                const buttons = [];
                
                if (props.chatEnabled) {
                    buttons.push(h(NButton, {
                        size: 'small',
                        type: 'info',
                        quaternary: true,
                        style: 'margin-right: 8px; white-space: nowrap;',
                        onClick: () => emit('open-chat', row)
                    }, { default: () => 'Чат' }));
                }

                if (props.onUpdate) {
                    buttons.push(h(NButton, {
                        size: 'small',
                        type: 'primary',
                        quaternary: true,
                        style: 'margin-right: 8px; white-space: nowrap;',
                        onClick: () => {
                            editItem.value = { ...row };
                            editModal.value = true;
                        }
                    }, { default: () => 'Ред.' }));
                }

                if (props.deletable && props.deleter) {
                    buttons.push(h(NButton, {
                        size: 'small',
                        type: 'error',
                        quaternary: true,
                        style: 'white-space: nowrap;',
                        onClick: () => remove(row)
                    }, { default: () => 'Удл.' }));
                }

                return h('div', { style: 'display: flex; justify-content: center; gap: 4px;' }, buttons);
            }
        });
    }

    return cols;
});

async function load() {
    loading.value = true;
    error.value = '';
    const res = await props.loader();
    loading.value = false;

    if (res.ok) {
        items.value = Array.isArray(res.data) ? res.data : [res.data];
    } else {
        error.value = (res.data as { message?: string })?.message || `Ошибка ${res.status}`;
    }
}

function onCreated() {
    load();
    message.success('Успешно сохранено');
}

async function handleUpdate(data: Record<string, unknown>) {
    if (!props.onUpdate || !editItem.value) return { status: 400, ok: false, data: 'Ошибка' };
    const id = editItem.value[props.idField] as number | string;
    return await props.onUpdate(id, data);
}

async function remove(row: any) {
    if (!props.deleter || !deleteModal.value) return;
    const id = row[props.idField];
    if (id === undefined || id === null) return;

    const confirmed = await deleteModal.value.open(id as number | string);
    if (!confirmed) return;

    const res = await props.deleter(id as number | string);
    if (res.ok) {
        message.success('Запись удалена');
        load();
    } else {
        message.error((res.data as { message?: string })?.message || `Ошибка удаления: ${res.status}`);
    }
}

onMounted(load);
</script>

<style scoped>
.head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 20px;
}
.head h1 {
    margin: 0;
    font-size: 24px;
    color: #333;
}
</style>