import { apiGet, apiPost, apiPatch, apiDelete } from './http';
import type { SoftwareRequirement } from '../types';

export interface CreateSoftwareRequirementData {
    description: string;
    id_role: number;
}

export const softwareRequirementsApi = {
    list:   ()                                => apiGet<SoftwareRequirement[]>('/software-requirements'),
    byRole: (id_role: number)                 => apiGet<SoftwareRequirement[]>(`/software-requirements/role/${id_role}`),
    create: (data: CreateSoftwareRequirementData) => apiPost<SoftwareRequirement>('/software-requirements', data),
    update: (id: number, data: Partial<SoftwareRequirement>) => apiPatch<SoftwareRequirement>(`/software-requirements/${id}`, data),
    remove: (id: number | string)             => apiDelete<{ ok: boolean }>(`/software-requirements/${id}`),
};