import { apiRequest } from './client';
import { TrainingProgramResponse } from '@/types';

export type TrainingProgramRequestPayload = {
  title: string;
  description?: string;
  trainerName?: string;
  location?: string;
  startDate?: string;
  endDate?: string;
  capacity?: number;
  status?: string;
  agencyId?: number;
};

export type TrainingEnrollmentRequestPayload = {
  trainingProgramId: number;
  jobSeekerId: number;
};

export const fetchTrainings = async () => {
  console.log('[Training API] GET /api/trainings');
  const response = await apiRequest<TrainingProgramResponse[]>('/api/trainings');
  console.log('[Training API] fetchTrainings success:', response);
  return response;
};

export const createTrainingProgram = async (payload: TrainingProgramRequestPayload) => {
  console.log('[Training API] POST /api/trainings payload:', payload);

  const response = await apiRequest<TrainingProgramResponse>('/api/trainings', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  console.log('[Training API] createTrainingProgram success:', response);
  return response;
};

export const enrollJobSeekerInTraining = async (payload: TrainingEnrollmentRequestPayload) => {
  console.log('[Training API] POST /api/trainings/enrollments payload:', payload);

  const response = await apiRequest<TrainingProgramResponse>('/api/trainings/enrollments', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  console.log('[Training API] enrollJobSeekerInTraining success:', response);
  return response;
};

export const enrollManyJobSeekersInTraining = async (
  trainingProgramId: number,
  jobSeekerIds: number[]
) => {
  console.log('[Training API] enrollManyJobSeekersInTraining start:', {
    trainingProgramId,
    jobSeekerIds,
  });

  const results: TrainingProgramResponse[] = [];

  for (const jobSeekerId of jobSeekerIds) {
    const response = await enrollJobSeekerInTraining({
      trainingProgramId,
      jobSeekerId,
    });
    results.push(response);
  }

  console.log('[Training API] enrollManyJobSeekersInTraining success:', results);
  return results;
};

export function getTrainingStatusMeta(status?: string | null) {
  switch ((status || '').toUpperCase()) {
    case 'DRAFT':
      return {
        label: 'Brouillon',
        textColor: '#1D4ED8',
        backgroundColor: '#EFF6FF',
        borderColor: '#BFDBFE',
      };
    case 'PLANNED':
      return {
        label: 'Planifiée',
        textColor: '#9A6700',
        backgroundColor: '#FFF8E1',
        borderColor: '#F5D58B',
      };
    case 'IN_PROGRESS':
      return {
        label: 'En cours',
        textColor: '#4338CA',
        backgroundColor: '#EEF2FF',
        borderColor: '#C7D2FE',
      };
    case 'COMPLETED':
      return {
        label: 'Terminée',
        textColor: '#047857',
        backgroundColor: '#ECFDF5',
        borderColor: '#A7F3D0',
      };
    case 'CANCELLED':
      return {
        label: 'Annulée',
        textColor: '#B91C1C',
        backgroundColor: '#FEF2F2',
        borderColor: '#FECACA',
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

export function sortTrainingsForOperationalView(items: TrainingProgramResponse[]) {
  const score = (item: TrainingProgramResponse) => {
    let total = 0;
    const status = (item.status || '').toUpperCase();

    if (status === 'IN_PROGRESS') total += 6;
    if (status === 'PLANNED') total += 5;
    if (status === 'DRAFT') total += 2;
    if (status === 'COMPLETED') total += 1;
    if (status === 'CANCELLED') total -= 3;

    const startDate = item.startDate ? new Date(item.startDate).getTime() : 0;
    if (!Number.isNaN(startDate) && startDate > 0) {
      total += 1000000000 / Math.max(1, Math.abs(Date.now() - startDate));
    }

    total += Number(item.enrollmentCount || 0) * 0.1;

    return total;
  };

  return [...items].sort((a, b) => score(b) - score(a));
}