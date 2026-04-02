import { apiRequest } from './client';
import { DashboardSummary } from '@/types';

export const fetchDashboardSummary = () => apiRequest<DashboardSummary>('/api/dashboard/summary');
