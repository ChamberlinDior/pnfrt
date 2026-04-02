import { apiRequest } from './client';
import { Agency, CounselorReference, Department } from '@/types';

export const fetchAgencies = () => apiRequest<Agency[]>('/api/references/agencies');
export const fetchDepartments = () => apiRequest<Department[]>('/api/references/departments');
export const fetchCounselors = () => apiRequest<CounselorReference[]>('/api/references/counselors');
