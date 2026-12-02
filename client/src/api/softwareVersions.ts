import { apiGet, apiPost, apiPatch, apiDelete } from './http';
import type { SoftwareVersion } from '../types';

export const softwareVersionsApi = {
    list:   ()                => apiGet<SoftwareVersion[]>('/software-versions'),
    latest: ()                => apiGet<SoftwareVersion>('/software-versions/latest'),
    create: (version: string) => apiPost<SoftwareVersion>('/software-versions', { version }),
    update: (id: number, data: Partial<SoftwareVersion>) => apiPatch<SoftwareVersion>(`/software-versions/${id}`, data),
    remove: (id: number | string) => apiDelete<{ ok: boolean }>(`/software-versions/${id}`),
};