// Bridge layer between WebView2 UI and C# (.NET 8) native host

const pending = new Map();
let seq = 0;

function invoke(action, payload = {}) {
    const id = `req_${++seq}`;
    return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        window.chrome.webview.postMessage({ id, action, payload });
    });
}

async function api(method, path, body = undefined) {
    return await invoke('api', { method, path, body });
}

const state = {
    user: null,
    sub: { active: false, isPremium: false, daysLeft: 0, subscription: null },
    servers: [],
    tariffs: [],
    keys: [],
    tickets: [],
    selectedServerId: null,
    serverFilter: 'all',
    promo: null,
    telemetry: {
        connected: false,
        protocol: 'Custom UDP',
        server: null,
        virtualIp: '—',
        speedMbps: 0,
        transferredBytes: 0,
        elapsedSeconds: 0,
        killSwitch: false,
        wfpStatus: 'Отключён'
    },
    os: {
        autostart: false,
        minimizeToTray: true,
        apiBaseUrl: 'http://127.0.0.1:3001',
        appVersion: '2.4.0'
    },
    authMode: 'login',
    activeNav: 'connect',
    activeChatTicketId: null
};

const $ = (id) => document.getElementById(id);

function showToast(msg) {
    const box = $('toast-box');
    box.textContent = msg;
    box.classList.remove('hidden');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => box.classList.add('hidden'), 2800);
}

function formatBytes(bytes) {
    if (!bytes || bytes < 1024) return '0.00 МБ';
    const mb = bytes / (1024 * 1024);
    if (mb >= 1024) return `${(mb / 1024).toFixed(2)} ГБ`;
    return `${mb.toFixed(2)} МБ`;
}

function formatDuration(sec) {
    const h = String(Math.floor(sec / 3600)).padStart(2, '0');
    const m = String(Math.floor((sec % 3600) / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${h}:${m}:${s}`;
}

function formatDateRu(dt) {
    if (!dt) return '';
    const d = new Date(dt.replace(' ', 'T') + (dt.includes('T') ? '' : 'Z'));
    return isNaN(d.getTime()) ? dt : d.toLocaleDateString('ru-RU');
}

function countryLabel(code) {
    const map = { DE: 'Германия', FI: 'Финляндия', NL: 'Нидерланды', US: 'США' };
    return map[code] || code;
}

// --- Native host events ---
window.chrome.webview.addEventListener('message', (event) => {
    const msg = event.data;
    if (!msg) return;

    if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.ok) resolve(msg.data);
        else reject(new Error(msg.data?.message || 'Ошибка хоста'));
        return;
    }

    if (msg.type === 'init') {
        state.telemetry = { ...state.telemetry, ...msg.data.telemetry };
        state.os = { ...state.os, ...msg.data.os };
        $('auth-api-url').value = state.os.apiBaseUrl;
        $('chk-autostart').checked = !!state.os.autostart;
        $('chk-autostart-settings').checked = !!state.os.autostart;
        $('chk-tray-minimize').checked = state.os.minimizeToTray !== false;
        renderTelemetry();
        bootstrapSession(msg.data.autoDemoCreds);
    } else if (msg.type === 'telemetry') {
        state.telemetry = { ...state.telemetry, ...msg.data };
        renderTelemetry();
    } else if (msg.type === 'toast') {
        showToast(msg.data.message);
    }
});

// --- Titlebar controls ---
$('drag-zone').addEventListener('mousedown', (e) => {
    if (e.button === 0) invoke('window:drag');
});
$('btn-win-min').addEventListener('click', () => invoke('window:minimize'));
$('btn-win-max').addEventListener('click', () => invoke('window:maximize'));
$('btn-win-close').addEventListener('click', () => invoke('window:close'));

// --- Auth logic ---
document.querySelectorAll('.auth-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
        state.authMode = btn.dataset.authMode;
        document.querySelectorAll('.auth-tab').forEach((b) => b.classList.toggle('active', b === btn));
        const isReg = state.authMode === 'register';
        $('auth-email-wrap').classList.toggle('hidden', !isReg);
        $('auth-submit-btn').textContent = isReg ? 'Создать аккаунт и войти' : 'Войти в клиент';
        $('auth-error').classList.add('hidden');
    });
});

$('auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('auth-error').classList.add('hidden');
    const apiUrl = $('auth-api-url').value.trim();
    if (apiUrl) await invoke('api:set-url', { baseUrl: apiUrl });

    const login = $('auth-login').value.trim();
    const password = $('auth-pass').value;
    const email = $('auth-email').value.trim();

    const res = state.authMode === 'register'
        ? await api('POST', '/auth/register', { login, password, email: email || undefined })
        : await api('POST', '/auth', { login, password });

    if (!res.ok) {
        $('auth-error').textContent = res.data?.message || 'Ошибка авторизации';
        $('auth-error').classList.remove('hidden');
        return;
    }

    await loadAuthenticatedWorkspace();
});

async function bootstrapSession(autoDemoCreds) {
    if (autoDemoCreds && autoDemoCreds.includes(':')) {
        const idx = autoDemoCreds.indexOf(':');
        const login = autoDemoCreds.slice(0, idx);
        const password = autoDemoCreds.slice(idx + 1);
        const loginRes = await api('POST', '/auth', { login, password });
        if (loginRes.ok) {
            await loadAuthenticatedWorkspace();
            const srv = getSelectedServer();
            if (srv) await invoke('vpn:connect', { server: srv, protocol: $('sel-protocol').value });
            return;
        }
    }

    const me = await api('GET', '/user');
    if (me.ok && me.data?.id_user) {
        state.user = me.data;
        await loadAuthenticatedWorkspace();
    } else {
        $('auth-screen').classList.remove('hidden');
        $('main-shell').classList.add('hidden');
    }
}

async function loadAuthenticatedWorkspace() {
    const [meRes, subRes, srvRes, tarRes, keyRes, tickRes] = await Promise.all([
        api('GET', '/user'),
        api('GET', '/vpn/subscription/my'),
        api('GET', '/vpn/servers'),
        api('GET', '/vpn/tariffs'),
        api('GET', '/vpn/keys/my'),
        api('GET', '/tickets/my')
    ]);

    if (!meRes.ok) {
        $('auth-screen').classList.remove('hidden');
        $('main-shell').classList.add('hidden');
        return;
    }

    state.user = meRes.data;
    state.sub = subRes.ok ? subRes.data : { active: false, isPremium: false, daysLeft: 0, subscription: null };
    state.servers = srvRes.ok && Array.isArray(srvRes.data) ? srvRes.data : [];
    state.tariffs = tarRes.ok && Array.isArray(tarRes.data) ? tarRes.data : [];
    state.keys = keyRes.ok && Array.isArray(keyRes.data) ? keyRes.data : [];
    state.tickets = tickRes.ok && Array.isArray(tickRes.data) ? tickRes.data : [];

    if (!state.selectedServerId && state.servers.length > 0) {
        const pref = state.servers.find((s) => s.available_for_user && s.is_premium === 1)
            || state.servers.find((s) => s.available_for_user)
            || state.servers[0];
        state.selectedServerId = pref.id_server;
    }

    $('auth-screen').classList.add('hidden');
    $('main-shell').classList.remove('hidden');
    $('sidebar-user-login').textContent = state.user.login;
    $('nav-servers-label').textContent = `Серверы (${state.servers.length})`;
    const openCnt = state.tickets.filter((t) => t.status === 'open').length;
    $('nav-support-label').textContent = openCnt ? `Техподдержка (${openCnt})` : 'Техподдержка';

    renderSubscriptionBadges();
    renderTelemetry();
    renderServers();
    await renderBilling();
    renderTickets();
}

function getSelectedServer() {
    return state.telemetry.server
        || state.servers.find((s) => s.id_server === state.selectedServerId)
        || state.servers[0]
        || null;
}

function renderSubscriptionBadges() {
    const prem = !!state.sub.isPremium;
    const text = prem ? '★ ПРЕМИУМ-ДОСТУП' : '● БАЗОВЫЙ ДОСТУП';
    $('sub-badge').textContent = text;
    $('sub-badge').className = `badge-pill ${prem ? 'premium' : ''}`;

    if (prem && state.sub.subscription) {
        $('billing-sub-pill').textContent = `● ПОДПИСКА ДО ${formatDateRu(state.sub.subscription.end_date)}`;
        $('billing-sub-pill').className = 'badge-pill active-green';
    } else {
        $('billing-sub-pill').textContent = '● БАЗОВЫЙ ДОСТУП';
        $('billing-sub-pill').className = 'badge-pill';
    }
    $('btn-desktop-gen-key').classList.toggle('hidden', !prem);
    $('desktop-key-server').classList.toggle('hidden', !prem);

    const srvSel = $('desktop-key-server');
    const prevVal = srvSel.value;
    srvSel.innerHTML = '';
    for (const s of state.servers) {
        const opt = document.createElement('option');
        opt.value = String(s.id_server);
        opt.textContent = `${s.name} (${s.ping_ms} ms)`;
        srvSel.appendChild(opt);
    }
    if (prevVal && state.servers.some((s) => String(s.id_server) === prevVal)) {
        srvSel.value = prevVal;
    } else if (state.selectedServerId) {
        srvSel.value = String(state.selectedServerId);
    }
}

function renderTelemetry() {
    const t = state.telemetry;
    const srv = getSelectedServer();
    const on = !!t.connected;

    $('tb-status-dot').classList.toggle('online', on);
    $('hero-card').classList.toggle('connected', on);
    $('btn-power').classList.toggle('on', on);
    $('ico-power-check').classList.toggle('hidden', !on);
    $('ico-power-off').classList.toggle('hidden', on);

    $('tunnel-state-line').textContent = on
        ? '● ТУННЕЛЬ УСТАНОВЛЕН (ШИФРОВАНИЕ АКТИВНО)'
        : '● ТУННЕЛЬ ОТКЛЮЧЕН — ГОТОВ К ПОДКЛЮЧЕНИЮ';

    $('hero-headline').textContent = on
        ? `Защищено: ${t.protocol || 'Custom UDP'}`
        : `Готов: ${$('sel-protocol').value}`;

    if (srv) {
        $('hero-flag').textContent = srv.country_code;
        $('hero-server-name').textContent = `${countryLabel(srv.country_code)} (${srv.city} · ${srv.name})`;
        $('hero-ping').textContent = `${srv.ping_ms} ms`;
    }

    $('m-vip').textContent = on && srv ? srv.ip_address : '—';
    $('m-speed').textContent = `${Number(t.speedMbps || 0).toFixed(1)} Мбит/с`;
    $('m-traffic').textContent = formatBytes(t.transferredBytes || 0);
    $('m-time').textContent = formatDuration(t.elapsedSeconds || 0);

    $('chk-killswitch').checked = !!t.killSwitch;
    $('chk-killswitch-settings').checked = !!t.killSwitch;
    $('wfp-status-desc').textContent = t.wfpStatus || (t.killSwitch ? 'Активен' : 'Отключён');
    $('wfp-mode-badge').textContent = t.killSwitch ? 'KillSwitch: ВКЛ' : 'WFP: готов';
}

// --- Navigation ---
function switchNav(key) {
    state.activeNav = key;
    document.querySelectorAll('.nav-item[data-nav]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.nav === key);
    });
    document.querySelectorAll('.view-pane').forEach((pane) => {
        pane.classList.toggle('hidden', pane.id !== `view-${key}`);
    });
}

document.querySelectorAll('.nav-item[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => switchNav(btn.dataset.nav));
});
$('btn-hero-server').addEventListener('click', () => switchNav('servers'));

$('btn-logout').addEventListener('click', async () => {
    await api('DELETE', '/auth');
    await invoke('api:clear-session');
    state.user = null;
    $('main-shell').classList.add('hidden');
    $('auth-screen').classList.remove('hidden');
});

// --- Connection & Native Toggles ---
$('btn-power').addEventListener('click', async () => {
    if (state.telemetry.connected) {
        const snap = await invoke('vpn:disconnect');
        state.telemetry = { ...state.telemetry, ...snap };
        renderTelemetry();
        return;
    }

    const srv = getSelectedServer();
    if (!srv) {
        showToast('Нет доступных серверов');
        return;
    }
    if (!srv.available_for_user) {
        showToast('Для выбранного сервера требуется активная подписка');
        switchNav('billing');
        return;
    }

    const snap = await invoke('vpn:connect', { server: srv, protocol: $('sel-protocol').value });
    state.telemetry = { ...state.telemetry, ...snap };
    renderTelemetry();
});

async function handleKillSwitchChange(checked) {
    const snap = await invoke('wfp:toggle', { enabled: checked });
    state.telemetry = { ...state.telemetry, ...snap };
    renderTelemetry();
}
$('chk-killswitch').addEventListener('change', (e) => handleKillSwitchChange(e.target.checked));
$('chk-killswitch-settings').addEventListener('change', (e) => handleKillSwitchChange(e.target.checked));

async function handleAutostartChange(checked) {
    await invoke('os:set-autostart', { enabled: checked });
    $('chk-autostart').checked = checked;
    $('chk-autostart-settings').checked = checked;
    showToast(checked ? 'Автозапуск в Windows включён' : 'Автозапуск отключён');
}
$('chk-autostart').addEventListener('change', (e) => handleAutostartChange(e.target.checked));
$('chk-autostart-settings').addEventListener('change', (e) => handleAutostartChange(e.target.checked));

$('chk-tray-minimize').addEventListener('change', (e) => {
    invoke('os:set-tray-minimize', { enabled: e.target.checked });
});
$('sel-protocol').addEventListener('change', () => renderTelemetry());

// --- Servers View ---
document.querySelectorAll('.filter-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
        state.serverFilter = btn.dataset.srvFilter;
        document.querySelectorAll('.filter-chip').forEach((b) => b.classList.toggle('active', b === btn));
        renderServers();
    });
});

$('btn-ping-all').addEventListener('click', async () => {
    showToast('Измеряем задержку до серверов...');
    for (const s of state.servers) {
        const res = await invoke('vpn:ping', { server: s });
        s.ping_ms = res.ping_ms;
    }
    renderServers();
    renderTelemetry();
});

function renderServers() {
    const container = $('servers-list');
    container.innerHTML = '';

    const list = state.servers.filter((s) => {
        if (state.serverFilter === 'available') return s.available_for_user;
        if (state.serverFilter === 'fast') return s.ping_ms < 40;
        return true;
    });

    for (const s of list) {
        const isActive = state.telemetry.connected && state.telemetry.server?.id_server === s.id_server;
        const row = document.createElement('div');
        row.className = `server-item ${s.id_server === state.selectedServerId ? 'selected' : ''}`;
        row.innerHTML = `
            <div class="srv-left">
                <span class="flag-badge">${s.country_code}</span>
                <div class="srv-meta">
                    <span class="srv-title">${countryLabel(s.country_code)} — ${s.city} (${s.name})</span>
                    <span class="srv-sub">${s.ip_address}:${s.port} · ${s.protocol} · Загрузка ${s.current_load}%</span>
                </div>
            </div>
            <div class="srv-right">
                <span class="tag-muted">${s.is_premium ? 'Премиум' : 'Бесплатный'}</span>
                <span class="ping-ok">${s.ping_ms} ms</span>
                <button class="btn-primary small">${isActive ? 'Активен' : (s.available_for_user ? 'Подключить' : 'Нужен тариф')}</button>
            </div>
        `;
        row.querySelector('button').addEventListener('click', async () => {
            if (!s.available_for_user) {
                showToast('Оформите подписку в разделе «Тарифы / Оплата»');
                switchNav('billing');
                return;
            }
            state.selectedServerId = s.id_server;
            const snap = await invoke('vpn:connect', { server: s, protocol: $('sel-protocol').value });
            state.telemetry = { ...state.telemetry, ...snap };
            renderServers();
            renderTelemetry();
            switchNav('connect');
        });
        container.appendChild(row);
    }
}

// --- Software Version Check ---
$('btn-check-updates').addEventListener('click', async () => {
    const res = await api('GET', '/software-versions');
    if (res.ok && Array.isArray(res.data) && res.data.length > 0) {
        const latest = res.data[0];
        $('version-check-msg').textContent = `Последняя версия в реестре: ${latest.version_number} (${latest.release_date || 'актуально'})`;
        showToast(`Проверено: версия в реестре ${latest.version_number}`);
    } else {
        $('version-check-msg').textContent = 'Актуальная версия v2.4.0 установлена';
    }
});

// --- Billing & VLESS ---
function orderedTariffs() {
    const pop = state.tariffs.find((t) => t.is_popular === 1);
    const others = state.tariffs.filter((t) => t.is_popular !== 1);
    return pop && others.length >= 2 ? [others[0], pop, others[1], ...others.slice(2)] : state.tariffs;
}

$('btn-apply-promo').addEventListener('click', async () => {
    const code = $('desktop-promo-input').value.trim();
    if (!code) {
        state.promo = null;
        $('desktop-promo-status').classList.add('hidden');
        await renderBilling();
        return;
    }
    const res = await api('POST', '/vpn/promocodes/validate', { code });
    if (res.ok && res.data?.valid) {
        state.promo = { code: res.data.code, discount_percent: res.data.discount_percent };
        $('desktop-promo-status').textContent = `✓ Промокод применен (-${res.data.discount_percent}%)`;
        $('desktop-promo-status').classList.remove('hidden');
        showToast(`Скидка ${res.data.discount_percent}% применена`);
        await renderBilling();
    } else {
        state.promo = null;
        $('desktop-promo-status').classList.add('hidden');
        showToast(res.data?.message || 'Промокод недействителен');
    }
});

$('btn-desktop-gen-key').addEventListener('click', async () => {
    const pickedId = Number($('desktop-key-server').value);
    const srv = state.servers.find((s) => s.id_server === pickedId) || getSelectedServer() || state.servers[0];
    if (!srv) return;
    const res = await api('POST', '/vpn/keys/generate', { id_server: srv.id_server });
    if (res.ok) {
        showToast('Новый VLESS-ключ выпущен');
        await loadAuthenticatedWorkspace();
    } else {
        showToast(res.data?.message || 'Не удалось создать ключ');
    }
});

async function renderBilling() {
    const grid = $('desktop-tariffs-grid');
    grid.innerHTML = '';

    for (const t of orderedTariffs()) {
        const finalPrice = state.promo
            ? Math.round(Number(t.price) * (1 - state.promo.discount_percent / 100))
            : t.price;
        const card = document.createElement('div');
        card.className = `tariff-card ${t.is_popular === 1 ? 'featured' : ''}`;
        card.innerHTML = `
            ${t.is_popular === 1 ? '<div class="pop-badge">ВЫГОДНО -35%</div>' : ''}
            <div>
                <strong>${t.name}</strong>
                <div class="tariff-price">
                    ${state.promo ? `<span class="tariff-old">${t.price} ₽</span>` : ''}
                    <span>${finalPrice} ₽</span>
                </div>
                <ul class="tariff-feats">
                    <li>До ${t.devices_limit} устройств</li>
                    <li>Custom UDP + VLESS / Reality</li>
                </ul>
            </div>
            <button class="${t.is_popular === 1 ? 'btn-primary full' : 'btn-secondary'}">${t.is_popular === 1 ? 'Оплатить тариф' : 'Выбрать план'}</button>
        `;
        card.querySelector('button').addEventListener('click', async () => {
            const res = await api('POST', '/vpn/subscribe', {
                id_tariff: t.id_tariff,
                promo_code: state.promo?.code || undefined
            });
            if (res.ok) {
                showToast(`Подписка «${t.name}» активирована (${res.data.finalAmount} ₽)`);
                await loadAuthenticatedWorkspace();
            } else {
                showToast(res.data?.message || 'Ошибка оплаты');
            }
        });
        grid.appendChild(card);
    }

    $('vless-count-title').textContent = state.keys.length
        ? `ЭКСПОРТ КОНФИГУРАЦИИ VLESS / QR (${state.keys.length})`
        : 'ЭКСПОРТ КОНФИГУРАЦИИ VLESS / QR';

    const vBox = $('desktop-vless-box');
    vBox.innerHTML = '';
    if (state.keys.length > 0) {
        for (const k of state.keys) {
            let qrUrl = '';
            try {
                qrUrl = await window.QRCode.toDataURL(k.vless_uri, { width: 120, margin: 1 });
            } catch { }
            const item = document.createElement('div');
            item.className = 'vless-item';
            item.innerHTML = `
                ${qrUrl ? `<img class="qr-img" src="${qrUrl}" alt="QR VLESS" />` : ''}
                <div style="flex:1;min-width:0;">
                    <div class="toggle-sub" style="margin-bottom:4px;">${k.server_name}${k.city ? ` (${k.city})` : ''} · ${k.ping_ms} ms</div>
                    <div class="uri-text"></div>
                    <button class="btn-secondary small">Копировать ключ</button>
                </div>
            `;
            item.querySelector('.uri-text').textContent = k.vless_uri;
            item.querySelector('button').addEventListener('click', async () => {
                await invoke('app:copy', { text: k.vless_uri });
                showToast('Ключ VLESS скопирован в буфер Windows');
            });
            vBox.appendChild(item);
        }
    } else {
        vBox.innerHTML = '<div class="vless-item"><span class="toggle-sub">Оформите тариф выше, чтобы получить VLESS-ключ и QR-код.</span></div>';
    }
}

// --- Support Tickets & Chat ---
function renderTickets() {
    const list = $('tickets-list');
    list.innerHTML = '';
    if (!state.tickets.length) {
        list.innerHTML = '<div class="toggle-sub">У вас пока нет обращений в поддержку.</div>';
        return;
    }
    for (const t of state.tickets) {
        const row = document.createElement('div');
        row.className = 'ticket-row';
        row.innerHTML = `
            <div>
                <div style="font-weight:600;font-size:13.5px;">#${t.id_ticket}: ${t.subject}</div>
                <div class="toggle-sub">Статус: ${t.status} · SLA: ${t.sla_deadline || '—'}</div>
            </div>
            <button class="btn-outline-blue">Чат</button>
        `;
        row.querySelector('button').addEventListener('click', () => openTicketChat(t));
        list.appendChild(row);
    }
}

$('btn-new-ticket').addEventListener('click', () => {
    $('new-ticket-subject').value = '';
    $('modal-new-ticket').classList.remove('hidden');
});
$('btn-close-new-ticket').addEventListener('click', () => $('modal-new-ticket').classList.add('hidden'));
$('btn-cancel-new-ticket').addEventListener('click', () => $('modal-new-ticket').classList.add('hidden'));
$('btn-create-ticket-save').addEventListener('click', async () => {
    const subject = $('new-ticket-subject').value.trim();
    if (!subject) return;
    const res = await api('POST', '/tickets', { subject });
    if (res.ok) {
        $('modal-new-ticket').classList.add('hidden');
        showToast('Тикет создан');
        await loadAuthenticatedWorkspace();
    } else {
        showToast(res.data?.message || 'Ошибка создания тикета');
    }
});

async function openTicketChat(ticket) {
    state.activeChatTicketId = ticket.id_ticket;
    $('chat-modal-title').textContent = `Тикет #${ticket.id_ticket}: ${ticket.subject}`;
    $('modal-chat').classList.remove('hidden');
    await loadChatMessages();
}

$('btn-close-chat').addEventListener('click', () => {
    state.activeChatTicketId = null;
    $('modal-chat').classList.add('hidden');
});

async function loadChatMessages() {
    if (!state.activeChatTicketId) return;
    const res = await api('GET', `/messages/${state.activeChatTicketId}`);
    const box = $('chat-messages');
    box.innerHTML = '';
    if (!res.ok || !Array.isArray(res.data)) return;

    for (const m of res.data) {
        const isSupport = m.is_support === 1;
        const div = document.createElement('div');
        div.className = `msg-bubble ${isSupport ? 'msg-left' : 'msg-right'}`;
        const author = isSupport ? 'Поддержка' : (m.user_login || state.user?.login || 'Пользователь');
        div.innerHTML = `
            <div class="msg-meta">
                <span class="msg-author">${author}</span>
                <span>${m.created_at || ''}</span>
            </div>
            <div class="bubble-text"></div>
        `;
        div.querySelector('.bubble-text').textContent = m.text;
        box.appendChild(div);
    }
    box.scrollTop = box.scrollHeight;
}

$('btn-send-msg').addEventListener('click', sendChatMsg);
$('chat-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendChatMsg();
    }
});

async function sendChatMsg() {
    const text = $('chat-input').value.trim();
    if (!text || !state.activeChatTicketId) return;
    const res = await api('POST', '/messages', {
        id_ticket: state.activeChatTicketId,
        text,
        is_support: 0
    });
    if (res.ok) {
        $('chat-input').value = '';
        await loadChatMessages();
    } else {
        showToast(res.data?.message || 'Ошибка отправки');
    }
}
