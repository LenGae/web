<template>
    <n-config-provider :theme="darkTheme" :theme-overrides="themeOverrides" :locale="ruRU" :date-locale="dateRuRU">
        <n-message-provider>
            <n-dialog-provider>
                <RouterView />
            </n-dialog-provider>
        </n-message-provider>
    </n-config-provider>
</template>

<script setup lang="ts">
import { RouterView } from 'vue-router';
import { NConfigProvider, NMessageProvider, NDialogProvider, darkTheme, ruRU, dateRuRU, type GlobalThemeOverrides } from 'naive-ui';

const themeOverrides: GlobalThemeOverrides = {
    common: {
        primaryColor: '#00E676',
        primaryColorHover: '#33EB91',
        primaryColorPressed: '#00C853',
        primaryColorSuppl: '#00E676',
        infoColor: '#29B6F6',
        infoColorHover: '#4FC3F7',
        bodyColor: '#0b0f14',
        cardColor: '#131b24',
        modalColor: '#131b24',
        popoverColor: '#18222e',
        tableColor: '#131b24',
        borderColor: '#233040',
        textColorBase: '#e6edf3',
    },
    Button: {
        textColorPrimary: '#06120c',
        fontWeight: '600',
    },
    Card: {
        borderRadius: '12px',
        borderColor: '#223042',
    }
};
</script>
