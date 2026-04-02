import { apiRequest } from './client';
import { InterviewResponse } from '@/types';

export type InterviewRequestPayload = {
  jobSeekerId: number;
  companyId: number;
  agentProfileId: number;
  jobTitle: string;
  interviewDate: string;
  location?: string;
  mode?: string;
};

export type InterviewUpdatePayload = {
  status: string;
  feedback?: string;
  applicantFeedback?: string;
  companyFeedback?: string;
  noShowReason?: string;
  followUpDecision?: string;
  followUpAt?: string;
  proposedContractType?: string;
  hiredAt?: string;
};

export const fetchInterviews = () =>
  apiRequest<InterviewResponse[]>('/api/interviews');

export const createInterview = (payload: InterviewRequestPayload) =>
  apiRequest<InterviewResponse>('/api/interviews', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const updateInterviewStatus = (id: number, payload: InterviewUpdatePayload) =>
  apiRequest<InterviewResponse>(`/api/interviews/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });

export function getInterviewStatusMeta(status?: string | null) {
  switch ((status || '').toUpperCase()) {
    case 'SCHEDULED':
      return {
        label: 'Planifié',
        textColor: '#0C56DB',
        backgroundColor: '#EEF4FF',
        borderColor: '#CFE0FF',
      };
    case 'CONFIRMED':
      return {
        label: 'Confirmé',
        textColor: '#1D4ED8',
        backgroundColor: '#EFF6FF',
        borderColor: '#BFDBFE',
      };
    case 'COMPLETED':
      return {
        label: 'Terminé',
        textColor: '#047857',
        backgroundColor: '#ECFDF5',
        borderColor: '#A7F3D0',
      };
    case 'NO_SHOW':
      return {
        label: 'Absent',
        textColor: '#B91C1C',
        backgroundColor: '#FEF2F2',
        borderColor: '#FECACA',
      };
    case 'POSTPONED':
      return {
        label: 'Reporté',
        textColor: '#9A6700',
        backgroundColor: '#FFF8E1',
        borderColor: '#F5D58B',
      };
    case 'CANCELLED':
      return {
        label: 'Annulé',
        textColor: '#7C2D12',
        backgroundColor: '#FFF7ED',
        borderColor: '#FED7AA',
      };
    case 'REJECTED_BY_COMPANY':
      return {
        label: 'Refusé entreprise',
        textColor: '#991B1B',
        backgroundColor: '#FEF2F2',
        borderColor: '#FECACA',
      };
    case 'HIRED':
      return {
        label: 'Recruté',
        textColor: '#15803D',
        backgroundColor: '#F0FDF4',
        borderColor: '#BBF7D0',
      };
    case 'CLOSED_NO_FOLLOW_UP':
      return {
        label: 'Clôturé sans suite',
        textColor: '#475569',
        backgroundColor: '#F8FAFC',
        borderColor: '#CBD5E1',
      };
    default:
      return {
        label: status || 'Inconnu',
        textColor: '#334155',
        backgroundColor: '#F8FAFC',
        borderColor: '#CBD5E1',
      };
  }
}

export function getContractTypeLabel(value?: string | null) {
  switch ((value || '').toUpperCase()) {
    case 'CDI':
      return 'CDI';
    case 'CDD':
      return 'CDD';
    case 'STAGE':
      return 'Stage';
    case 'INTERIM':
      return 'Intérim';
    case 'FREELANCE':
      return 'Freelance';
    case 'AUTRE':
      return 'Autre';
    default:
      return value || 'Non renseigné';
  }
}

export function sortInterviewsForOperationalView(items: InterviewResponse[]) {
  const score = (item: InterviewResponse) => {
    let total = 0;
    const status = (item.status || '').toUpperCase();

    if (status === 'CONFIRMED') total += 6;
    if (status === 'SCHEDULED') total += 5;
    if (status === 'POSTPONED') total += 3;
    if (status === 'COMPLETED') total += 2;
    if (status === 'HIRED') total += 4;
    if (status === 'NO_SHOW') total -= 2;
    if (status === 'CANCELLED') total -= 3;
    if (status === 'CLOSED_NO_FOLLOW_UP') total -= 1;

    const interviewTime = new Date(item.interviewDate).getTime();
    const now = Date.now();
    const diff = Math.abs(interviewTime - now);

    if (!Number.isNaN(diff)) {
      total += Math.max(0, 1000000000 - diff) / 1000000000;
    }

    return total;
  };

  return [...items].sort((a, b) => score(b) - score(a));
}