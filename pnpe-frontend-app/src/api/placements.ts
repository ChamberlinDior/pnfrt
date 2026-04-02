import { apiRequest } from './client';
import { PlacementResponse } from '@/types';

export type PlacementRequestPayload = {
  jobSeekerId: number;
  companyId: number;
  counselorId: number;
  interviewId?: number;
  positionTitle: string;
  startDate: string;
  contractType?: string;
  employmentStatus?: string;
  notes?: string;
};

export const fetchPlacements = async () => {
  console.log('[Placement API] GET /api/placements');
  const response = await apiRequest<PlacementResponse[]>('/api/placements');
  console.log('[Placement API] fetchPlacements success:', response);
  return response;
};

export const createPlacement = async (payload: PlacementRequestPayload) => {
  console.log('[Placement API] POST /api/placements payload:', payload);

  const response = await apiRequest<PlacementResponse>('/api/placements', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  console.log('[Placement API] createPlacement success:', response);
  return response;
};

export function getEmploymentStatusMeta(status?: string | null) {
  switch ((status || '').toUpperCase()) {
    case 'DECLARED':
      return {
        label: 'Déclaré',
        textColor: '#0C56DB',
        backgroundColor: '#EEF4FF',
        borderColor: '#CFE0FF',
      };
    case 'CONFIRMED':
      return {
        label: 'Confirmé',
        textColor: '#047857',
        backgroundColor: '#ECFDF5',
        borderColor: '#A7F3D0',
      };
    case 'FAILED':
      return {
        label: 'Échec',
        textColor: '#B91C1C',
        backgroundColor: '#FEF2F2',
        borderColor: '#FECACA',
      };
    case 'ENDED':
      return {
        label: 'Terminé',
        textColor: '#475569',
        backgroundColor: '#F8FAFC',
        borderColor: '#CBD5E1',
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

export function getContractTypeMeta(value?: string | null) {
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

export function sortPlacementsForOperationalView(items: PlacementResponse[]) {
  const score = (item: PlacementResponse) => {
    let total = 0;
    const status = (item.employmentStatus || '').toUpperCase();

    if (status === 'CONFIRMED') total += 6;
    if (status === 'DECLARED') total += 5;
    if (status === 'FAILED') total -= 3;
    if (status === 'ENDED') total -= 1;

    if ((item.contractType || '').toUpperCase() === 'CDI') total += 2;
    if ((item.contractType || '').toUpperCase() === 'CDD') total += 1;

    const startDate = item.startDate ? new Date(item.startDate).getTime() : 0;
    if (!Number.isNaN(startDate) && startDate > 0) {
      total += 1000000000 / Math.max(1, Math.abs(Date.now() - startDate));
    }

    return total;
  };

  return [...items].sort((a, b) => score(b) - score(a));
}