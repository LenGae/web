export interface Role {
    id_role: number;
    name: string;
    description: string | null;
}

export interface User {
    id_user: number;
    id_role: number;
    login: string;
    email: string | null;
    phone: string | null;
    age: number | null;
    education: string | null;
    created_at: string;
}

export interface Skill {
    id_skill: number;
    name: string;
    id_role: number;
}

export interface Task {
    id_task: number;
    name: string;
    id_role: number;
}

export interface WorkEnvironment {
    id_env: number;
    name: string;
    id_role: number;
}

export interface Motivation {
    id_motivation: number;
    description: string;
    id_role: number;
}

export interface SoftwareRequirement {
    id_req: number;
    description: string;
    id_role: number;
}

export interface SoftwareVersion {
    id_version: number;
    version: string;
    published_by: number;
    created_at: string;
}

export interface Ticket {
    id_ticket: number;
    id_user: number;
    id_specialist: number | null;
    subject: string;
    status: string;
    sla_deadline: string | null;
    created_at: string;
}

export interface Payment {
    id_payment: number;
    id_user: number;
    amount: number;
    status: string;
    paid_at: string;
}

export interface LogEntry {
    id_log: number;
    id_user: number | null;
    event: string;
    level: string;
    created_at: string;
}

export interface ApiResult<T> {
    status: number;
    ok: boolean;
    data: T;
}