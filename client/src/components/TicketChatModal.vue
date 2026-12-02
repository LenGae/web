<template>
    <n-modal :show="visible" @mask-click="$emit('close')">
        <div class="chat-window">
            <div class="chat-header">
                <span>Чат по тикету #{{ ticketId }}: {{ ticketSubject }}</span>
                <n-button text @click="$emit('close')">✕</n-button>
            </div>

            <div class="chat-messages" ref="messagesContainer">
                <n-spin :show="loading">
                    <div v-if="messages.length === 0" class="empty-state">
                        Сообщений пока нет. Напишите первым!
                    </div>
                    <div 
                        v-for="msg in messages" 
                        :key="msg.id_message" 
                        class="message-bubble" 
                        :class="{ 
                            'my-message': msg.id_user === currentUserId,
                            'support-message': msg.is_support === 1 && msg.id_user !== currentUserId
                        }"
                    >
                        <div class="message-header">
                            <strong>{{ getDisplayName(msg) }}</strong>
                            <span class="message-time">{{ formatDate(msg.created_at) }}</span>
                        </div>
                        <div class="message-text">{{ msg.text }}</div>
                    </div>
                </n-spin>
            </div>

            <div class="chat-input">
                <n-input 
                    v-model:value="newMessage" 
                    type="textarea" 
                    placeholder="Напишите сообщение..." 
                    :autosize="{ minRows: 2, maxRows: 4 }"
                    @keydown.enter.prevent="sendMessage"
                />
                <n-button type="primary" style="margin-top: 8px; width: 100%;" @click="sendMessage" :disabled="!newMessage.trim()" :loading="sending">
                    Отправить
                </n-button>
            </div>
        </div>
    </n-modal>
</template>

<script setup lang="ts">
import { ref, watch, nextTick, computed } from 'vue';
import { NModal, NButton, NInput, NSpin, useMessage } from 'naive-ui';
import { useAuth } from '../stores/auth';
import { apiGet, apiPost } from '../api/http';

const props = defineProps<{
    visible: boolean;
    ticketId: number | null;
    ticketSubject: string;
    fromAdmin?: boolean;
}>();

const emit = defineEmits<{
    (e: 'close'): void;
}>();

const { user } = useAuth();
const message = useMessage();
const messages = ref<any[]>([]);
const newMessage = ref('');
const loading = ref(false);
const sending = ref(false);
const messagesContainer = ref<HTMLElement | null>(null);

const currentUserId = computed(() => user.value?.id);

function getDisplayName(msg: any) {
    if (msg.id_user === currentUserId.value) {
        return msg.user_login;
    }
    if (msg.is_support === 1) {
        return 'Техподдержка';
    }
    return msg.user_login;
}

function formatDate(dateStr: string) {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' ' + date.toLocaleDateString();
}

async function loadMessages() {
    if (!props.ticketId) return;
    loading.value = true;
    const res = await apiGet<any[]>(`/messages/${props.ticketId}`);
    loading.value = false;
    if (res.ok) {
        messages.value = res.data;
        scrollToBottom();
    }
}

async function sendMessage() {
    if (!newMessage.value.trim() || !props.ticketId) return;
    
    sending.value = true;
    const res = await apiPost('/messages', {
        id_ticket: props.ticketId,
        text: newMessage.value,
        is_support: props.fromAdmin ? 1 : 0
    });
    sending.value = false;

    if (res.ok) {
        newMessage.value = '';
        await loadMessages();
    } else {
        message.error('Ошибка отправки сообщения');
    }
}

function scrollToBottom() {
    nextTick(() => {
        if (messagesContainer.value) {
            messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight;
        }
    });
}

watch(() => props.visible, (val) => {
    if (val && props.ticketId) {
        loadMessages();
    }
});

watch(() => messages.value.length, () => {
    scrollToBottom();
});
</script>

<style scoped>
.chat-window {
    width: 600px;
    height: 80vh;
    background: #fff;
    border-radius: 8px;
    display: flex;
    flex-direction: column;
    overflow: hidden;
}

.chat-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 16px 20px;
    border-bottom: 1px solid #eee;
    font-weight: 500;
    font-size: 16px;
    flex-shrink: 0;
}

.chat-messages {
    flex: 1;
    overflow-y: auto;
    padding: 16px;
    background: #f9f9f9;
    min-height: 0;
}

.empty-state {
    text-align: center;
    color: #888;
    margin-top: 20px;
}

.message-bubble {
    margin-bottom: 12px;
    padding: 10px;
    border-radius: 8px;
    background: #fff;
    border: 1px solid #eee;
    max-width: 85%;
}

.my-message {
    margin-left: auto;
    background: #e3f2fd;
    border-color: #bbdefb;
}

.support-message {
    background: #fff8e1;
    border-color: #ffe082;
}

.message-header {
    display: flex;
    justify-content: space-between;
    font-size: 12px;
    margin-bottom: 4px;
    color: #666;
}

.message-text {
    font-size: 14px;
    white-space: pre-wrap;
}

.chat-input {
    display: flex;
    flex-direction: column;
    padding: 16px;
    border-top: 1px solid #eee;
    flex-shrink: 0;
}
</style>