# 📚 북튜닝 (Book Tuning)

노션·구글 시트 종속성을 걷어내고 **Next.js 14 + Supabase(PostgreSQL)** 기반으로 구축한 반응형 소셜 독서 플랫폼입니다.  
기본 비공개 개인 서재를 중심으로 **홈 · 서재 · 피드 · 도감 · 통계** 5개 탭을 제공하며, AI 기능(독서노트·종합 감상문·성향 분석·책 사진 OCR)은 사용자가 자신의 **Google Gemini 무료 API 키**를 브라우저에만 저장해 연결하는 구조로 동작합니다.

---

## ✨ 주요 기능

### 1. 상단 5탭 구성
- **홈 (`HomeTab`)**
  - **도서관 정보나루 + 국립중앙도서관(NL) 하이브리드 도서 검색** 및 **직접 등록 모달(`ManualBookModal`)**
  - 검색 영역 내 **도서 검색 API(정보나루·NL) 연결 상태** 및 **개인 Gemini AI 연결 여부** 실시간 표시
  - **지금 읽는 책**: 24칸 세그먼트 진행률 바 및 현재/전체 쪽수 표시
  - **월별 독서기록 캘린더(`ReadingCalendarCard`)**: 별도 챌린지 테이블 없이 `posts.created_at` 날짜 기반으로 기록일을 표시하고, 우측 원형 게이지로 전체 완독 현황 제공
  - **최근 독서기록**: 내가 작성한 최신 독서일지·문장수집 요약
- **서재 (`LibraryDockTab`)**
  - 상단 요약 통계 바(읽고 있는 책 · 완독한 책 · 수집한 문장 클릭 시 세부 내역 모달)
  - 마우스 휠·드래그를 지원하는 **macOS Dock 스타일 가로 책장 프리뷰**
  - 상태 필터(`전체`, `읽는 중`, `완독`, `읽고 싶은`), 정렬(`최신순`, `진도율순`, `제목순`), 서재 내 검색
  - 카드별 `-5 / +5 / +10` 진도 조절 및 **진도율 100% 도달 시 자동 완독 처리**
- **피드**
  - 모든 기록은 **기본 비공개(`is_public: false`)**로 저장되며, 사용자가 공개로 설정한 기록만 피드에 노출
  - 이웃 독서가들의 공개 문장·단상 조회, 좋아요(공감), 실시간 댓글 지원
- **도감 (`DexTab`)**
  - 완독(`COMPLETED`) 도서의 표지 컬렉션과 완독 권수·누적 쪽수 요약
  - 표지 클릭 시 **도서 종합 AI 독서감상문 모달(`BookReportModal`)** 실행
- **통계 (`AnalyticsTab`)**
  - 완독 도서 수, 누적 읽은 쪽수, 많이 만난 작가 순위, 세부 내역 모달
  - **AI 독서 성향 분석 & 맞춤 도서 3권 추천**

### 2. 사용자 개인 Gemini 무료 API 키 연동 (로컬 브라우저 저장)
- 운영자가 별도의 AI 유료 API 키를 서버에 두지 않고, 사용자가 **Google AI Studio**에서 무료로 발급받은 Gemini API 키를 연결해 사용합니다.
- **개인정보·보안 원칙**: 입력한 API 키는 사용자의 **로컬 브라우저(`localStorage`)에만 저장**되며, 서버 데이터베이스에는 저장되지 않고 운영자도 열람할 수 없습니다.
- 상단 **`[AI 키]`** 버튼 또는 홈 검색 영역 **`[무료 AI 키 연결 방법]`**을 누르면 발급 방법(Google AI Studio)과 저장 방법을 안내하는 모달(`GeminiKeyModal`)이 열립니다.
- AI 텍스트 생성 및 책 사진 문자 인식(OCR)에는 공식 현행 권장 모델(`gemini-3.5-flash-lite`, 미지원 시 활성 Flash 모델 자동 탐색)을 사용합니다.

### 3. 사용법 가이드 & 보안·개인정보 보호
- **스포트라이트 코치마크 (`SpotlightCoachmark`)**: 홈·서재·피드·도감·통계 5개 탭의 주요 기능을 13단계로 안내합니다.
- **Supabase RLS(행 단위 보안)**: `profiles`, `books`, `posts`, `likes`, `comments` 테이블에 RLS 정책 및 `GRANT` 권한이 적용되어 타인의 비공개 기록을 DB 수준에서 격리합니다.
- **개인정보처리방침 (`/privacy`) 및 이용약관 (`/terms`)**: 최소 수집 원칙과 외부 API 비식별 전송 정책을 안내합니다.

---

## 🛠 기술 스택

- **프레임워크**: Next.js 14 (App Router), React 18, TypeScript
- **스타일·UI**: Tailwind CSS, Lucide React, Three.js (첫 진입 WebGL 셰이더 배경)
- **백엔드·인증**: Supabase (`@supabase/supabase-js`, `@supabase/ssr`), Google OAuth · 이메일 로그인
- **외부 API**:
  - 도서 검색 (운영자 제공): 도서관 정보나루 Open API(`srchBooks`·`srchDtlList`), 국립중앙도서관(NL) 서지정보 API
  - AI·OCR (사용자 브라우저 키 연동): Google Gemini API (`gemini-3.5-flash-lite`)

---

## ⚙️ 설치 및 실행 방법

### 1. 패키지 설치
```bash
npm install
```

### 2. Supabase 데이터베이스 설정
Supabase 프로젝트의 **SQL Editor**에서 [`docs/schema.sql`](docs/schema.sql) 전체를 실행하여 테이블(5종), `GRANT` 권한, RLS 정책을 생성합니다.

### 3. 환경변수 설정 (`.env.local` 또는 Vercel Environment Variables)
[`.env.example`](.env.example)을 참고해 아래 변수를 등록합니다.

| 변수명 | 필수 여부 | 설명 |
| :--- | :---: | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | **필수** | Supabase 프로젝트 URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **필수** | Supabase 공개 Anon Key |
| `DATA4LIBRARY_API_KEY` | **필수** | 운영자가 제공하는 도서관 정보나루 Open API 키 (`srchBooks`·`srchDtlList`) |
| `NL_API_KEY` | 선택(권장) | 국립중앙도서관 서지정보 API 키 (총 쪽수 자동 연동용) |

> 참고: AI 기능과 사진 OCR은 사용자가 브라우저에 직접 입력한 Gemini 무료 API 키로 동작하므로 서버 환경변수에 AI 키를 등록하지 않아도 됩니다.

### 4. 로컬 개발 서버 실행
```bash
npm run dev
```
실행 후 브라우저에서 `http://localhost:3000`으로 접속합니다.

---

## 📁 주요 디렉토리 구조

```text
booktuning-web/
├─ docs/
│  ├─ schema.sql          # Supabase 테이블 · GRANT · RLS 정책 SQL
│  ├─ ARCHITECTURE.md     # 시스템 아키텍처 문서
│  ├─ TASKS.md            # 작업 목록
│  └─ DECISIONS.md        # 설계 결정 기록
├─ src/
│  ├─ app/
│  │  ├─ page.tsx         # 5탭(홈·서재·피드·도감·통계) 메인 페이지
│  │  ├─ privacy/         # 개인정보처리방침 (/privacy)
│  │  ├─ terms/           # 이용약관 (/terms)
│  │  └─ api/
│  │     ├─ books/search/ # 정보나루+NL 도서 검색 및 연결 상태 확인
│  │     ├─ ai/           # sentiment · book-report · analytics
│  │     └─ ocr/          # 책 사진 문자 인식 (Gemini Vision)
│  ├─ components/         # HomeTab, LibraryDockTab, DexTab, ReadingCalendarCard, GeminiKeyModal 등
│  ├─ lib/                # supabase, auth, db, userGeminiKey, geminiServer 등
│  └─ types/database.ts   # DB 및 도서 타입 정의
└─ PROJECT.md
```
