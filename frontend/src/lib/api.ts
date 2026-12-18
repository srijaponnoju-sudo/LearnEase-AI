const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function getAccessToken(): string | null {
  return localStorage.getItem('learnease_access_token');
}

export function setTokens(access: string, refresh: string): void {
  localStorage.setItem('learnease_access_token', access);
  localStorage.setItem('learnease_refresh_token', refresh);
}

export function clearTokens(): void {
  localStorage.removeItem('learnease_access_token');
  localStorage.removeItem('learnease_refresh_token');
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAccessToken();
  const headers = new Headers(options.headers || {});
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const errData = await res.json();
      if (typeof errData.detail === 'string') msg = errData.detail;
    } catch {
      // ignore non-json error bodies
    }
    throw new ApiError(res.status, msg);
  }
  return res.json() as Promise<T>;
}

export async function apiDownloadOfflinePacks() {
  return apiRequest<{
    packs: Array<{
      pack_id: string;
      document_id: number;
      title: string;
      subject: string;
      is_sample_demo: boolean;
      pages: Array<{ page_number: number; chapter_title: string; text: string }>;
      offline_quizzes: Array<{
        question_id: string;
        topic: string;
        subject: string;
        difficulty: number;
        question_text: string;
        options: string[];
        expected_answer: string;
        hint: string;
        source_page?: number;
      }>;
    }>;
    flashcards: Array<{ id: number; topic: string; front: string; back: string; source_page?: number }>;
    offline_notice: string;
  }>('/offline/packs');
}
