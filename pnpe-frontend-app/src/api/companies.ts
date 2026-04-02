import { apiRequest } from './client';
import { CompanyResponse } from '@/types';

export type CompanyRequestPayload = {
  name: string;
  sector?: string;
  city?: string;
  address?: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  partnershipNotes?: string;
  status?: string;
};

export const fetchCompanies = () =>
  apiRequest<CompanyResponse[]>('/api/companies');

export const fetchCompanyById = (id: number) =>
  apiRequest<CompanyResponse>(`/api/companies/${id}`);

export const createCompany = (payload: CompanyRequestPayload) =>
  apiRequest<CompanyResponse>('/api/companies', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export function getCompanyStatusMeta(status?: string | null) {
  switch ((status || '').toUpperCase()) {
    case 'PROSPECT':
      return {
        label: 'Prospect',
        textColor: '#9A6700',
        backgroundColor: '#FFF8E1',
        borderColor: '#F5D58B',
      };
    case 'ACTIVE_PARTNER':
      return {
        label: 'Partenaire actif',
        textColor: '#047857',
        backgroundColor: '#ECFDF5',
        borderColor: '#A7F3D0',
      };
    case 'LOW_COOPERATION':
      return {
        label: 'Faible coopération',
        textColor: '#B45309',
        backgroundColor: '#FFF7ED',
        borderColor: '#FED7AA',
      };
    case 'SUSPENDED':
      return {
        label: 'Suspendu',
        textColor: '#B91C1C',
        backgroundColor: '#FEF2F2',
        borderColor: '#FECACA',
      };
    case 'STRATEGIC_PARTNER':
      return {
        label: 'Partenaire stratégique',
        textColor: '#4338CA',
        backgroundColor: '#EEF2FF',
        borderColor: '#C7D2FE',
      };
    default:
      return {
        label: status || 'Non renseigné',
        textColor: '#334155',
        backgroundColor: '#F8FAFC',
        borderColor: '#CBD5E1',
      };
  }
}

export function sortCompaniesForOperationalView(items: CompanyResponse[]) {
  const score = (item: CompanyResponse) => {
    let total = 0;

    const status = (item.status || '').toUpperCase();

    if (status === 'STRATEGIC_PARTNER') total += 5;
    if (status === 'ACTIVE_PARTNER') total += 4;
    if (status === 'PROSPECT') total += 2;
    if (status === 'LOW_COOPERATION') total -= 1;
    if (status === 'SUSPENDED') total -= 3;

    total += Math.min(item.totalInterviews ?? 0, 10);
    total += Math.min((item.totalHires ?? 0) * 2, 12);

    return total;
  };

  return [...items].sort((a, b) => score(b) - score(a));
}