<template>
    <n-modal :show="visible" @mask-click="$emit('close')">
        <n-card :title="title" style="width: min(500px, 95vw)" :bordered="false">
            <n-form>
                <n-form-item
                    v-for="field in fields"
                    :key="field.name"
                    :label="field.label"
                    :required="field.required"
                >
                    <n-input
                        v-if="field.type === 'text' || field.type === 'email'"
                        v-model:value="formData[field.name]"
                        :placeholder="`Введите ${field.label.toLowerCase()}`"
                    />
                    <n-input
                        v-else-if="field.type === 'password'"
                        v-model:value="formData[field.name]"
                        type="password"
                        :placeholder="`Введите ${field.label.toLowerCase()}`"
                    />
                    <n-input
                        v-else-if="field.type === 'number'"
                        v-model:value="formData[field.name]"
                        type="number"
                        :placeholder="`Введите ${field.label.toLowerCase()}`"
                    />
                    <n-input
                        v-else-if="field.type === 'textarea'"
                        v-model:value="formData[field.name]"
                        type="textarea"
                        :placeholder="`Введите ${field.label.toLowerCase()}`"
                    />
                    <n-select
                        v-else-if="field.type === 'select'"
                        v-model:value="formData[field.name]"
                        :options="field.options || []"
                        :placeholder="`Выберите ${field.label.toLowerCase()}`"
                    />
                </n-form-item>
            </n-form>

            <template #footer>
                <div style="display: flex; justify-content: flex-end; gap: 8px;">
                    <n-button @click="$emit('close')">Отмена</n-button>
                    <n-button type="primary" :loading="saving" @click="handleSubmit">
                        Сохранить
                    </n-button>
                </div>
            </template>
        </n-card>
    </n-modal>
</template>

<script setup lang="ts">
import { ref, watch, onMounted } from 'vue';
import { NModal, NCard, NForm, NFormItem, NInput, NSelect, NButton, useMessage } from 'naive-ui';
import type { ApiResult } from '../types';

export interface FormField {
    name: string;
    label: string;
    type: 'text' | 'password' | 'email' | 'number' | 'textarea' | 'select';
    required?: boolean;
    options?: { label: string; value: any }[];
}

const props = defineProps<{
    visible: boolean;
    title: string;
    fields: FormField[];
    initialData?: Record<string, unknown> | null;
    submitFn: (data: Record<string, unknown>) => Promise<ApiResult<any>>;
}>();

const emit = defineEmits<{
    (e: 'close'): void;
    (e: 'saved'): void;
}>();

const message = useMessage();
const formData = ref<Record<string, any>>({});
const saving = ref(false);

function resetForm() {
    const data: Record<string, any> = {};
    props.fields.forEach(field => {
        data[field.name] = props.initialData?.[field.name] ?? null;
    });
    formData.value = data;
}

watch(() => props.visible, (val) => {
    if (val) resetForm();
});

onMounted(() => {
    if (props.visible) resetForm();
});

async function handleSubmit() {
    for (const field of props.fields) {
        if (field.required && (formData.value[field.name] === null || formData.value[field.name] === '')) {
            message.error(`Поле "${field.label}" обязательно`);
            return;
        }
    }

    saving.value = true;
    const res = await props.submitFn(formData.value);
    saving.value = false;

    if (res.ok) {
        emit('saved');
        emit('close');
    } else {
        message.error((res.data as any)?.message || 'Ошибка сохранения');
    }
}
</script>