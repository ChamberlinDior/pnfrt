import { API_BASE_URL } from '@/constants/config';
import { getToken } from '@/utils/storage';

async function buildHeaders(isFormData = false) {
  const token = await getToken();

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
}

function buildErrorMessage(status: number, rawText: string) {
  const text = rawText?.trim();

  if (!text) {
    return `Erreur API ${status}`;
  }

  try {
    const parsed = JSON.parse(text);

    if (typeof parsed === 'string') {
      return parsed;
    }

    if (parsed?.message) {
      return parsed.message;
    }

    if (parsed?.error) {
      return parsed.error;
    }

    return text;
  } catch {
    return text;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  isFormData = false
): Promise<T> {
  const headers = await buildHeaders(isFormData);
  const url = `${API_BASE_URL}${path}`;

  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        ...headers,
        ...(options.headers || {}),
      },
    });

    if (!response.ok) {
      const rawText = await response.text();
      throw new Error(buildErrorMessage(response.status, rawText));
    }

    if (response.status === 204) {
      return undefined as T;
    }

    const contentType = response.headers.get('content-type') || '';

    if (contentType.includes('application/json')) {
      return (await response.json()) as T;
    }

    return undefined as T;
  } catch (error: any) {
    const message = error?.message || '';

    if (
      message.includes('Network request failed') ||
      message.includes('Failed to fetch') ||
      message.includes('NetworkError')
    ) {
      throw new Error(
        `Impossible de joindre le backend PNPE à l’adresse ${url}. Vérifiez que le serveur Spring Boot est démarré, que l’IP est correcte, et que le téléphone/émulateur est sur le même réseau.`
      );
    }

    throw error;
  }
}