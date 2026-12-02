<template>
    <n-modal
        v-model:show="show"
        preset="dialog"
        type="error"
        title="Подтвердите удаление"
        :content="`Вы уверены, что хотите удалить запись #${itemId}? Это действие необратимо.`"
        positive-text="Удалить"
        negative-text="Отмена"
        @positive-click="onConfirm"
        @negative-click="show = false"
    />
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { NModal } from 'naive-ui';

const show = ref(false);
const itemId = ref<number | string | null>(null);
let resolvePromise: ((value: boolean) => void) | null = null;

function open(id: number | string) {
    itemId.value = id;
    show.value = true;
    return new Promise<boolean>((resolve) => {
        resolvePromise = resolve;
    });
}

function onConfirm() {
    show.value = false;
    if (resolvePromise) resolvePromise(true);
}

import { watch } from 'vue';
watch(show, (val) => {
    if (!val && resolvePromise) {
        resolvePromise(false);
        resolvePromise = null;
    }
});

defineExpose({ open });
</script>