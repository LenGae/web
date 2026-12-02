import { apiGet, apiPost, apiPatch, apiDelete } from './http';
import type { Skill } from '../types';

export interface CreateSkillData {
    name: string;
    id_role: number;
}

export const skillsApi = {
    list:   ()                            => apiGet<Skill[]>('/skills'),
    byRole: (id_role: number)             => apiGet<Skill[]>(`/skills/role/${id_role}`),
    create: (data: CreateSkillData)       => apiPost<Skill>('/skills', data),
    update: (id: number, data: Partial<Skill>) => apiPatch<Skill>(`/skills/${id}`, data),
    remove: (id: number | string)         => apiDelete<{ ok: boolean }>(`/skills/${id}`),
};