# 블라인드 UI 실측 명세

- `상태`: 진행 중 (Foundation 실측 완료 · 토큰 적용 완료, 화면별 적용 대기)
- `마지막 갱신`: 2026-12-16

## 0. 읽는 법

- 실측 대상: `https://www.teamblind.com/kr/` (홈), 글 상세 1건(`/kr/post/...`, 댓글 96개 중 일부), 로그인 경로(`/kr/login`은 "메인으로/이전 페이지로" 오류 화면이라 **실제 로그인 폼은 미실측**).
- 환경: Playwright chromium, `devices['iPhone 13']` (390px). 값은 `getComputedStyle` 기준.
- 블라인드 원본 로고·이미지·아이콘은 저장·사용하지 않는다. 아래 값은 색·수치만 옮긴 것이다.
- 충돌 규칙: 이 문서 > `docs/frontend/70-policy/design-system.md` (이번 트랙 한정, `blind-ui-redesign.md` 결정 준수).

## 1. 실측 값

### 1-1. 색

| 역할 | 실측 값 | 토큰 |
|---|---|---|
| 본문 글자 | `#222222` | `--B-ink` |
| 보조 글자(카테고리명·토픽명) | `#5F6B7C` | `--B-sub` |
| 메타(작성자·시간·조회·"메뉴 더보기") | `#94969B` | `--B-meta` |
| 행 구분선(글 리스트 `border-bottom`) | `#E6E8EF` 1px | `--B-line` |
| 댓글 구역 구분선·대댓글 행 테두리 | `#EEEEEE` 1px | `--B-line-soft` |
| 섹션 간 굵은 띠(토픽 블록 하단) | `#F2F2F3` 8px | `--B-band` |
| 입력 테두리·고스트 버튼 테두리 | `#D4D4D4` 1px | `--B-border` |
| 페이지 배경·헤더 | `#FFFFFF` | `--B-bg` |
| 대댓글 펼침 버튼·보조 면 | `#F8F8F8` | `--B-surface` |
| 브랜드 강조(로그인 버튼·주요 CTA) | `#FB5957` (hover/진한 면 `#DA3238`) | `--B-accent`, `--B-accent-dk` |
| 링크·팔로우 | `#007AFF`는 블라인드 전용 파랑 → **사용 안 함**. 다시봄은 `--B-ink` 밑줄 | — |
| 외부 링크 보조(푸터) | `#42424B` | `--B-foot` |

진영색은 블라인드와 무관하게 `--faction-author #C9785A` / `--faction-partner #5F8F76`만 투표 막대·진영 표시에 쓴다(결정 5).

### 1-2. 폰트

- 블라인드 실측 폰트: `Pretendard` (SIL OFL, 오픈 폰트). 프로젝트는 이미 `Noto Sans KR`을 로드하므로 **Noto Sans KR을 그대로 쓴다**(새 웹폰트 추가 없음). 폰트 패밀리 변수 `--font-sans` 유지.
- 가중치 매핑: Noto Sans KR 로드는 300/400/500/700. 블라인드 600은 **500**으로, 블라인드 700은 **700**으로 쓴다.
- 기준 크기: 본문 14px. 글 제목 16px. 토픽 헤더 18px. 상세 제목 20px.

| 역할 | 실측 | 적용 |
|---|---|---|
| 기본 본문(댓글·미리보기) | 14px / 400 / lh 20px | `text-[14px] leading-[20px] font-normal` |
| 리스트 글 제목 | 16px / 600 / lh 24px | `text-[16px] leading-[24px] font-medium`(500) |
| 토픽·섹션 헤더 | 18px / 600 / lh 24px | `text-[18px] leading-[24px] font-medium` |
| 상세 글 제목 | 20px / 700 / lh 28px | `text-[20px] leading-[28px] font-bold` |
| 메타·작성자 | 12px / 400 / lh 16px | `text-[12px] leading-[16px] text-[--B-meta]` |
| 탭·버튼 라벨 | 14px / 600 / lh 20px | `text-[14px] font-medium` |
| 소형 버튼(로그인) | 12px / 600 / lh 16px | `text-[12px] font-medium` |
| 카테고리 라벨 | 14px / 600 | `text-[14px] font-medium` |

### 1-3. 헤더 · 탭 · 하단 네비

- 헤더(sticky, `#FFFFFF`): 전체 높이 100px = 상단 줄 약 52px + 탭 줄 48px. 실측 좌측 로고 영역 `x 8, y 6, 40×41`(블라인드 로고 대신 **"다시봄" 텍스트 로고**로 교체). 로고 좌측 여백 16px.
- 검색 입력(실측): 높이 36px · 가로 254px · `border-radius 20px` · `border 1px #D4D4D4` · 좌측 패딩 36px(돋보기 아이콘 자리) · 우측 패딩 12px · 글자 14px.
- 검색 버튼 실측: 30×30 (아이콘 버튼).
- 로그인 버튼(실측): 64×32 · 배경 `#FB5957` · 흰 글자 12px/600 · `border-radius 4px`. 다시봄에서 로그인이 없을 때 자리는 비워둔다(사용자 UserChip 유지).
- 카테고리 탭 실측: 14px/600 · 비선택 `#5F6B7C` · 선택 `#18202A`(= 블라인드 진한 면, 다시봄은 `--B-ink`). 선택 탭 밑줄 2px `--B-ink`. 탭 간 간격 약 24px.
- 하단 네비: 위치·항목 유지, 스타일만. 활성 `--B-ink` 600, 비활성 `--B-sub`. 아이콘 20~22px, 라벨 11~12px. 구분선 상단 1px `--B-line`.

### 1-4. 리스트 행 (피드)

- 행: 좌우 패딩 16px, 상하 패딩 16px, 행 하단 1px `#E6E8EF`. 행 높이 약 119px(제목 1줄 + 미리보기 2줄 + 메타).
- 토픽 라벨(카테고리): 14px `#5F6B7C`, 제목 위 여백 4px.
- 제목: 16px/600 `#222`, 한 줄 생략, 여백 아래 4px.
- 미리보기: 본문 14px/400 `#222`, 2줄 클램프(다시봄 기존 2줄 유지).
- 메타: 12px `#94969B`, 작성자·시간·조회 사이 가운뎃점 구분.
- 섹션 사이 띠: 8px `#F2F2F3`.

### 1-5. 상세 · 댓글

- 상세 제목 20px/700 `#222`, lh 28px, 여백 상하 16px.
- 댓글 구역: 상단 1px `#EEEEEE`, 패딩 상단 23px. 댓글 헤더 `댓글 96` 14px `#222`, 정렬 드롭다운 14px.
- 댓글 본문: 14px/400 lh 20px `#222`. 댓글 행 패딩 상하 16px 좌우 16px(실측 기준 아님, 대댓글 들여쓰기 24px).
- 대댓글 펼침 버튼 `+ 대댓글 1개 더`: 높이 60px, 배경 `#F8F8F8`, 하단 1px `#EEEEEE`, 글자 14px `#222`.
- 댓글 입력 버튼(실측): 350×54, 좌측 패딩 48px, `border 1px #D4D4D4`, 글자 14px `#222`.
- 작성자 표시: 다시봄은 진영(작성자=피치 / 상대방=세이지)만 색으로 쓴다. AI 생성 콘텐츠 구분 표시는 유지.

### 1-6. 버튼 · 입력 · 아이콘

| 요소 | 실측 | 적용 |
|---|---|---|
| 주요 버튼 | 배경 `#FB5957`, 흰 글자 14px/600, radius 4px, 높이 40px | `bg-[--B-accent] text-white rounded-[4px] h-10` |
| 소형 버튼 | 높이 32px, 12px/600 | `h-8 text-[12px]` |
| 고스트 버튼 | 흰 배경, `border 1px #D4D4D4`, 14px/600, 높이 40px, radius 0 | `border-[--B-border] bg-white h-10 rounded-none` |
| 입력 | 높이 36px, radius 20px(검색), 테두리 `#D4D4D4` | `rounded-[20px] h-9 border-[--B-border]` |
| 아이콘 | 검색 돋보기 21px, stroke 1.7 | 기존 SVG 유지(크기 21) |
| 아이콘 기타 | 14~18px | 기존 SVG 유지 |

## 2. 화면별 적용 지침 (병렬 에이전트 공통)

공통 토큰은 `frontend/app/globals.css`의 `body.blind-ui` 블록에 있다. 기존 `--L-*`, `--P-*`, `--faction-*`, shadcn `--primary` 등은 **그대로 두되 `.blind-ui` 안에서만 재정의**한다. `/admin`은 `blind-ui` 클래스가 빠져 기존 값을 쓴다(외관 불변).

| 화면 | 적용 |
|---|---|
| 헤더·탭·검색(`BrandBar`, `SearchPanel`) | §1-3. 로고 텍스트 "다시봄", 검색창 둥글게, 탭 밑줄 |
| 피드 리스트 | §1-4. 흰 배경, 행 구분선 `--B-line`, 섹션 띠 `--B-band` |
| 진영 막대(`VoteBar`) | 막대 높이 8px, radius 4px, 색은 `--faction-author`/`--faction-partner` 유지. 퍼센트 글자는 막대 아래 12px |
| 글 상세·댓글 | §1-5. 제목 20/700, 댓글 구분선 `--B-line-soft` |
| 버튼·입력 | §1-6 |
| 홈 랜딩 | 구성 유지. 색·폰트·버튼만 §1 값 |
| 하단 네비 | 위치·항목 유지, 색·상단 구분선만 |
| 빈 상태·로딩 | 시봄이 캐릭터 유지 |
| 모달·시트(ConfirmDialog, DailyLimitModal, GuestInfoSheet) | 배경 `--B-bg`, 테두리 `--B-border`, 버튼 §1-6 |

## 3. 토큰 이름 (확정)

`frontend/app/globals.css`에 정의. Tailwind에서는 `blind-*` 색상 키로 노출(`frontend/tailwind.config.ts`의 `colors.blind`).

- `--B-bg` `#FFFFFF` · `--B-surface` `#F8F8F8` · `--B-band` `#F2F2F3`
- `--B-ink` `#222222` · `--B-sub` `#5F6B7C` · `--B-meta` `#94969B` · `--B-foot` `#42424B`
- `--B-line` `#E6E8EF` · `--B-line-soft` `#EEEEEE` · `--B-border` `#D4D4D4`
- `--B-accent` `#FB5957` · `--B-accent-dk` `#DA3238` · `--B-accent-fg` `#FFFFFF`

## 4. 미실측·한계

- 로그인 폼은 실측 실패(오류 화면). 로그인 화면은 §1-6 공통 원시 값만 적용.
- 피드 글 리스트의 실제 그리드는 홈 전체 높이만 측정(30051px). 리스트 행 실측은 대표 행 3개 기준.
- 블라인드 "AD", "기업 리뷰" 등 블라인드 고유 카테고리는 다시봄에 만들지 않는다(결정 3).
- 블라인드 html 루트 font-size가 측정상 낮게 나옴(body computed 6.25px 가 나오는 레이아웃). 다시봄은 px 기준을 그대로 쓴다.
- 스크린샷: `/tmp/claude-1000/s/899029366399/scratchpad/foundation/blind-home.png`, `blind-detail.png`, `blind-login.png` (블라인드 원본은 참고용. 레포 저장 금지).
