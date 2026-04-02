import { apiRequest } from './client';
import { CounselorActionResponse, CounselorPerformanceResponse } from '@/types';

export const fetchCounselorHistory = (jobSeekerId: number) =>
  apiRequest<CounselorActionResponse[]>(`/api/counselors/actions/job-seeker/${jobSeekerId}`);

export const fetchCounselorPerformance = (counselorId: number) =>
  apiRequest<CounselorPerformanceResponse>(`/api/counselors/${counselorId}/performance`);

export const createCounselorAction = (payload: Record<string, unknown>) =>
  apiRequest<CounselorActionResponse>('/api/counselors/actions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
