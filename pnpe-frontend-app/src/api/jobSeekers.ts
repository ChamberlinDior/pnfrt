import { apiRequest } from './client';
import { JobSeekerResponse, JobSeekerStatus } from '@/types';

export type JobSeekerSearchParams = {
  keyword?: string;
};

export type JobSeekerStatusMeta = {
  label: string;
  textColor: string;
  backgroundColor: string;
  borderColor: string;
};

function normalizeKeyword(keyword?: string): string {
  return (keyword || '').trim();
}

export function buildJobSeekerSearchUrl(params?: JobSeekerSearchParams): string {
  const keyword = normalizeKeyword(params?.keyword);

  if (!keyword) {
    return '/api/job-seekers';
  }

  return `/api/job-seekers/search?keyword=${encodeURIComponent(keyword)}`;
}

/**
 * Liste complète des demandeurs d'emploi
 * Backend:
 * GET /api/job-seekers
 */
export const fetchJobSeekers = () =>
  apiRequest<JobSeekerResponse[]>('/api/job-seekers');

/**
 * Détail d’un demandeur
 * Backend:
 * GET /api/job-seekers/{id}
 */
export const fetchJobSeekerById = (id: number) =>
  apiRequest<JobSeekerResponse>(`/api/job-seekers/${id}`);

/**
 * Recherche demandeur par mot-clé
 * Backend:
 * GET /api/job-seekers/search?keyword=...
 */
export const searchJobSeekers = (keyword: string) =>
  apiRequest<JobSeekerResponse[]>(
    `/api/job-seekers/search?keyword=${encodeURIComponent(normalizeKeyword(keyword))}`
  );

/**
 * Recherche intelligente :
 * - si keyword vide => liste complète
 * - sinon => recherche backend
 */
export const fetchJobSeekersByQuery = (params?: JobSeekerSearchParams) =>
  apiRequest<JobSeekerResponse[]>(buildJobSeekerSearchUrl(params));

/**
 * Helpers métier pour le front premium
 */

export function getJobSeekerFullName(item: Partial<JobSeekerResponse>): string {
  const firstName = item.firstName?.trim() || '';
  const lastName = item.lastName?.trim() || '';
  return `${firstName} ${lastName}`.trim();
}

export function getJobSeekerDisplayCode(item: Partial<JobSeekerResponse>): string {
  const dossier = item.dossierNumber?.trim();
  const open = item.openNumber?.trim();

  if (dossier && open) {
    return `${dossier} • ${open}`;
  }

  if (dossier) {
    return dossier;
  }

  if (open) {
    return open;
  }

  return 'Référence non disponible';
}

export function getJobSeekerStatusMeta(status?: JobSeekerStatus | string | null): JobSeekerStatusMeta {
  switch ((status || '').toUpperCase()) {
    case 'PRE_REGISTERED':
      return {
        label: 'Préinscrit',
        textColor: '#1D4ED8',
        backgroundColor: '#EFF6FF',
        borderColor: '#BFDBFE',
      };

    case 'PENDING_VALIDATION':
      return {
        label: 'En attente de validation',
        textColor: '#9A6700',
        backgroundColor: '#FFF8E1',
        borderColor: '#F5D58B',
      };

    case 'ACTIVE':
      return {
        label: 'Actif',
        textColor: '#047857',
        backgroundColor: '#ECFDF5',
        borderColor: '#A7F3D0',
      };

    case 'ACTION_PLAN_DEFINED':
      return {
        label: 'Plan défini',
        textColor: '#7C3AED',
        backgroundColor: '#F5F3FF',
        borderColor: '#DDD6FE',
      };

    case 'IN_PROCESS':
      return {
        label: 'En cours',
        textColor: '#0C56DB',
        backgroundColor: '#EEF4FF',
        borderColor: '#CFE0FF',
      };

    case 'TRAINING_ORIENTED':
      return {
        label: 'Orienté formation',
        textColor: '#6D28D9',
        backgroundColor: '#F5F3FF',
        borderColor: '#DDD6FE',
      };

    case 'TRAINING_IN_PROGRESS':
      return {
        label: 'Formation en cours',
        textColor: '#4338CA',
        backgroundColor: '#EEF2FF',
        borderColor: '#C7D2FE',
      };

    case 'INSERTED_PENDING_CONFIRMATION':
      return {
        label: 'Insertion à confirmer',
        textColor: '#B45309',
        backgroundColor: '#FFF7ED',
        borderColor: '#FED7AA',
      };

    case 'INSERTED_CONFIRMED':
      return {
        label: 'Insertion confirmée',
        textColor: '#15803D',
        backgroundColor: '#F0FDF4',
        borderColor: '#BBF7D0',
      };

    case 'INACTIVE':
      return {
        label: 'Inactif',
        textColor: '#475569',
        backgroundColor: '#F8FAFC',
        borderColor: '#CBD5E1',
      };

    case 'SUSPENDED':
      return {
        label: 'Suspendu',
        textColor: '#B91C1C',
        backgroundColor: '#FEF2F2',
        borderColor: '#FECACA',
      };

    case 'CLOSED':
      return {
        label: 'Clôturé',
        textColor: '#334155',
        backgroundColor: '#F8FAFC',
        borderColor: '#CBD5E1',
      };

    case 'RADIATED':
      return {
        label: 'Radié',
        textColor: '#991B1B',
        backgroundColor: '#FEF2F2',
        borderColor: '#FECACA',
      };

    default:
      return {
        label: status || 'Statut inconnu',
        textColor: '#334155',
        backgroundColor: '#F8FAFC',
        borderColor: '#CBD5E1',
      };
  }
}

export function isJobSeekerSelfRegistered(item?: Partial<JobSeekerResponse> | null): boolean {
  return !!item?.selfRegistered;
}

export function getJobSeekerNoShowCount(item?: Partial<JobSeekerResponse> | null): number {
  return Number(item?.noShowCount ?? 0);
}

export function hasAssignedCounselor(item?: Partial<JobSeekerResponse> | null): boolean {
  return !!item?.assignedAgentName?.trim();
}

export function getJobSeekerAgencyName(item?: Partial<JobSeekerResponse> | null): string {
  return item?.agencyName?.trim() || 'Agence non renseignée';
}

export function getJobSeekerAssignedAgentName(item?: Partial<JobSeekerResponse> | null): string {
  return item?.assignedAgentName?.trim() || 'Conseiller non assigné';
}

export function getJobSeekerPrimarySkill(item?: Partial<JobSeekerResponse> | null): string {
  return item?.primarySkill?.trim() || 'Compétence non renseignée';
}

export function getJobSeekerCity(item?: Partial<JobSeekerResponse> | null): string {
  return item?.city?.trim() || 'Ville non renseignée';
}

export function sortJobSeekersForOperationalView(items: JobSeekerResponse[]): JobSeekerResponse[] {
  const score = (item: JobSeekerResponse) => {
    let total = 0;
    const status = (item.status || '').toUpperCase();

    if (status === 'ACTIVE') total += 5;
    if (status === 'IN_PROCESS') total += 4;
    if (status === 'ACTION_PLAN_DEFINED') total += 4;
    if (status === 'TRAINING_ORIENTED') total += 3;
    if (status === 'TRAINING_IN_PROGRESS') total += 3;
    if (status === 'INSERTED_PENDING_CONFIRMATION') total += 2;
    if (status === 'INSERTED_CONFIRMED') total += 1;

    if (item.assignedAgentName) total += 2;
    if (item.primarySkill) total += 1;
    if (item.agencyName) total += 1;
    if ((item.noShowCount ?? 0) > 0) total -= Math.min(item.noShowCount ?? 0, 3);

    return total;
  };

  return [...items].sort((a, b) => score(b) - score(a));
}

export function filterJobSeekers(
  items: JobSeekerResponse[],
  filters?: {
    keyword?: string;
    status?: string;
    agencyName?: string;
    assignedAgentName?: string;
    selfRegistered?: boolean | null;
  }
): JobSeekerResponse[] {
  const keyword = normalizeKeyword(filters?.keyword).toLowerCase();
  const status = (filters?.status || '').trim().toUpperCase();
  const agencyName = (filters?.agencyName || '').trim().toLowerCase();
  const assignedAgentName = (filters?.assignedAgentName || '').trim().toLowerCase();

  return items.filter((item) => {
    const fullName = getJobSeekerFullName(item).toLowerCase();
    const dossierNumber = item.dossierNumber?.toLowerCase?.() || '';
    const openNumber = item.openNumber?.toLowerCase?.() || '';
    const phone = item.phone?.toLowerCase?.() || '';
    const email = item.email?.toLowerCase?.() || '';
    const city = item.city?.toLowerCase?.() || '';
    const skill = item.primarySkill?.toLowerCase?.() || '';

    const matchesKeyword =
      !keyword ||
      fullName.includes(keyword) ||
      dossierNumber.includes(keyword) ||
      openNumber.includes(keyword) ||
      phone.includes(keyword) ||
      email.includes(keyword) ||
      city.includes(keyword) ||
      skill.includes(keyword);

    const matchesStatus = !status || status === 'ALL' || (item.status || '').toUpperCase() === status;

    const matchesAgency =
      !agencyName ||
      agencyName === 'all' ||
      (item.agencyName || '').trim().toLowerCase() === agencyName;

    const matchesCounselor =
      !assignedAgentName ||
      assignedAgentName === 'all' ||
      (item.assignedAgentName || '').trim().toLowerCase() === assignedAgentName;

    const matchesSelfRegistered =
      filters?.selfRegistered == null || !!item.selfRegistered === filters.selfRegistered;

    return (
      matchesKeyword &&
      matchesStatus &&
      matchesAgency &&
      matchesCounselor &&
      matchesSelfRegistered
    );
  });
}