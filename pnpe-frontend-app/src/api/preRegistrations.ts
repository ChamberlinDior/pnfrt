import { apiRequest } from './client';
import { PnpeCardResponse, PreRegistrationRequest, PreRegistrationResponse } from '../types';

export type AppointmentSlotResponse = string;

const PRE_REGISTRATION_BASE_PATH = '/api/pre-registrations';

export const fetchPublicAvailablePreRegistrationSlots = (date: string) =>
  apiRequest<AppointmentSlotResponse[]>(
    `${PRE_REGISTRATION_BASE_PATH}/available-slots?date=${encodeURIComponent(date)}`
  );

export const fetchInternalAvailablePreRegistrationSlots = (date: string) =>
  apiRequest<AppointmentSlotResponse[]>(
    `${PRE_REGISTRATION_BASE_PATH}/available-slots?date=${encodeURIComponent(date)}`
  );

export const createPublicPreRegistration = (payload: PreRegistrationRequest) =>
  apiRequest<PreRegistrationResponse>(PRE_REGISTRATION_BASE_PATH, {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const createInternalPreRegistration = (payload: PreRegistrationRequest) =>
  apiRequest<PreRegistrationResponse>(PRE_REGISTRATION_BASE_PATH, {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const fetchPreRegistrations = () =>
  apiRequest<PreRegistrationResponse[]>(PRE_REGISTRATION_BASE_PATH);

export const markReadyForCounselor = (
  id: number,
  counselorId: number,
  scannerUserId: number
) =>
  apiRequest<PreRegistrationResponse>(
    `${PRE_REGISTRATION_BASE_PATH}/${id}/ready-for-counselor?counselorId=${counselorId}&scannerUserId=${scannerUserId}`,
    {
      method: 'POST',
    }
  );

export const confirmCounselorConnection = (id: number, counselorId: number) =>
  apiRequest<PreRegistrationResponse>(
    `${PRE_REGISTRATION_BASE_PATH}/${id}/confirm-counselor-connection?counselorId=${counselorId}`,
    {
      method: 'POST',
    }
  );

export const validatePreRegistration = (id: number, counselorId: number) =>
  apiRequest<PreRegistrationResponse>(
    `${PRE_REGISTRATION_BASE_PATH}/${id}/validate?counselorId=${counselorId}`,
    {
      method: 'POST',
    }
  );

export const validateDocumentsByScanner = (id: number, scannerUserId: number) =>
  apiRequest<PreRegistrationResponse>(
    `${PRE_REGISTRATION_BASE_PATH}/${id}/validate-documents?scannerUserId=${scannerUserId}`,
    {
      method: 'POST',
    }
  );

export const fetchPnpeCardByPreRegistration = (preRegistrationId: number) =>
  apiRequest<PnpeCardResponse>(`/api/pnpe-cards/pre-registration/${preRegistrationId}`);