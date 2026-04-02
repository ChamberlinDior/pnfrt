import { Platform, Linking } from 'react-native';
import { apiRequest } from './client';
import { DocumentResponse } from '../types';

export type UploadDocumentParams = {
  documentType: string;
  side?: string;
  label?: string;
  documentNumber?: string;
};

export type UploadableFile = {
  uri: string;
  name: string;
  type?: string;
  file?: File;
};

const API_BASE =
  (typeof process !== 'undefined' && (process as any)?.env?.EXPO_PUBLIC_API_BASE_URL) ||
  'http://localhost:8080';

function normalizeBaseUrl(url: string) {
  return url.replace(/\/+$/, '');
}

function buildAbsoluteUrl(pathOrUrl?: string | null) {
  if (!pathOrUrl) return '';

  const base = normalizeBaseUrl(API_BASE);

  if (/^https?:\/\//i.test(pathOrUrl)) {
    return pathOrUrl;
  }

  if (pathOrUrl.startsWith('/')) {
    return `${base}${pathOrUrl}`;
  }

  return `${base}/${pathOrUrl.replace(/^\/+/, '')}`;
}

function encodeViewerTarget(url: string) {
  return encodeURIComponent(url);
}

function isOfficeKind(kind: string) {
  return ['word', 'spreadsheet', 'slides'].includes(kind);
}

export function buildDocumentPreviewUrl(document: Partial<DocumentResponse> & { id?: number }) {
  if (document.previewUrl) {
    return buildAbsoluteUrl(document.previewUrl);
  }

  if (document.id != null) {
    return `${normalizeBaseUrl(API_BASE)}/api/documents/${document.id}/preview`;
  }

  return '';
}

export function buildDocumentDownloadUrl(document: Partial<DocumentResponse> & { id?: number }) {
  if (document.downloadUrl) {
    return buildAbsoluteUrl(document.downloadUrl);
  }

  if (document.id != null) {
    return `${normalizeBaseUrl(API_BASE)}/api/documents/${document.id}/download`;
  }

  return '';
}

export function getDocumentExtension(document: Partial<DocumentResponse>) {
  if (document.extension) {
    return String(document.extension).toLowerCase();
  }

  const filename = document.originalFilename || '';
  const parts = filename.split('.');
  return parts.length > 1 ? parts.pop()!.toLowerCase() : '';
}

export function getDocumentKind(document: Partial<DocumentResponse>) {
  const mime = String(document.mimeType || '').toLowerCase();
  const ext = getDocumentExtension(document);

  if (
    mime.startsWith('image/') ||
    ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg'].includes(ext)
  ) {
    return 'image';
  }

  if (mime === 'application/pdf' || ext === 'pdf') {
    return 'pdf';
  }

  if (mime.startsWith('video/') || ['mp4', 'mov', 'webm', 'm4v'].includes(ext)) {
    return 'video';
  }

  if (
    mime.includes('word') ||
    mime.includes('officedocument.wordprocessingml') ||
    ['doc', 'docx'].includes(ext)
  ) {
    return 'word';
  }

  if (
    mime.includes('excel') ||
    mime.includes('spreadsheetml') ||
    ['xls', 'xlsx', 'csv'].includes(ext)
  ) {
    return 'spreadsheet';
  }

  if (
    mime.includes('powerpoint') ||
    mime.includes('presentationml') ||
    ['ppt', 'pptx'].includes(ext)
  ) {
    return 'slides';
  }

  if (mime.startsWith('text/') || ['txt', 'json', 'xml', 'html', 'htm', 'md'].includes(ext)) {
    return 'text';
  }

  return 'file';
}

export function isPreviewableDocument(document: Partial<DocumentResponse>) {
  const kind = getDocumentKind(document);

  if (['image', 'pdf', 'video', 'text'].includes(kind)) {
    return true;
  }

  if (Platform.OS === 'web' && isOfficeKind(kind)) {
    return true;
  }

  if (typeof document.previewable === 'boolean') {
    return document.previewable;
  }

  const mime = String(document.mimeType || '').toLowerCase();
  const ext = getDocumentExtension(document);

  if (mime.startsWith('image/')) return true;
  if (mime.startsWith('video/')) return true;
  if (mime.startsWith('text/')) return true;
  if (mime === 'application/pdf') return true;

  return [
    'pdf',
    'png',
    'jpg',
    'jpeg',
    'gif',
    'webp',
    'bmp',
    'svg',
    'mp4',
    'mov',
    'webm',
    'txt',
    'json',
    'xml',
    'html',
    'htm',
    'doc',
    'docx',
    'xls',
    'xlsx',
    'csv',
    'ppt',
    'pptx',
  ].includes(ext);
}

export function buildOfficeViewerUrl(document: Partial<DocumentResponse> & { id?: number }) {
  const kind = getDocumentKind(document);

  if (!isOfficeKind(kind)) {
    return '';
  }

  const downloadUrl = buildDocumentDownloadUrl(document);
  if (!downloadUrl) return '';

  if (kind === 'word' || kind === 'spreadsheet' || kind === 'slides') {
    return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeViewerTarget(downloadUrl)}`;
  }

  return '';
}

export function getPreferredDocumentViewerUrl(
  document: Partial<DocumentResponse> & { id?: number }
) {
  const kind = getDocumentKind(document);

  if (Platform.OS === 'web' && isOfficeKind(kind)) {
    return buildOfficeViewerUrl(document) || buildDocumentDownloadUrl(document);
  }

  return buildDocumentPreviewUrl(document) || buildDocumentDownloadUrl(document);
}

export const fetchDocuments = (ownerType: string, ownerId: number) =>
  apiRequest<DocumentResponse[]>(
    `/api/documents?ownerType=${encodeURIComponent(ownerType)}&ownerId=${ownerId}`
  );

export async function openDocument(document: Partial<DocumentResponse> & { id?: number }) {
  const targetUrl = getPreferredDocumentViewerUrl(document);

  if (!targetUrl) {
    throw new Error("Impossible de construire l’URL du document.");
  }

  if (Platform.OS === 'web') {
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
    return;
  }

  const downloadUrl = buildDocumentDownloadUrl(document) || targetUrl;
  const canOpen = await Linking.canOpenURL(downloadUrl);

  if (!canOpen) {
    throw new Error("Impossible d’ouvrir ce document depuis l’appareil.");
  }

  await Linking.openURL(downloadUrl);
}

export async function downloadDocument(document: Partial<DocumentResponse> & { id?: number }) {
  const url = buildDocumentDownloadUrl(document);

  if (!url) {
    throw new Error("Impossible de construire l’URL de téléchargement.");
  }

  if (Platform.OS === 'web') {
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }

  const canOpen = await Linking.canOpenURL(url);
  if (!canOpen) {
    throw new Error("Impossible de télécharger ce document depuis l’appareil.");
  }

  await Linking.openURL(url);
}

export async function uploadDocument(
  owner: 'pre-registration' | 'job-seeker',
  ownerId: number,
  file: UploadableFile,
  params: UploadDocumentParams
) {
  const form = new FormData();

  if (Platform.OS === 'web') {
    if (file.file) {
      form.append('file', file.file, file.name);
    } else {
      const response = await fetch(file.uri);
      const blob = await response.blob();
      form.append('file', blob, file.name);
    }
  } else {
    form.append(
      'file',
      {
        uri: file.uri,
        name: file.name,
        type: file.type || 'application/octet-stream',
      } as any
    );
  }

  form.append('documentType', params.documentType);
  form.append('side', params.side || 'NOT_APPLICABLE');

  if (params.label?.trim()) {
    form.append('label', params.label.trim());
  }

  if (params.documentNumber?.trim()) {
    form.append('documentNumber', params.documentNumber.trim());
  }

  const path =
    owner === 'pre-registration'
      ? `/api/documents/pre-registration/${ownerId}`
      : `/api/documents/job-seeker/${ownerId}`;

  return apiRequest<DocumentResponse>(
    path,
    {
      method: 'POST',
      body: form,
    },
    true
  );
}