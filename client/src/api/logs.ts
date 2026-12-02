import { apiGet, apiPost, apiPatch, apiDelete } from './http';
import type { LogEntry } from '../types';

export interface CreateLogData {
    event: string;
    level?: 'info' | 'warn' | 'error';
}

export const logsApi = {
    list:    ()                    => apiGet<LogEntry[]>('/logs'),
    my:      ()                    => apiGet<LogEntry[]>('/logs/my'),
    byLevel: (level: string)       => apiGet<LogEntry[]>(`/logs/level/${level}`),
    create:  (data: CreateLogData) => apiPost<LogEntry>('/logs', data),
    update:  (id: number, data: Partial<LogEntry>) => apiPatch<LogEntry>(`/logs/${id}`, data),
    remove:  (id: number | string) => apiDelete<{ ok: boolean }>(`/logs/${id}`),
};