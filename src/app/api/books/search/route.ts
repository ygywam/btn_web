import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * 카카오 ISBN 문자열(예: "1161571183 9791161571188")에서 13자리 및 10자리 ISBN 분리 추출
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
 * 국립중앙도서관(NL) 서지정보 API로 총 쪽수 조회 (ISBN13 -> ISBN10 -> 제목 폴백)
 */
async function fetchTotalPagesFromNL(
  isbn13: string,
  isbn10: string,
  title?: string,
  nlKey?: string
): Promise<number> {
  if (!nlKey) return 0;

  const queryByIsbn = async (isbn: string): Promise<number> => {
    if (!isbn) return 0;
    try {
      const url = `https://www.nl.go.kr/seoji/SearchApi.do?cert_key=${encodeURIComponent(nlKey)}&result_style=json&page_no=1&page_size=5&isbn=${encodeURIComponent(isbn)}`;
      const res = await fetch(url, { next: { revalidate: 3600 } });
      if (!res.ok) return 0;
      const data = await res.json();
      const docs = data.docs || data.item || [];
      for (const d of docs) {
        const page = parsePageString(d.PAGE || d.FORM_DETAIL || d.FORM);
        if (page > 0) return page;
      }
    } catch {
      // 네트워크 오류 시 다음 단계 진행
    }
    return 0;
  };

  let pages = await queryByIsbn(isbn13);
  if (pages > 0) return pages;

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
        const res = await fetch(url, { next: { revalidate: 3600 } });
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

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get('action');

  const kakaoKey = process.env.KAKAO_REST_API_KEY;
  const nlKey = process.env.NL_API_KEY;

  // 0. API 연결 상태 확인 (키 원문은 절대 노출하지 않고 연결 여부 boolean만 반환)
  if (action === 'status') {
    const kakaoConnected = Boolean(kakaoKey && !kakaoKey.includes('your_kakao'));
    const nlConnected = Boolean(nlKey && !nlKey.includes('your_nl'));
    return NextResponse.json({ ok: true, kakaoConnected, nlConnected });
  }

  // 1. 단일 도서 쪽수만 국립중앙도서관에서 재조회
  if (action === 'fetch_pages') {
    const rawIsbn = searchParams.get('isbn') || '';
    const title = searchParams.get('title') || '';
    const { isbn13, isbn10 } = extractIsbns(rawIsbn);

    if (!nlKey) {
      return NextResponse.json({ ok: false, pages: 0 });
    }
    const pages = await fetchTotalPagesFromNL(isbn13, isbn10, title, nlKey);
    return NextResponse.json({ ok: true, pages });
  }

  // 2. 도서 검색
  const query = searchParams.get('query');
  if (!query || !query.trim()) {
    return NextResponse.json({ error: '검색어를 입력해 주세요.' }, { status: 400 });
  }

  if (kakaoKey && kakaoKey !== 'your_kakao_rest_api_key') {
    try {
      const isIsbn = /^[0-9Xx-]{10,17}$/.test(query.replace(/\s/g, ''));
      const cleanQuery = query.replace(/-/g, '');
      const url = isIsbn
        ? `https://dapi.kakao.com/v3/search/book?target=isbn&query=${encodeURIComponent(cleanQuery)}`
        : `https://dapi.kakao.com/v3/search/book?query=${encodeURIComponent(query.trim())}&size=12`;

      const response = await fetch(url, {
        headers: {
          Authorization: `KakaoAK ${kakaoKey}`,
        },
      });

      if (!response.ok) {
        throw new Error(`카카오 API 응답 오류: ${response.status}`);
      }

      const data = await response.json();
      const rawDocuments = Array.isArray(data.documents) ? data.documents : [];

      const enrichedBooks = await Promise.all(
        rawDocuments.map(async (item: any) => {
          const { isbn13, isbn10 } = extractIsbns(item.isbn);
          const totalPages = nlKey
            ? await fetchTotalPagesFromNL(isbn13, isbn10, item.title, nlKey)
            : 0;

          return {
            ...item,
            isbn13,
            isbn10,
            total_pages: totalPages,
            totalPages,
            author: Array.isArray(item.authors) ? item.authors.join(', ') : '',
            coverUrl: item.thumbnail || '',
          };
        })
      );

      return NextResponse.json({
        ...data,
        documents: enrichedBooks,
        books: enrichedBooks,
        sourceEngine: 'kakao+nl',
      });
    } catch (err) {
      console.error('카카오 도서 검색 실패:', err);
      return NextResponse.json({ error: '도서 검색 중 오류가 발생했습니다.' }, { status: 500 });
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
