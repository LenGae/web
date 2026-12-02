import type { ApiResult } from './types';

const BASE = '/api';

interface RefreshResponse { ok: boolean }

let refreshing: Promise<ApiResult<RefreshResponse>> | null = null;

interface RequestOpts {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
    headers?: Record<string, string>;
    _retry?: boolean;
}

async function raw<T>(path: string, opts: RequestOpts = {}): Promise<ApiResult<T>> {
    const { body, headers, ...rest } = opts;

    const res = await fetch(BASE + path, {
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(headers || {}) },
        ...rest,
        body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    const text = await res.text();
    let data: unknown;
    try { data = JSON.parse(text); } catch { data = text; }

    return { status: res.status, ok: res.ok, data: data as T };
}

async function tryRefresh(): Promise<ApiResult<RefreshResponse>> {
    if (refreshing) return refreshing;
    refreshing = raw<RefreshResponse>('/auth/refresh', { method: 'POST' })
        .finally(() => { refreshing = null; });
    return refreshing;
}

export async function api<T = unknown>(
    path: string,
    opts: RequestOpts = {},
): Promise<ApiResult<T>> {
    let res = await raw<T>(path, opts);

    if (res.status === 401 && !opts._retry) {
        const r = await tryRefresh();
        if (r.ok) {
            res = await raw<T>(path, { ...opts, _retry: true });
        }
    }

    return res;
}

export const apiGet    = <T = unknown>(path: string)                => api<T>(path);
export const apiPost   = <T = unknown>(path: string, body?: unknown) => api<T>(path, { method: 'POST',   body });
export const apiPatch  = <T = unknown>(path: string, body?: unknown) => api<T>(path, { method: 'PATCH',  body });
export const apiDelete = <T = unknown>(path: string)                => api<T>(path, { method: 'DELETE' });