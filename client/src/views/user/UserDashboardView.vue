<template>
    <div class="cabinet">
        <!-- Заголовок текущей секции и статус-бейдж подписки -->
        <div class="cabinet-header">
            <div>
                <h1 class="page-title">{{ sectionMeta.title }}</h1>
                <p class="page-sub">{{ sectionMeta.subtitle }}</p>
            </div>
            <div class="status-pill" :class="{ 'status-active': subInfo.isPremium }">
                <span class="pill-dot"></span>
                <span v-if="subInfo.isPremium && subInfo.subscription">
                    ПОДПИСКА ДО {{ formatDateShort(subInfo.subscription.end_date) }}
                </span>
                <span v-else>БАЗОВЫЙ ДОСТУП</span>
            </div>
        </div>

        <!-- 1. ОБЗОР АККАУНТА -->
        <section v-if="activeTab === 'overview'">
            <div class="overview-banner">
                <div>
                    <div class="banner-label">
                        {{ subInfo.isPremium ? 'ПРЕМИУМ-ДОСТУП АКТИВЕН' : 'ТАРИФ НЕ ПОДКЛЮЧЕН' }}
                    </div>
                    <h2 class="banner-title">
                        {{ subInfo.isPremium ? subInfo.subscription?.tariff_name : 'Подключите подписку SecureNet VPN' }}
                    </h2>
                    <p class="banner-sub" v-if="subInfo.isPremium && subInfo.subscription">
                        Действует до <strong>{{ formatDateShort(subInfo.subscription.end_date) }}</strong> ·
                        до {{ subInfo.subscription.devices_limit }} устройств · протоколы Custom UDP и VLESS / Reality
                    </p>
                    <p class="banner-sub" v-else>
                        После выбора тарифа откроются все локации (Германия, Финляндия, США) и экспорт конфигураций VLESS / QR.
                    </p>
                </div>
                <div class="banner-actions">
                    <n-button type="primary" @click="setTab('billing')">
                        {{ subInfo.isPremium ? 'Продлить подписку' : 'Выбрать тариф' }}
                    </n-button>
                    <n-button type="info" secondary @click="showCreateTicketModal = true">
                        + Тикет в поддержку
                    </n-button>
                </div>
            </div>

            <div class="metrics-grid">
                <div class="metric-card">
                    <span class="metric-label">Осталось дней</span>
                    <span class="metric-val">{{ subInfo.daysLeft }}</span>
                </div>
                <div class="metric-card">
                    <span class="metric-label">Доступно серверов</span>
                    <span class="metric-val">{{ availableServersCount }}</span>
                </div>
                <div class="metric-card">
                    <span class="metric-label">Мои VLESS-ключи</span>
                    <span class="metric-val">{{ keys.length }}</span>
                </div>
                <div class="metric-card">
                    <span class="metric-label">Открытых тикетов</span>
                    <span class="metric-val">{{ openTicketsCount }}</span>
                </div>
            </div>

            <div class="billing-bottom" style="margin-top: 20px;">
                <div class="panel-card">
                    <div class="panel-head-row">
                        <span class="panel-kicker">БЫСТРЫЙ ЭКСПОРТ VLESS</span>
                        <n-button text type="primary" @click="setTab('keys')">Все ключи →</n-button>
                    </div>
                    <div v-if="primaryKey" class="export-inner">
                        <img v-if="qrMap[primaryKey.id_key]" :src="qrMap[primaryKey.id_key]" alt="QR-код VLESS" class="qr-img" />
                        <div class="export-right">
                            <div class="uri-text">{{ primaryKey.vless_uri }}</div>
                            <n-button size="small" secondary @click="copyUri(primaryKey.vless_uri)">
                                Копировать ключ
                            </n-button>
                        </div>
                    </div>
                    <div v-else class="panel-empty">
                        <span>Ключи VLESS появятся здесь после активации подписки.</span>
                        <n-button size="small" type="primary" secondary @click="setTab('billing')">Перейти к тарифам</n-button>
                    </div>
                </div>

                <div class="panel-card">
                    <div class="panel-head-row">
                        <span class="panel-kicker">ПОДДЕРЖКА И СЕРВЕРЫ</span>
                        <n-button text type="info" @click="setTab('tickets')">Открыть тикеты →</n-button>
                    </div>
                    <p class="panel-hint">
                        Открыто обращений: <strong>{{ openTicketsCount }}</strong>. Доступно серверов: <strong>{{ availableServersCount }}</strong> из {{ servers.length }}.
                    </p>
                    <div class="overview-quick-btns">
                        <n-button size="small" secondary @click="setTab('servers')">Сетевые узлы</n-button>
                        <n-button size="small" type="info" secondary @click="setTab('tickets')">Чат с поддержкой</n-button>
                    </div>
                </div>
            </div>
        </section>

        <!-- 2. ТАРИФЫ И БИЛЛИНГ (экран W-BILLING / W-VLESS по макету 3.4) -->
        <section v-else-if="activeTab === 'billing'">
            <div class="section-kicker">ДОСТУПНЫЕ ТАРИФНЫЕ ПЛАНЫ</div>

            <div class="tariffs-grid">
                <div
                    v-for="t in orderedTariffs"
                    :key="t.id_tariff"
                    class="tariff-card"
                    :class="{ 'tariff-featured': t.is_popular === 1 }"
                >
                    <div v-if="t.is_popular === 1" class="popular-badge">ВЫГОДНО -35%</div>

                    <div>
                        <div class="tariff-title">{{ t.name }}</div>
                        <div class="tariff-price-row">
                            <span v-if="appliedPromo" class="old-price">{{ formatPrice(t.price) }} ₽</span>
                            <span class="cur-price">{{ formatPrice(calcPrice(t.price)) }} ₽</span>
                            <span class="per-text">/ {{ formatDurationUnit(t.duration_days) }}</span>
                        </div>

                        <ul class="tariff-features">
                            <li>Все {{ servers.length || 4 }} локации · Custom UDP / VLESS</li>
                            <li>До {{ t.devices_limit }} устройств одновременно</li>
                            <li>{{ t.is_popular === 1 ? 'Макс. приоритет · Поддержка 24/7' : t.description }}</li>
                        </ul>
                    </div>

                    <button
                        class="plan-btn"
                        :class="t.is_popular === 1 ? 'plan-btn-primary' : 'plan-btn-secondary'"
                        :disabled="subscribingId === t.id_tariff"
                        @click="buySubscription(t)"
                    >
                        <span v-if="subscribingId === t.id_tariff">Подключение...</span>
                        <span v-else>{{ t.is_popular === 1 ? 'Оплатить тариф' : 'Выбрать план' }}</span>
                    </button>
                </div>
            </div>

            <div class="billing-bottom">
                <!-- Левый блок: Экспорт ручной конфигурации VLESS и QR -->
                <div class="panel-card">
                    <div class="panel-head-row">
                        <span class="panel-kicker">ЭКСПОРТ РУЧНОЙ КОНФИГУРАЦИИ (VLESS / QR)</span>
                        <n-button v-if="subInfo.isPremium" text size="small" type="primary" @click="setTab('keys')">
                            Все конфиги ({{ keys.length }})
                        </n-button>
                    </div>

                    <div v-if="primaryKey" class="export-inner">
                        <img
                            v-if="qrMap[primaryKey.id_key]"
                            :src="qrMap[primaryKey.id_key]"
                            alt="QR-код VLESS"
                            class="qr-img"
                        />
                        <div class="export-right">
                            <div class="export-server-tag">
                                {{ primaryKey.server_name }} · {{ primaryKey.ping_ms }} ms
                            </div>
                            <div class="uri-text">{{ primaryKey.vless_uri }}</div>
                            <div class="export-actions">
                                <n-button size="small" secondary @click="copyUri(primaryKey.vless_uri)">
                                    Копировать ключ
                                </n-button>
                                <n-button
                                    v-if="subInfo.isPremium"
                                    size="small"
                                    type="primary"
                                    secondary
                                    :loading="generatingKey"
                                    @click="handleGenerateKey"
                                >
                                    Обновить ключ
                                </n-button>
                            </div>
                        </div>
                    </div>

                    <div v-else-if="subInfo.isPremium" class="panel-empty">
                        <div class="gen-row" style="width: 100%;">
                            <n-select
                                v-model:value="selectedServerId"
                                :options="serverSelectOptions"
                                placeholder="Выберите сервер"
                                style="flex: 1; min-width: 180px;"
                            />
                            <n-button type="primary" :loading="generatingKey" @click="handleGenerateKey">
                                Сгенерировать VLESS-ключ
                            </n-button>
                        </div>
                    </div>

                    <div v-else class="panel-empty">
                        <span>После выбора тарифа здесь сразу появится ваш VLESS URI и QR-код для импорта в клиент.</span>
                    </div>
                </div>

                <!-- Правый блок: Активация промокода -->
                <div class="panel-card promo-panel">
                    <span class="panel-kicker">АКТИВАЦИЯ ПРОМОКОДА</span>
                    <div class="promo-stack">
                        <n-input
                            v-model:value="promoInput"
                            placeholder="Введите промокод"
                            clearable
                            @keyup.enter="applyPromo"
                        />
                        <n-button
                            type="info"
                            secondary
                            block
                            :loading="checkingPromo"
                            @click="applyPromo"
                        >
                            Применить
                        </n-button>
                    </div>
                    <div v-if="appliedPromo" class="promo-ok">
                        ✓ Промокод применен (-{{ appliedPromo.discount_percent }}%)
                    </div>
                </div>
            </div>
        </section>

        <!-- 3. VLESS КОНФИГИ И QR -->
        <section v-else-if="activeTab === 'keys'">
            <n-alert v-if="!subInfo.isPremium" type="warning" style="margin-bottom: 16px;">
                Выпуск дополнительных VLESS-конфигураций доступен после оплаты тарифа в разделе «Тарифы и биллинг».
            </n-alert>

            <div v-else class="panel-card" style="margin-bottom: 18px;">
                <div class="panel-kicker" style="margin-bottom: 12px;">ВЫПУСК КОНФИГУРАЦИИ VLESS / REALITY</div>
                <div class="gen-row">
                    <n-select
                        v-model:value="selectedServerId"
                        :options="serverSelectOptions"
                        placeholder="Выберите локацию сервера"
                        style="max-width: 360px;"
                    />
                    <n-button type="primary" :loading="generatingKey" @click="handleGenerateKey">
                        Сгенерировать VLESS-ключ
                    </n-button>
                </div>
            </div>

            <n-grid v-if="keys.length" x-gap="16" y-gap="16" cols="1 760:2">
                <n-gi v-for="k in keys" :key="k.id_key">
                    <div class="panel-card key-list-card">
                        <div class="panel-head-row" style="margin-bottom: 12px;">
                            <strong>{{ k.server_name }} ({{ k.city }})</strong>
                            <n-tag type="success" size="small">{{ k.ping_ms }} ms</n-tag>
                        </div>
                        <div class="export-inner">
                            <img v-if="qrMap[k.id_key]" :src="qrMap[k.id_key]" alt="QR-код VLESS" class="qr-img" />
                            <div class="export-right">
                                <div class="uri-text">{{ k.vless_uri }}</div>
                                <n-button size="small" type="info" secondary @click="copyUri(k.vless_uri)">
                                    Копировать ссылку VLESS
                                </n-button>
                            </div>
                        </div>
                    </div>
                </n-gi>
            </n-grid>
            <n-empty v-else description="Ключей VLESS пока нет" style="margin-top: 32px;" />
        </section>

        <!-- 4. СЕТЕВЫЕ УЗЛЫ -->
        <section v-else-if="activeTab === 'servers'">
            <div class="panel-card">
                <n-data-table
                    :columns="serverColumns"
                    :data="servers"
                    :bordered="false"
                    striped
                />
            </div>
        </section>

        <!-- 5. ПОДДЕРЖКА И ТИКЕТЫ -->
        <section v-else-if="activeTab === 'tickets'">
            <div class="tickets-toolbar">
                <span class="section-kicker" style="margin: 0;">МОИ ОБРАЩЕНИЯ В ПОДДЕРЖКУ</span>
                <n-button type="primary" size="small" @click="showCreateTicketModal = true">
                    + Новый тикет
                </n-button>
            </div>
            <div class="panel-card">
                <n-spin :show="loadingTickets">
                    <n-data-table
                        v-if="tickets.length"
                        :columns="ticketColumns"
                        :data="tickets"
                        :bordered="false"
                        striped
                        :pagination="{ pageSize: 8 }"
                    />
                    <n-empty v-else description="У вас пока нет обращений" />
                </n-spin>
            </div>
        </section>

        <!-- 6. ОПЛАТЫ И ПРОФИЛЬ -->
        <section v-else-if="activeTab === 'profile'">
            <div class="profile-grid">
                <div class="panel-card">
                    <div class="panel-kicker" style="margin-bottom: 14px;">ИСТОРИЯ ОПЛАТ</div>
                    <n-spin :show="loadingPayments">
                        <n-data-table
                            v-if="payments.length"
                            :columns="paymentColumns"
                            :data="payments"
                            :bordered="false"
                            striped
                            :pagination="{ pageSize: 8 }"
                        />
                        <n-empty v-else description="Платежей пока нет" />
                    </n-spin>
                </div>

                <div class="panel-card">
                    <div class="panel-kicker" style="margin-bottom: 14px;">НАСТРОЙКИ АККАУНТА</div>
                    <n-form>
                        <n-form-item label="Логин">
                            <n-input :value="user?.login || ''" disabled />
                        </n-form-item>
                        <n-form-item label="Email">
                            <n-input v-model:value="profileEmail" placeholder="user@example.com" />
                        </n-form-item>
                        <n-form-item label="Новый пароль">
                            <n-input
                                v-model:value="newPassword"
                                type="password"
                                show-password-on="click"
                                placeholder="Оставьте пустым, если не меняете"
                            />
                        </n-form-item>
                        <n-button type="primary" :loading="savingProfile" @click="saveProfile">
                            Сохранить изменения
                        </n-button>
                    </n-form>
                </div>
            </div>
        </section>

        <EntityFormModal
            :visible="showCreateTicketModal"
            title="Создать обращение в техподдержку"
            :fields="ticketFormFields"
            :submit-fn="createTicket"
            @close="showCreateTicketModal = false"
            @saved="onTicketSaved"
        />

        <TicketChatModal
            :visible="chatVisible"
            :ticket-id="selectedTicketId"
            :ticket-subject="selectedTicketSubject"
            :from-admin="false"
            @close="chatVisible = false"
        />
    </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, h, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import QRCode from 'qrcode';
import {
    NButton, NGrid, NGi, NSpin, NDataTable, NEmpty,
    NTag, NInput, NSelect, NAlert, NForm, NFormItem, useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useAuth } from '../../stores/auth';
import { useCabinetState } from '../../stores/cabinet';
import { ticketsApi } from '../../api/tickets';
import { paymentsApi } from '../../api/payments';
import { usersApi } from '../../api/users';
import { vpnApi } from '../../api/vpn';
import type { Tariff, SubscriptionInfo, VpnServer, VpnKey } from '../../types';
import EntityFormModal, { type FormField } from '../../components/EntityFormModal.vue';
import TicketChatModal from '../../components/TicketChatModal.vue';

const { user, fetchMe } = useAuth();
const { setCabinetCounts } = useCabinetState();
const route = useRoute();
const router = useRouter();
const message = useMessage();

const validTabs = new Set(['overview', 'billing', 'keys', 'servers', 'tickets', 'profile']);
const activeTab = computed(() => {
    const q = typeof route.query.tab === 'string' ? route.query.tab : 'billing';
    return validTabs.has(q) ? q : 'billing';
});

function setTab(tab: string) {
    router.replace({ path: '/user', query: { tab } });
}

const sectionMeta = computed(() => {
    switch (activeTab.value) {
        case 'overview':
            return {
                title: 'Обзор аккаунта SecureNet',
                subtitle: 'Статус активной подписки, количество доступных узлов и быстрый доступ к ключам',
            };
        case 'keys':
            return {
                title: 'VLESS Конфигурации и QR-коды',
                subtitle: 'Выпуск и экспорт ключей VLESS / Reality для Hiddify, v2rayNG и Nekoray',
            };
        case 'servers':
            return {
                title: 'Сетевые узлы SecureNet VPN',
                subtitle: 'Актуальная загрузка серверов, задержка (ping) и поддерживаемые протоколы',
            };
        case 'tickets':
            return {
                title: 'Техническая поддержка',
                subtitle: 'Создание обращений с контролем SLA и онлайн-чат со специалистом',
            };
        case 'profile':
            return {
                title: 'Оплаты и настройки профиля',
                subtitle: 'История транзакций биллинга и смена пароля учётной записи',
            };
        default:
            return {
                title: 'Витрина тарифов и экспорт ключей',
                subtitle: 'Управление подпиской, генерация конфигураций VLESS / Reality и промокоды',
            };
    }
});

const tariffs = ref<Tariff[]>([]);
const servers = ref<VpnServer[]>([]);
const keys = ref<VpnKey[]>([]);
const qrMap = ref<Record<number, string>>({});
const subInfo = ref<SubscriptionInfo>({ active: false, isPremium: false, daysLeft: 0, subscription: null });

const promoInput = ref('');
const checkingPromo = ref(false);
const appliedPromo = ref<{ code: string; discount_percent: number } | null>(null);
const subscribingId = ref<number | null>(null);

const selectedServerId = ref<number | null>(null);
const generatingKey = ref(false);

const tickets = ref<any[]>([]);
const payments = ref<any[]>([]);
const loadingTickets = ref(true);
const loadingPayments = ref(true);
const showCreateTicketModal = ref(false);
const chatVisible = ref(false);
const selectedTicketId = ref<number | null>(null);
const selectedTicketSubject = ref('');

const profileEmail = ref('');
const newPassword = ref('');
const savingProfile = ref(false);

const openTicketsCount = computed(() => tickets.value.filter(t => t.status === 'open').length);
const availableServersCount = computed(() => servers.value.filter(s => s.available_for_user).length);
const primaryKey = computed(() => keys.value[0] || null);

// Порядок карточек как на макете 3.4: Базовый (левый), Оптимальный (центр, выделен), Стандарт (правый)
const orderedTariffs = computed(() => {
    const popular = tariffs.value.find(t => t.is_popular === 1);
    const others = tariffs.value.filter(t => t.is_popular !== 1);
    if (popular && others.length >= 2) {
        return [others[0], popular, others[1], ...others.slice(2)];
    }
    return tariffs.value;
});

watch([() => keys.value.length, openTicketsCount], ([kLen, tLen]) => {
    setCabinetCounts(kLen, tLen);
}, { immediate: true });

const serverSelectOptions = computed(() =>
    servers.value
        .filter(s => s.is_active === 1)
        .map(s => ({ label: `${s.name} — ${s.city} (${s.ping_ms} ms)`, value: s.id_server }))
);

function formatDateShort(dt: string) {
    if (!dt) return '';
    const d = new Date(dt.replace(' ', 'T') + (dt.includes('T') ? '' : 'Z'));
    return isNaN(d.getTime()) ? dt : d.toLocaleDateString('ru-RU');
}

function formatPrice(value: number) {
    return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function formatDurationUnit(days: number) {
    if (days >= 360) return 'год';
    if (days === 180) return '6 мес';
    if (days === 30) return 'мес';
    return `${days} дн.`;
}

function calcPrice(basePrice: number) {
    if (!appliedPromo.value) return basePrice;
    return Math.round(Number(basePrice) * (1 - appliedPromo.value.discount_percent / 100));
}

async function generateQrImages(list: VpnKey[]) {
    const nextMap: Record<number, string> = {};
    for (const k of list) {
        try {
            nextMap[k.id_key] = await QRCode.toDataURL(k.vless_uri, { width: 140, margin: 1 });
        } catch {
            // Игнорируем ошибку генерации отдельного QR
        }
    }
    qrMap.value = nextMap;
}

async function loadVpnData() {
    const [tRes, sRes, subRes, kRes] = await Promise.all([
        vpnApi.getTariffs(),
        vpnApi.getServers(),
        vpnApi.getMySubscription(),
        vpnApi.getMyKeys(),
    ]);
    if (tRes.ok && Array.isArray(tRes.data)) tariffs.value = tRes.data;
    if (sRes.ok && Array.isArray(sRes.data)) {
        servers.value = sRes.data;
        if (!selectedServerId.value && sRes.data.length > 0) {
            const pref = sRes.data.find(s => s.is_premium === 1) || sRes.data[0];
            selectedServerId.value = pref.id_server;
        }
    }
    if (subRes.ok && subRes.data) subInfo.value = subRes.data;
    if (kRes.ok && Array.isArray(kRes.data)) {
        keys.value = kRes.data;
        await generateQrImages(kRes.data);
    }
}

async function loadTickets() {
    loadingTickets.value = true;
    const res = await ticketsApi.my();
    loadingTickets.value = false;
    if (res.ok) tickets.value = Array.isArray(res.data) ? res.data : [];
}

async function loadPayments() {
    loadingPayments.value = true;
    const res = await paymentsApi.my();
    loadingPayments.value = false;
    if (res.ok) payments.value = Array.isArray(res.data) ? res.data : [];
}

async function applyPromo() {
    if (!promoInput.value.trim()) {
        appliedPromo.value = null;
        return;
    }
    checkingPromo.value = true;
    const res = await vpnApi.validatePromo(promoInput.value.trim());
    checkingPromo.value = false;
    if (res.ok && res.data.valid) {
        appliedPromo.value = { code: res.data.code, discount_percent: res.data.discount_percent };
        message.success(`Промокод применен: скидка ${res.data.discount_percent}%`);
    } else {
        appliedPromo.value = null;
        message.error((res.data as any)?.message || 'Промокод недействителен');
    }
}

async function buySubscription(t: Tariff) {
    subscribingId.value = t.id_tariff;
    const res = await vpnApi.subscribe(t.id_tariff, appliedPromo.value?.code);
    subscribingId.value = null;

    if (res.ok) {
        message.success(`Подписка «${t.name}» активирована! Списано ${res.data.finalAmount} ₽`);
        await Promise.all([loadVpnData(), loadPayments()]);
        if (keys.value.length === 0 && selectedServerId.value) {
            await vpnApi.generateKey(selectedServerId.value);
            await loadVpnData();
        }
    } else {
        message.error((res.data as any)?.message || 'Ошибка оформления подписки');
    }
}

async function handleGenerateKey() {
    if (!selectedServerId.value) return;
    generatingKey.value = true;
    const res = await vpnApi.generateKey(selectedServerId.value);
    generatingKey.value = false;
    if (res.ok) {
        message.success('Новый VLESS-ключ создан');
        await loadVpnData();
    } else {
        message.error((res.data as any)?.message || 'Ошибка генерации ключа');
    }
}

async function copyUri(uri: string) {
    try {
        await navigator.clipboard.writeText(uri);
        message.success('Ключ VLESS скопирован в буфер обмена');
    } catch {
        message.info('Скопируйте ссылку вручную из поля');
    }
}

async function saveProfile() {
    savingProfile.value = true;
    const payload: Record<string, string> = {};
    if (profileEmail.value !== (user.value?.email || '')) payload.email = profileEmail.value;
    if (newPassword.value.trim()) payload.password = newPassword.value.trim();

    if (Object.keys(payload).length === 0) {
        savingProfile.value = false;
        message.info('Нет изменений для сохранения');
        return;
    }

    const res = await usersApi.updateMe(payload);
    savingProfile.value = false;
    if (res.ok) {
        newPassword.value = '';
        await fetchMe();
        message.success('Профиль обновлен');
    } else {
        message.error((res.data as any)?.message || 'Ошибка обновления профиля');
    }
}

const ticketFormFields: FormField[] = [
    { name: 'subject', label: 'Тема обращения', type: 'text', required: true },
];

async function createTicket(data: Record<string, unknown>) {
    return await ticketsApi.create(data as any);
}

function onTicketSaved() {
    showCreateTicketModal.value = false;
    loadTickets();
    setTab('tickets');
    message.success('Тикет успешно создан');
}

function openChat(row: any) {
    selectedTicketId.value = row.id_ticket;
    selectedTicketSubject.value = row.subject;
    chatVisible.value = true;
}

const ticketStatusMap: Record<string, string> = {
    'open': 'Открыт',
    'in_progress': 'В работе',
    'closed': 'Закрыт',
    'resolved': 'Решён'
};

const paymentStatusMap: Record<string, string> = {
    'pending': 'В ожидании',
    'paid': 'Оплачено',
    'cancelled': 'Отменён',
    'failed': 'Ошибка'
};

const serverColumns: DataTableColumns<VpnServer> = [
    { title: 'Локация', key: 'name' },
    { title: 'Страна', key: 'country_code', width: 80, align: 'center' },
    { title: 'Город', key: 'city' },
    { title: 'Протокол', key: 'protocol' },
    { title: 'Пинг', key: 'ping_ms', render: (r) => `${r.ping_ms} ms` },
    { title: 'Нагрузка', key: 'current_load', render: (r) => `${r.current_load}%` },
    {
        title: 'Тариф',
        key: 'is_premium',
        render: (r) => h(NTag, { size: 'small', type: r.is_premium ? 'info' : 'success' }, { default: () => (r.is_premium ? 'Премиум' : 'Бесплатный') })
    },
    {
        title: 'Доступ',
        key: 'available_for_user',
        render: (r) => h(NTag, { size: 'small', type: r.available_for_user ? 'success' : 'default' }, { default: () => (r.available_for_user ? 'Доступен' : 'Нужна подписка') })
    }
];

const ticketColumns = computed<DataTableColumns<any>>(() => [
    { title: 'Тема', key: 'subject', ellipsis: { tooltip: true } },
    { title: 'Статус', key: 'status', render: (row: any) => ticketStatusMap[row.status] || row.status },
    { title: 'SLA дедлайн', key: 'sla_deadline' },
    { title: 'Создан', key: 'created_at' },
    {
        title: 'Действия',
        key: 'actions',
        width: 100,
        align: 'center',
        render(row: any) {
            return h(NButton, {
                size: 'small',
                type: 'info',
                secondary: true,
                onClick: () => openChat(row)
            }, { default: () => 'Чат' });
        }
    }
]);

const paymentColumns: DataTableColumns<any> = [
    { title: 'ID', key: 'id_payment', width: 70 },
    { title: 'Сумма', key: 'amount', render: (r: any) => `${r.amount} ₽` },
    { title: 'Статус', key: 'status', render: (row: any) => paymentStatusMap[row.status] || row.status },
    { title: 'Дата оплаты', key: 'paid_at' },
];

watch(user, (u) => {
    if (u) profileEmail.value = u.email || '';
}, { immediate: true });

onMounted(() => {
    loadVpnData();
    loadTickets();
    loadPayments();
});
</script>

<style scoped>
.cabinet {
    max-width: 1120px;
}
.cabinet-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
    flex-wrap: wrap;
    margin-bottom: 24px;
}
.page-title {
    margin: 0 0 6px;
    font-size: 24px;
    font-weight: 700;
    color: #f0f6fc;
}
.page-sub {
    margin: 0;
    font-size: 13px;
    color: #8b9bb0;
}
.status-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 7px 14px;
    border-radius: 999px;
    border: 1px solid #304155;
    background: #131c26;
    color: #9bb0c7;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.4px;
}
.status-pill.status-active {
    border-color: #00e676;
    background: rgba(0, 230, 118, 0.08);
    color: #00e676;
}
.pill-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: currentColor;
}
.section-kicker {
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.6px;
    color: #c5d1de;
    margin-bottom: 14px;
    text-transform: uppercase;
}
.tariffs-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 18px;
    margin-bottom: 22px;
}
.tariff-card {
    position: relative;
    background: #121922;
    border: 1px solid #1e2b3a;
    border-radius: 12px;
    padding: 22px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 18px;
}
.tariff-featured {
    border: 1.5px solid #00e676;
    background: linear-gradient(180deg, #132122 0%, #111922 100%);
    box-shadow: 0 0 28px rgba(0, 230, 118, 0.1);
}
.popular-badge {
    position: absolute;
    top: -11px;
    right: 16px;
    background: #00e676;
    color: #042414;
    font-size: 11px;
    font-weight: 800;
    padding: 3px 10px;
    border-radius: 999px;
}
.tariff-title {
    font-size: 17px;
    font-weight: 700;
    color: #f0f6fc;
    margin-bottom: 10px;
}
.tariff-price-row {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 14px;
}
.old-price {
    text-decoration: line-through;
    color: #708296;
    font-size: 15px;
}
.cur-price {
    font-size: 27px;
    font-weight: 800;
    color: #00e676;
}
.per-text {
    font-size: 14px;
    color: #00e676;
    font-weight: 600;
}
.tariff-features {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 7px;
    font-size: 13px;
    color: #9eb0c4;
}
.tariff-features li::before {
    content: "• ";
    color: #697d92;
}
.plan-btn {
    width: 100%;
    padding: 11px 16px;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    border: none;
    transition: opacity 0.15s, transform 0.1s;
}
.plan-btn:hover:not(:disabled) {
    opacity: 0.92;
}
.plan-btn:disabled {
    opacity: 0.6;
    cursor: wait;
}
.plan-btn-primary {
    background: #00e676;
    color: #042414;
}
.plan-btn-secondary {
    background: #1b2430;
    color: #e6edf3;
    border: 1px solid #293647;
}
.billing-bottom {
    display: grid;
    grid-template-columns: 1.55fr 1fr;
    gap: 18px;
    align-items: stretch;
}
.panel-card {
    background: #121922;
    border: 1px solid #1e2b3a;
    border-radius: 12px;
    padding: 18px 20px;
    display: flex;
    flex-direction: column;
}
.panel-head-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    margin-bottom: 14px;
}
.panel-kicker {
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.5px;
    color: #d6e0ea;
    text-transform: uppercase;
}
.export-inner {
    background: #0b1016;
    border: 1px solid #1d2836;
    border-radius: 10px;
    padding: 14px;
    display: flex;
    align-items: center;
    gap: 16px;
    flex-wrap: wrap;
}
.qr-img {
    width: 108px;
    height: 108px;
    border-radius: 8px;
    background: #ffffff;
    padding: 5px;
    flex-shrink: 0;
}
.export-right {
    flex: 1;
    min-width: 180px;
    display: flex;
    flex-direction: column;
    gap: 8px;
}
.export-server-tag {
    font-size: 12px;
    color: #8b9bb0;
}
.uri-text {
    font-family: Consolas, monospace;
    font-size: 11px;
    line-height: 1.45;
    color: #3fe38f;
    word-break: break-all;
}
.export-actions {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
}
.panel-empty {
    background: #0b1016;
    border: 1px dashed #253447;
    border-radius: 10px;
    padding: 16px;
    font-size: 13px;
    color: #8b9bb0;
    display: flex;
    flex-direction: column;
    gap: 10px;
    align-items: flex-start;
}
.promo-panel {
    justify-content: space-between;
    gap: 12px;
}
.promo-stack {
    display: flex;
    flex-direction: column;
    gap: 10px;
}
.promo-ok {
    font-size: 13px;
    font-weight: 600;
    color: #00e676;
}
.overview-banner {
    background: linear-gradient(135deg, #131d29, #101720);
    border: 1px solid #24364a;
    border-radius: 12px;
    padding: 20px 22px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 16px;
    margin-bottom: 18px;
}
.banner-label {
    font-size: 11px;
    font-weight: 700;
    color: #00e676;
    margin-bottom: 6px;
    letter-spacing: 0.5px;
}
.banner-title {
    margin: 0 0 6px;
    font-size: 20px;
    color: #f0f6fc;
}
.banner-sub {
    margin: 0;
    font-size: 13px;
    color: #93a4b8;
}
.banner-actions {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
}
.metrics-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 14px;
}
.metric-card {
    background: #121922;
    border: 1px solid #1e2b3a;
    border-radius: 10px;
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    text-align: center;
}
.metric-label {
    font-size: 12px;
    color: #8b9bb0;
}
.metric-val {
    font-size: 24px;
    font-weight: 700;
    color: #f0f6fc;
}
.panel-hint {
    margin: 0 0 12px;
    font-size: 13px;
    color: #93a4b8;
}
.overview-quick-btns {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
}
.gen-row {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
    align-items: center;
}
.tickets-toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 12px;
}
.profile-grid {
    display: grid;
    grid-template-columns: 1.4fr 1fr;
    gap: 18px;
    align-items: start;
}
@media (max-width: 920px) {
    .tariffs-grid,
    .billing-bottom,
    .profile-grid {
        grid-template-columns: 1fr;
    }
    .metrics-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}
@media (max-width: 520px) {
    .metrics-grid {
        grid-template-columns: 1fr;
    }
}
</style>
