import { apiGet, apiPost, apiPatch, apiDelete } from './http';
import type { Task } from '../types';

export interface CreateTaskData {
    name: string;
    id_role: number;
}

export const tasksApi = {
    list:   ()                    => apiGet<Task[]>('/tasks'),
    byRole: (id_role: number)     => apiGet<Task[]>(`/tasks/role/${id_role}`),
    create: (data: CreateTaskData) => apiPost<Task>('/tasks', data),
    update: (id: number, data: Partial<Task>) => apiPatch<Task>(`/tasks/${id}`, data),
    remove: (id: number | string)  => apiDelete<{ ok: boolean }>(`/tasks/${id}`),
};