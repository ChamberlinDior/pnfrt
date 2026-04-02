import { apiRequest } from './client';

export type CreateAgencyPayload = {
  code: string;
  name: string;
  city?: string;
  province?: string;
  address?: string;
  headquarters?: boolean;
  active?: boolean;
};

export type UpdateAgencyPayload = {
  code: string;
  name: string;
  city?: string;
  province?: string;
  address?: string;
  headquarters?: boolean;
  active?: boolean;
};

export type AgencyStatusUpdatePayload = {
  active: boolean;
};

export type CreateUserPayload = {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  profilePhotoUrl?: string;
  jobTitle?: string;
  password: string;
  roleName: string;
  departmentId?: number;
  status?: 'ACTIVE' | 'INACTIVE' | 'LOCKED';
  createAgentProfile?: boolean;
  agentCode?: string;
  counselor?: boolean;
  specialty?: string;
  monthlyTargetInsertions?: number;
  monthlyTargetInterviews?: number;
};

export type UpdateUserPayload = {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  profilePhotoUrl?: string;
  jobTitle?: string;
  password?: string;
  roleName?: string;
  departmentId?: number;
  status?: 'ACTIVE' | 'INACTIVE' | 'LOCKED';
  createAgentProfile?: boolean;
  agentCode?: string;
  counselor?: boolean;
  specialty?: string;
  monthlyTargetInsertions?: number;
  monthlyTargetInterviews?: number;
};

export type UserStatusUpdatePayload = {
  status: 'ACTIVE' | 'INACTIVE' | 'LOCKED';
};

export type AdminAgencyResponse = {
  id: number;
  code: string;
  name: string;
  city?: string | null;
  province?: string | null;
  address?: string | null;
  headquarters?: boolean | null;
  active?: boolean | null;
  usersCount?: number | null;
  departmentsCount?: number | null;
};

export type DepartmentOptionResponse = {
  id: number;
  name: string;
  type?: string | null;
};

export type RoleReferenceResponse = {
  id: number;
  name: string;
  label: string;
};

export type AdminUserResponse = {
  id: number;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone?: string | null;
  profilePhotoUrl?: string | null;
  jobTitle?: string | null;
  status?: string | null;
  roleId?: number | null;
  roleName?: string | null;
  roleLabel?: string | null;
  agencyId?: number | null;
  agencyCode?: string | null;
  agencyName?: string | null;
  departmentId?: number | null;
  departmentName?: string | null;
  agentProfileId?: number | null;
  agentCode?: string | null;
  counselor?: boolean | null;
  monthlyTargetInsertions?: number | null;
  monthlyTargetInterviews?: number | null;
  specialty?: string | null;
};

export const createAgency = (payload: CreateAgencyPayload) =>
  apiRequest<AdminAgencyResponse>('/api/admin/agencies', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const updateAgency = (agencyId: number, payload: UpdateAgencyPayload) =>
  apiRequest<AdminAgencyResponse>(`/api/admin/agencies/${agencyId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });

export const updateAgencyStatus = (agencyId: number, payload: AgencyStatusUpdatePayload) =>
  apiRequest<AdminAgencyResponse>(`/api/admin/agencies/${agencyId}/status`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });

export const fetchAdminAgencies = () =>
  apiRequest<AdminAgencyResponse[]>('/api/admin/agencies');

export const fetchAdminAgencyById = (agencyId: number) =>
  apiRequest<AdminAgencyResponse>(`/api/admin/agencies/${agencyId}`);

export const fetchAgencyDepartmentsByAdmin = (agencyId: number) =>
  apiRequest<DepartmentOptionResponse[]>(`/api/admin/agencies/${agencyId}/departments`);

export const createUserByAdmin = (agencyId: number, payload: CreateUserPayload) =>
  apiRequest<AdminUserResponse>(`/api/admin/agencies/${agencyId}/users`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const updateUserByAdmin = (userId: number, payload: UpdateUserPayload) =>
  apiRequest<AdminUserResponse>(`/api/admin/users/${userId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });

export const updateUserStatusByAdmin = (userId: number, payload: UserStatusUpdatePayload) =>
  apiRequest<AdminUserResponse>(`/api/admin/users/${userId}/status`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });

export const fetchAgencyUsersByAdmin = (agencyId: number) =>
  apiRequest<AdminUserResponse[]>(`/api/admin/agencies/${agencyId}/users`);

export const fetchAdminUserById = (userId: number) =>
  apiRequest<AdminUserResponse>(`/api/admin/users/${userId}`);

export const fetchAdminRoles = () =>
  apiRequest<RoleReferenceResponse[]>('/api/admin/roles');