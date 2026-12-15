import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const DATA4LIBRARY_BASE = 'http://data4library.kr/api';

function isValidApiKey(raw?: string | null, placeholderToken?: string): boolean {
  const trimmed = raw?.trim();
  if (!trimmed || trimmed.length < 8) return false;
  const lower = trimmed.toLowerCase();
  if (placeholderToken && lower.includes(placeholderToken)) return false;
  if (lower.includes('placeholder') || lower.includes('example') || lower.includes('changeme')) {
    return false;
  }
  return true;
}

/**
 * ISBN 문자열에서 13자리 및 10자리 ISBN 분리 추출
 */
function extractIsbns(raw?: string): { isbn13: string; isbn10: string } {
  if (!raw) return { isbn13: '', isbn10: '' };
  const parts = String(raw).trim().split(/\s+/);
  let isbn13 = '';
  let isbn10 = '';
  for (const p of parts) {
    const clean = p.replace(/[^0-9Xx]/g, '').trim();
    if (clean.length === 13 && !isbn13) isbn13 = clean;
    else if (clean.length === 10 && !isbn10) isbn10 = clean;
  }
  return { isbn13, isbn10 };
}

/**
 * 국립중앙도서관 PAGE 문자열("267 p.", "약 640쪽 내외", "136")에서 숫자 쪽수 파싱
 */
function parsePageString(str?: string): number {
  if (!str) return 0;
  const s = String(str).trim();

  const pMatch = s.match(/(\d+)\s*(?:p|쪽|page)/i);
  if (pMatch) {
    const n = parseInt(pMatch[1], 10);
    if (n >= 10 && n <= 5000) return n;
  }

  const nums = s.match(/\d+/g);
  if (nums) {
    const valid = nums.map(Number).filter((n) => n >= 20 && n <= 3500);
    if (valid.length > 0) {
      return valid[valid.length - 1];
    }
  }
  return 0;
}

/**
 * 저자 문자열("홍길동 지음 ; 김철수 옮김" 등)을 깔끔한 배열/문자열로 정제
 */
function normalizeAuthors(raw?: string): { authorText: string; authorsArray: string[] } {
  if (!raw) return { authorText: '저자 미상', authorsArray: [] };
  const cleaned = String(raw).replace(/\s+/g, ' ').trim();
  if (!cleaned) return { authorText: '저자 미상', authorsArray: [] };
  const list = cleaned
    .split(/[,;]/)
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    authorText: cleaned,
    authorsArray: list.length > 0 ? list : [cleaned],
  };
}

/**
 * 국립중앙도서관(NL) 서지정보 API로 총 쪽수 조회 (ISBN13 -> ISBN10 -> 제목 폴백)
 */
async function fetchTotalPagesFromNL(
  isbn13: string,
  isbn10: string,
  title?: string,
  nlKey?: string,
  isbn13Only = false
): Promise<number> {
  if (!nlKey) return 0;

  const queryByIsbn = async (isbn: string): Promise<number> => {
    if (!isbn) return 0;
    try {
      const url = `https://www.nl.go.kr/seoji/SearchApi.do?cert_key=${encodeURIComponent(nlKey)}&result_style=json&page_no=1&page_size=5&isbn=${encodeURIComponent(isbn)}`;
      const res = await fetch(url, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(2500) });
      if (!res.ok) return 0;
      const data = await res.json();
      const docs = data.docs || data.item || [];
      for (const d of docs) {
        const page = parsePageString(d.PAGE || d.FORM_DETAIL || d.FORM);
        if (page > 0) return page;
      }
    } catch {
      // 네트워크 오류·타임아웃 시 다음 단계 진행
    }
    return 0;
  };

  let pages = await queryByIsbn(isbn13);
  if (pages > 0 || isbn13Only) return pages;

  pages = await queryByIsbn(isbn10);
  if (pages > 0) return pages;

  if (title) {
    try {
      const cleanTitle = title
        .replace(/\([^)]*\)|\[[^\]]*\]/g, '')
        .replace(/[:：].*$/, '')
        .trim()
        .slice(0, 30);
      if (cleanTitle.length >= 2) {
        const url = `https://www.nl.go.kr/seoji/SearchApi.do?cert_key=${encodeURIComponent(nlKey)}&result_style=json&page_no=1&page_size=5&title=${encodeURIComponent(cleanTitle)}`;
        const res = await fetch(url, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(2500) });
        if (res.ok) {
          const data = await res.json();
          const docs = data.docs || data.item || [];
          for (const d of docs) {
            const page = parsePageString(d.PAGE || d.FORM_DETAIL || d.FORM);
            if (page > 0) return page;
          }
        }
      }
    } catch {
      // 제목 검색 오류 무시
    }
  }

  return 0;
}

/**
 * 도서관 정보나루 srchDtlList로 단일 ISBN 상세 정보 조회 (설명·표지 보완용)
 */
async function fetchDetailFromData4Library(
  isbn13: string,
  authKey: string
): Promise<{ description?: string; bookImageURL?: string; bookname?: string; authors?: string; publisher?: string } | null> {
  if (!isbn13) return null;
  try {
    const url = `${DATA4LIBRARY_BASE}/srchDtlList?authKey=${encodeURIComponent(authKey)}&isbn13=${encodeURIComponent(isbn13)}&loaninfoYN=N&format=json`;
    const res = await fetch(url, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(2500) });
    if (!res.ok) return null;
    const data = await res.json();
    const detailList = data?.response?.detail;
    const book = Array.isArray(detailList) ? detailList[0]?.book : detailList?.book;
    if (!book) return null;
    return {
      description: book.description || '',
      bookImageURL: book.bookImageURL || '',
      bookname: book.bookname || '',
      authors: book.authors || '',
      publisher: book.publisher || '',
    };
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get('action');

  const d4lKey = process.env.DATA4LIBRARY_API_KEY?.trim();
  const nlKey = process.env.NL_API_KEY?.trim();
  const hasD4l = isValidApiKey(d4lKey, 'your_data4library');
  const hasNl = isValidApiKey(nlKey, 'your_nl');

  // 0. API 연결 상태 확인 (키 원문 노출 없이 연결 여부만 반환, 캐시 금지)
  if (action === 'status') {
    return NextResponse.json(
      { ok: true, data4libraryConnected: hasD4l, nlConnected: hasNl },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  }

  // 1. 단일 도서 쪽수만 국립중앙도서관에서 재조회
  if (action === 'fetch_pages') {
    const rawIsbn = searchParams.get('isbn') || '';
    const title = searchParams.get('title') || '';
    const { isbn13, isbn10 } = extractIsbns(rawIsbn);

    if (!hasNl || !nlKey) {
      return NextResponse.json({ ok: false, pages: 0 });
    }
    const pages = await fetchTotalPagesFromNL(isbn13, isbn10, title, nlKey, false);
    return NextResponse.json({ ok: true, pages });
  }

  // 2. 도서 검색 (도서관 정보나루 srchBooks / srchDtlList + 국립중앙도서관 쪽수 연동)
  const query = searchParams.get('query');
  if (!query || !query.trim()) {
    return NextResponse.json({ error: '검색어를 입력해 주세요.' }, { status: 400 });
  }

  if (hasD4l && d4lKey) {
    try {
      const trimmedQuery = query.trim();
      const isIsbn = /^[0-9Xx-]{10,17}$/.test(trimmedQuery.replace(/\s/g, ''));
      const cleanIsbn = trimmedQuery.replace(/-/g, '');

      let rawDocs: any[] = [];

      if (isIsbn && cleanIsbn.length === 13) {
        const detail = await fetchDetailFromData4Library(cleanIsbn, d4lKey);
        if (detail && detail.bookname) {
          rawDocs = [{ ...detail, isbn13: cleanIsbn }];
        }
      }

      if (rawDocs.length === 0) {
        // 정보나루 srchBooks는 keyword 대신 title/author 파라미터로 조회해야 정확한 제목·저자 검색이 동작함
        const fetchByParam = async (paramName: 'title' | 'author', size: number) => {
          const searchUrl = `${DATA4LIBRARY_BASE}/srchBooks?authKey=${encodeURIComponent(d4lKey)}&${paramName}=${encodeURIComponent(trimmedQuery)}&pageNo=1&pageSize=${size}&format=json`;
          const response = await fetch(searchUrl, {
            cache: 'no-store',
            signal: AbortSignal.timeout(8000),
          });
          if (!response.ok) {
            throw new Error(`도서관 정보나루 API 응답 오류: ${response.status}`);
          }
          const data = await response.json();
          const errorMsg = data?.response?.error;
          if (errorMsg) {
            throw new Error(`도서관 정보나루 오류: ${errorMsg}`);
          }
          const docs = Array.isArray(data?.response?.docs) ? data.response.docs : [];
          return docs.map((entry: any) => entry?.doc || entry).filter(Boolean);
        };

        const [titleDocs, authorDocs] = await Promise.all([
          fetchByParam('title', 10),
          fetchByParam('author', 5).catch(() => []),
        ]);

        const seen = new Set<string>();
        for (const doc of [...titleDocs, ...authorDocs]) {
          const key = String(doc.isbn13 || `${doc.bookname}-${doc.authors}`).trim();
          if (key && !seen.has(key)) {
            seen.add(key);
            rawDocs.push(doc);
          }
        }
        rawDocs = rawDocs.slice(0, 12);
      }

      // 상세 설명/표지 보완 및 NL 쪽수 보강 전체에 3.5초 상한을 두어 지연 시 즉시 목록 반환
      let nlTimedOut = false;
      const detailMap = new Map<
        number,
        { description?: string; bookImageURL?: string; bookname?: string; authors?: string; publisher?: string } | null
      >();
      const pageMap = new Map<number, number>();

      if (rawDocs.length > 0) {
        const enrichPromise = Promise.all(
          rawDocs.map(async (item: any, idx: number) => {
            const { isbn13, isbn10 } = extractIsbns(item.isbn13 || item.isbn);
            const title = String(item.bookname || item.title || '').trim();
            const hasThumb = Boolean(String(item.bookImageURL || '').trim());
            const hasDesc = Boolean(String(item.description || '').trim());

            const [detail, totalPages] = await Promise.all([
              !isIsbn && idx < 6 && isbn13 && (!hasDesc || !hasThumb)
                ? fetchDetailFromData4Library(isbn13, d4lKey)
                : Promise.resolve(null),
              hasNl && nlKey
                ? fetchTotalPagesFromNL(isbn13, isbn10, title, nlKey, true)
                : Promise.resolve(0),
            ]);

            detailMap.set(idx, detail);
            pageMap.set(idx, totalPages);
          })
        ).then(() => 'done' as const);

        const timeoutPromise = new Promise<'timeout'>((resolve) =>
          setTimeout(() => resolve('timeout'), 3500)
        );
        const outcome = await Promise.race([enrichPromise, timeoutPromise]);
        if (outcome === 'timeout') {
          nlTimedOut = true;
        }
      }

      const enrichedBooks = rawDocs.map((item: any, idx: number) => {
        const { isbn13, isbn10 } = extractIsbns(item.isbn13 || item.isbn);
        const title = String(item.bookname || item.title || '').trim();
        let thumbnail = String(item.bookImageURL || '').trim();
        let description = String(item.description || '').trim();
        const detail = detailMap.get(idx);
        const totalPages = pageMap.get(idx) || 0;

        if (detail) {
          if (!thumbnail && detail.bookImageURL) thumbnail = detail.bookImageURL;
          if (!description && detail.description) description = detail.description;
        }

        const { authorText, authorsArray } = normalizeAuthors(item.authors);

        return {
          title,
          authors: authorsArray,
          author: authorText,
          publisher: String(item.publisher || '출판사 미상').trim(),
          thumbnail,
          coverUrl: thumbnail,
          isbn: isbn13 || isbn10 || '',
          isbn13,
          isbn10,
          total_pages: totalPages,
          totalPages,
          contents: description,
          description,
          publication_year: item.publication_year || '',
        };
      });

      return NextResponse.json({
        documents: enrichedBooks,
        books: enrichedBooks,
        meta: {
          is_end: true,
          pageable_count: enrichedBooks.length,
          total_count: enrichedBooks.length,
        },
        sourceEngine: 'data4library+nl',
        nlTimedOut,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      const isTimeout = msg.includes('timeout') || msg.includes('aborted');
      console.error('도서관 정보나루 도서 검색 실패:', err);
      if (isTimeout) {
        return NextResponse.json(
          { error: '도서 검색 응답이 지연되고 있습니다. 잠시 후 다시 시도하거나 직접 등록을 이용해 주세요.' },
          { status: 504 }
        );
      }
      return NextResponse.json(
        { error: '도서 검색 중 일시적인 오류가 발생했습니다. 직접 등록을 이용해 주세요.' },
        { status: 502 }
      );
    }
  }

  // API 키 미설정 로컬 테스트 환경을 위한 샘플 폴백
  const mockBooks = [
    {
      title: `${query}와 삶의 주파수`,
      authors: ['김북튜너'],
      author: '김북튜너',
      publisher: '튜닝출판사',
      thumbnail: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=300&q=80',
      coverUrl: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=300&q=80',
      total_pages: 280,
      totalPages: 280,
    },
    {
      title: `의미 있는 독서법: ${query}`,
      authors: ['이독서', '박사유'],
      author: '이독서, 박사유',
      publisher: '생각정원',
      thumbnail: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=300&q=80',
      coverUrl: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=300&q=80',
      total_pages: 320,
      totalPages: 320,
    },
    {
      title: `하루 10분 문장 수집 (${query} 편)`,
      authors: ['최문장'],
      author: '최문장',
      publisher: '문장과서재',
      thumbnail: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?w=300&q=80',
      coverUrl: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?w=300&q=80',
      total_pages: 240,
      totalPages: 240,
    },
  ];

  return NextResponse.json({
    documents: mockBooks,
    books: mockBooks,
    meta: { is_end: true, pageable_count: 3, total_count: 3 },
    sourceEngine: 'mock',
  });
}
