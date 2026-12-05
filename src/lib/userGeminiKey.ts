export const USER_GEMINI_KEY_STORAGE = 'booktuning_user_gemini_api_key';

/**
 * 사용자의 로컬 브라우저(localStorage)에서만 개인 Gemini API 키를 읽어옵니다.
 * 서버 DB에는 저장되지 않으며 운영자도 열람할 수 없습니다.
 */
export function getUserGeminiKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (localStorage.getItem(USER_GEMINI_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function saveUserGeminiKey(apiKey: string): void {
  if (typeof window === 'undefined') return;
  const cleaned = apiKey.trim();
  if (!cleaned) {
    localStorage.removeItem(USER_GEMINI_KEY_STORAGE);
  } else {
    localStorage.setItem(USER_GEMINI_KEY_STORAGE, cleaned);
  }
  window.dispatchEvent(new Event('booktuning-gemini-key-changed'));
}

export function clearUserGeminiKey(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(USER_GEMINI_KEY_STORAGE);
  window.dispatchEvent(new Event('booktuning-gemini-key-changed'));
}

export function buildAiRequestHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const userKey = getUserGeminiKey();
  if (userKey) {
    headers['x-gemini-api-key'] = userKey;
  }
  return headers;
}
