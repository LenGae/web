<template>
    <n-modal :show="visible" @mask-click="$emit('close')">
        <div class="chat-window">
            <div class="chat-header">
                <div class="chat-title">
                    <span class="chat-dot"></span>
                    <span>Тикет #{{ ticketId }}: {{ ticketSubject }}</span>
                </div>
                <n-button text @click="$emit('close')" style="font-size: 16px;">✕</n-button>
            </div>

            <div class="chat-messages" ref="messagesContainer">
                <n-spin :show="loading">
                    <div class="messages-list">
                        <div v-if="messages.length === 0" class="empty-state">
                            Сообщений пока нет. Напишите первым!
                        </div>
                        <div
                            v-for="msg in messages"
                            :key="msg.id_message"
                            class="message-bubble"
                            :class="{
                                'msg-right': isRightAligned(msg),
                                'msg-left': !isRightAligned(msg),
                                'msg-support': msg.is_support === 1,
                                'msg-client': msg.is_support !== 1
                            }"
                        >
                            <div class="message-header">
                                <span class="sender-name" :class="{ 'sender-support': msg.is_support === 1 }">
                                    {{ getDisplayName(msg) }}
                                </span>
                                <span class="message-time">{{ formatDate(msg.created_at) }}</span>
                            </div>
                            <div class="message-text">{{ msg.text }}</div>
                        </div>
                    </div>
                </n-spin>
            </div>

            <div class="chat-input">
                <n-input
                    v-model:value="newMessage"
                    type="textarea"
                    :placeholder="fromAdmin ? 'Ответ от имени Поддержки...' : 'Напишите сообщение в поддержку...'"
                    :autosize="{ minRows: 2, maxRows: 4 }"
                    @keydown.enter.prevent="sendMessage"
                />
                <div class="chat-send-row">
                    <span class="send-hint">Enter — отправить</span>
                    <n-button
                        type="primary"
                        size="medium"
                        @click="sendMessage"
                        :disabled="!newMessage.trim()"
                        :loading="sending"
                    >
                        Отправить
                    </n-button>
                </div>
            </div>
        </div>
    </n-modal>
</template>

<script setup lang="ts">
import { ref, watch, nextTick } from 'vue';
import { NModal, NButton, NInput, NSpin, useMessage } from 'naive-ui';
import { apiGet, apiPost } from '../api/http';

const props = defineProps<{
    visible: boolean;
    ticketId: number | null;
    ticketSubject: string;
    fromAdmin?: boolean;
}>();

defineEmits<{
    (e: 'close'): void;
}>();

const message = useMessage();
const messages = ref<any[]>([]);
const newMessage = ref('');
const loading = ref(false);
const sending = ref(false);
const messagesContainer = ref<HTMLElement | null>(null);

function getDisplayName(msg: any) {
    if (msg.is_support === 1) {
        return 'Поддержка';
    }
    return msg.user_login || 'Пользователь';
}

function isRightAligned(msg: any) {
    return props.fromAdmin ? msg.is_support === 1 : msg.is_support !== 1;
}

function formatDate(dateStr: string) {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    return date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) + ' · ' + date.toLocaleDateString('ru-RU');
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
        message.error((res.data as any)?.message || 'Ошибка отправки сообщения');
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
    width: min(680px, 95vw);
    height: min(640px, 85vh);
    background: #131b24;
    border: 1px solid #253445;
    border-radius: 12px;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    color: #e6edf3;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.7);
}
.chat-header {
    padding: 14px 18px;
    background: #0f151d;
    border-bottom: 1px solid #223042;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-weight: 600;
}
.chat-title {
    display: flex;
    align-items: center;
    gap: 10px;
}
.chat-dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: #00e676;
}
.chat-messages {
    flex: 1;
    padding: 16px 18px;
    overflow-y: auto;
    background: #0d131a;
}
.messages-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
}
.empty-state {
    text-align: center;
    color: #76879a;
    margin-top: 60px;
}
.message-bubble {
    border-radius: 10px;
    padding: 10px 14px;
    max-width: 78%;
    min-width: 190px;
    width: fit-content;
    border: 1px solid #263547;
}
.msg-left {
    align-self: flex-start;
    border-bottom-left-radius: 3px;
}
.msg-right {
    align-self: flex-end;
    border-bottom-right-radius: 3px;
}
.msg-client {
    background: #142b22;
    border-color: #1f6b47;
}
.msg-support {
    background: #152536;
    border-color: #2986b6;
}
.message-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
    font-size: 12px;
    margin-bottom: 5px;
}
.sender-name {
    font-weight: 700;
    color: #00e676;
}
.sender-name.sender-support {
    color: #29b6f6;
}
.message-time {
    font-size: 11px;
    color: #7d8fa4;
}
.message-text {
    font-size: 14px;
    line-height: 1.4;
    white-space: pre-wrap;
    word-break: break-word;
    color: #edf2f7;
}
.chat-input {
    padding: 12px 16px;
    background: #0f151d;
    border-top: 1px solid #223042;
}
.chat-send-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 10px;
}
.send-hint {
    font-size: 11px;
    color: #6e7f94;
}
</style>
