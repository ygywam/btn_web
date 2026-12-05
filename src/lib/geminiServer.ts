import { NextResponse } from 'next/server';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
// ai.google.dev 공식 문서 기준 현행 권장 Flash 모델 상수
export const DEFAULT_GEMINI_TEXT_MODEL = 'gemini-3.5-flash-lite';

const PLACEHOLDER_KEY_MARKERS = [
  'your_gemini_api_key',
  'your_api_key',
  'placeholder',
  'example',
  'changeme',
];

export class GeminiUserApiError extends Error {
  status: number;
  needsUserKey?: boolean;

  constructor(status: number, message: string, needsUserKey = false) {
    super(message);
    this.name = 'GeminiUserApiError';
    this.status = status;
    this.needsUserKey = needsUserKey;
  }
}

export function validateGeminiApiKey(rawKey?: string | null): string | null {
  const trimmed = rawKey?.trim();
  if (!trimmed || trimmed.length < 15) return null;
  const lower = trimmed.toLowerCase();
  if (PLACEHOLDER_KEY_MARKERS.some((marker) => lower.includes(marker))) {
    return null;
  }
  return trimmed;
}

export function extractUserGeminiKeyFromRequest(req: Request): string | null {
  const headerKey = req.headers.get('x-gemini-api-key');
  return validateGeminiApiKey(headerKey);
}

async function resolveAvailableGeminiFlashModel(
  apiKey: string,
  excludedModel: string
): Promise<string | null> {
  try {
    const res = await fetch(`${GEMINI_API_BASE}/models`, {
      method: 'GET',
      headers: { 'x-goog-api-key': apiKey },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    const payload = await res.json();
    const models: Array<{ name?: string; supportedGenerationMethods?: string[] }> =
      Array.isArray(payload?.models) ? payload.models : [];

    const candidates = models
      .filter((m) => {
        const name = (m.name || '').replace(/^models\//, '').toLowerCase();
        const methods = Array.isArray(m.supportedGenerationMethods)
          ? m.supportedGenerationMethods
          : [];
        return (
          name &&
          name !== excludedModel.toLowerCase() &&
          name.includes('gemini') &&
          name.includes('flash') &&
          !name.includes('tts') &&
          !name.includes('image') &&
          !name.includes('audio') &&
          !name.includes('live') &&
          methods.includes('generateContent')
        );
      })
      .map((m) => (m.name || '').replace(/^models\//, ''));

    return candidates[0] || null;
  } catch {
    return null;
  }
}

/**
 * 사용자 개인 Gemini API 키로 텍스트 생성 요청
 */
export async function callGeminiTextWithKey(params: {
  apiKey: string;
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxOutputTokens?: number;
}): Promise<{ content: string; model: string }> {
  let model = process.env.GEMINI_TEXT_MODEL?.trim() || DEFAULT_GEMINI_TEXT_MODEL;

  const requestOnce = async (targetModel: string) => {
    const endpoint = `${GEMINI_API_BASE}/models/${encodeURIComponent(targetModel)}:generateContent`;
    return fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': params.apiKey,
      },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: params.systemPrompt }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: params.userPrompt }],
          },
        ],
        generationConfig: {
          temperature: params.temperature ?? 0.7,
          maxOutputTokens: params.maxOutputTokens ?? 2048,
        },
      }),
      signal: AbortSignal.timeout(25000),
    });
  };

  let res = await requestOnce(model);
  if (res.status === 404) {
    const fallback = await resolveAvailableGeminiFlashModel(params.apiKey, model);
    if (fallback) {
      model = fallback;
      res = await requestOnce(model);
    }
  }

  const rawText = await res.text();
  if (!res.ok) {
    if (res.status === 400 || res.status === 401 || res.status === 403) {
      throw new GeminiUserApiError(
        401,
        '입력하신 Gemini API 키가 유효하지 않거나 권한이 없습니다. 키를 다시 확인해 주세요.',
        true
      );
    }
    if (res.status === 429) {
      throw new GeminiUserApiError(
        429,
        'Gemini 무료 API 요청 한도에 도달했습니다. 잠시 후 다시 시도해 주세요.'
      );
    }
    throw new GeminiUserApiError(
      502,
      `Gemini AI 호출 중 오류가 발생했습니다 (HTTP ${res.status}).`
    );
  }

  const data = JSON.parse(rawText);
  const parts: Array<{ text?: string }> = data?.candidates?.[0]?.content?.parts || [];
  const text = parts
    .map((p) => (typeof p.text === 'string' ? p.text : ''))
    .join('\n')
    .trim();

  if (!text) {
    throw new GeminiUserApiError(502, 'Gemini AI가 응답을 생성하지 못했습니다.');
  }

  return { content: text, model };
}

export function toGeminiUserErrorResponse(err: unknown) {
  if (err instanceof GeminiUserApiError) {
    return NextResponse.json(
      { error: err.message, needsUserKey: Boolean(err.needsUserKey) },
      { status: err.status }
    );
  }
  const msg = err instanceof Error ? err.message : String(err);
  return NextResponse.json(
    { error: `AI 처리 중 오류가 발생했습니다: ${msg.slice(0, 150)}` },
    { status: 502 }
  );
}
