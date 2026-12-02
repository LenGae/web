<template>
    <n-config-provider :theme="theme" :locale="ruRU" :date-locale="dateRuRU">
        <n-message-provider>
            <n-dialog-provider>
                <RouterView />
            </n-dialog-provider>
        </n-message-provider>
    </n-config-provider>
</template>

<script setup lang="ts">
import { RouterView } from 'vue-router';
import { NConfigProvider, NMessageProvider, NDialogProvider, ruRU, dateRuRU } from 'naive-ui';
import { computed } from 'vue';

const theme = computed(() => null); 
</script>