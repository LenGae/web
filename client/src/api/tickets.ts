import { apiGet, apiPost, apiPatch, apiDelete } from './http';
import type { Ticket } from '../types';

export interface CreateTicketData {
    subject: string;
    sla_deadline?: string;
}

export const ticketsApi = {
    list:     ()               => apiGet<Ticket[]>('/tickets'),
    my:       ()               => apiGet<Ticket[]>('/tickets/my'),
    get:      (id: number)     => apiGet<Ticket>(`/tickets/${id}`),
    create:   (data: CreateTicketData) => apiPost<Ticket>('/tickets', data),
    assign:   (id: number, id_specialist: number) => apiPatch<Ticket>(`/tickets/${id}/assign`, { id_specialist }),
    setStatus:(id: number, status: string) => apiPatch<Ticket>(`/tickets/${id}/status`, { status }),
    update:   (id: number, data: Partial<Ticket>) => apiPatch<Ticket>(`/tickets/${id}`, data),
    remove:   (id: number | string)     => apiDelete<{ ok: boolean }>(`/tickets/${id}`),
};