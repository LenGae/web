const BASE = '/api';

let refreshing = null;

async function raw(path, opts = {}) {
    const res = await fetch(BASE + path, {
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
        ...opts,
        body: opts.body ? JSON.stringify(opts.body) : undefined,
    });

    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch { data = text; }
    return { status: res.status, ok: res.ok, data };
}

async function tryRefresh() {
    if (refreshing) return refreshing;
    refreshing = raw('/auth/refresh', { method: 'POST' })
        .finally(() => { refreshing = null; });
    return refreshing;
}

export async function api(path, opts = {}) {
    let res = await raw(path, opts);

    if (res.status === 401 && !opts._retry) {
        const r = await tryRefresh();
        if (r.ok) {
            res = await raw(path, { ...opts, _retry: true });
        }
    }

    return res;
}

export const apiGet    = (path)        => api(path);
export const apiPost   = (path, body)  => api(path, { method: 'POST',   body });
export const apiPatch  = (path, body)  => api(path, { method: 'PATCH',  body });
export const apiDelete = (path)        => api(path, { method: 'DELETE' });