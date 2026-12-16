# 디자인 시스템 — 다시봄 (사용자 화면, 2026-12-16 개편 반영)

> 이 문서는 사용자 화면(`/admin` 제외)의 시각 규칙 권위본이다. 값의 원본은 코드다:
> 색 `frontend/app/globals.css` `:root`(`--color-*`) · 모서리·글자 `body.app-ui` · 확장 `frontend/tailwind.config.ts`.
> 설계 근거와 결정 기록: [`docs/_active/ui-overhaul-v2.md`](../../_active/ui-overhaul-v2.md) (트랙 종료 시 이 문서로 승격 후 삭제).
> `/admin`은 기존 외관(Noto Sans KR, 관리자 색)을 그대로 쓴다. 이 문서 대상이 아니다.

---

## 1. 방향

**게시판형 커뮤니티로 읽히는 화면.** 소개 페이지처럼 보이지 않는다.

- 화면은 무채색. 버튼·탭 강조는 검정.
- 구분은 1px 선과 8px 띠로만 한다. 글과 폼을 카드로 감싸지 않는다. 그림자 없음.
- 다시봄의 특징은 네 곳에만 둔다: 글자 로고 "다시봄", "양쪽 글" 표시, "누구 말에 더 공감하세요?" 투표, 댓글의 "작성자 공감 / 상대방 공감" 라벨.
- 장식(점·배지·도장·일러스트·이모지)과 감성 문구(슬로건·감탄·비유)를 쓰지 않는다.

## 2. 색 토큰 (`app/globals.css` `:root`, Tailwind 이름)

| 토큰 | 값 | Tailwind | 용도 |
|---|---|---|---|
| `--color-bg` | `#FFFFFF` | `bg-bg` | 면 |
| `--color-band` | `#F4F4F4` | `bg-band` | 구역 띠 |
| `--color-ink` | `#1A1A1A` | `text-ink` | 본문 글자, 주요 버튼 면 |
| `--color-sub` | `#767676` | `text-sub` | 보조 글자, 메타 |
| `--color-line` | `#EBEBEB` | `border-line` | 구분선 |
| `--color-edge` | `#D0D0D0` | `border-edge` | 입력·버튼 테두리 |
| `--color-placeholder` | `#8A8A8A` | — | 입력 자리 표시 (입력 라벨을 대신하지 않는다) |
| `--color-author` | `#D9480F` | `text-author`, `bg-author` | 작성자 진영 (주황) |
| `--color-partner` | `#0B7A4B` | `text-partner`, `bg-partner` | 상대방 진영 (초록) |
| `--color-danger` | `#C62828` | `text-danger` | 오류·삭제 확인 |

- 진영색은 **투표 결과 막대와 진영 라벨에만** 쓴다. 글자 라벨("작성자", "상대방")을 항상 함께 쓴다. 색만으로 의미를 전달하지 않는다.
- 블라인드 빨강과 이전 피치·세이지 값은 쓰지 않는다. 자동 검사: `tests/unit/design/forbidden-patterns.spec.ts`.
- 관리자(`/admin`)는 이 토큰을 쓰지 않는다.

## 3. 글꼴·크기

- 글꼴: Pretendard Variable (SIL OFL 1.1), 자체 호스팅 `public/fonts/pretendard/`. 라이선스 `public/licenses/`.
- 굵기: 제목 600~700, 본문 400.
- 글자 크기: **13 / 14 / 15 / 16 / 18 / 21px**만 쓴다.
- 본문 줄간격은 1.5~1.6.

## 4. 모서리·간격·구분

| 항목 | 규칙 |
|---|---|
| 모서리 | 입력·버튼 6px (`rounded-md`/`rounded-sm`), 그 밖은 0. **알약(999px) 금지** |
| 그림자 | 없음 |
| 구분 | 1px `line` 선, 구역 사이 8px `band` 띠 |
| 누르는 영역 | 44px 이상 (390px 폭 기준 가로 넘침 0) |
| 최대 폭 | 데스크톱 단일 컬럼 640px |

## 5. 아이콘

- Material Symbols (Apache 2.0, 라이선스 `public/licenses/MaterialSymbols-Apache-2.0.txt`). 공통 컴포넌트 `components/shared/Icon.tsx` 한 벌.
- 쓰는 곳: 하단 네비, 상단 검색·뒤로, 더보기, 닫기.
- 조회·댓글·투표 수는 **글자로** 쓴다. 아이콘으로 바꾸지 않는다.
- 직접 그린 장식 SVG(투표함, 점선 물음표, 겹친 점 등)는 쓰지 않는다.

## 6. 문구

- 기능 이름만 쓴다. "시작할 이름을 알려주세요", "돌아오셨네요" 같은 감성 문구 금지.
- 입력칸은 **라벨**로 설명하고 placeholder로 라벨을 대신하지 않는다 (로그인·가입·비밀번호·게스트).
- 버튼 문구는 동작 그대로 쓴다: 글쓰기 저장은 상단 "등록".

## 7. 주요 화면 구조

| 화면 | 구조 |
|---|---|
| 공통 상단 (`brand-bar`) | 로고 "다시봄", 검색 버튼(aria-label "사연 검색"), 로그인. 그 아래 카테고리 탭 `/community?category=X` |
| 하단 네비 (`bottom-nav`) | 4개 항목 `nav-plaza`·`nav-notifications`·`nav-write-post`·`nav-activity` (순서 유지) |
| 홈 `/` | 지금 뜨는 사연 순위 (`home-rank-row`), 양쪽 글이 다 올라온 사연, 카테고리별 최신글. 슬로건·알약·큰 CTA 없음 |
| 광장 `/community` | 목록 행 `post-row`: 카테고리·제목·미리보기 2줄·글자 메타 한 줄. 비율 막대 없음 |
| 상세 `/community/[id]` | 작성자 글(`author-story`) → 상대방 글(`partner-story`) → 투표(`vote-section`) → 댓글(`comment-section`) → 같은 카테고리 글(`related-posts`). 상대방 글이 없으면 `invite-waiting` 줄 |
| 글쓰기 | 상단 "등록", 카테고리, 제목, 본문을 선으로만 나눔 |
| 로그인·가입·비밀번호·게스트 | 박스와 장식 없음. 라벨, 입력칸, 버튼 |
| 내 활동 | 목록형 (내 사연·투표한 글). 동작하지 않는 "저장" 탭 없음. 의견 보내기 `profile-feedback` |
| 하단 링크 | `app-footer` 안 `footer-feedback` ("의견 보내기") |
| `/community/[id]/read` | 일반 이동 경로에서 뺀 화면. 마케팅 캡처 의존 구조(`<p>`, 부모 구조, 본문 배경 대비)는 유지 |

## 8. 투표 (핵심 상호작용)

1. 투표 전에는 어디에도 공감 비율(%)을 보이지 않는다 (피드, 상세 SSR HTML, 프로필, 검색).
2. 투표 버튼은 `vote-section` 안의 `story-vote-btn-g`(작성자) / `story-vote-btn-r`(상대방).
3. 투표 후 결과 막대(`vote-result`)와 비율을 연다. 새로고침 뒤에도 결과가 유지된다.
4. 취소는 `vote-cancel-btn`으로만 한다. 같은 쪽 재클릭은 취소가 아니다.
5. 댓글 닉네임 옆 `comment-vote-side`에 투표한 쪽을 글자로 표시한다. 배포 기준 시각(`COMMENT_VOTE_SIDE_FROM`) 이전 댓글과 투표하지 않은 작성자는 표시하지 않는다.

## 9. 검사

- 자동: `npm run test` → `tests/unit/design/forbidden-patterns.spec.ts` (999px, `#FB5957`, `#C9785A`, `#5F8F76`, `/admin` 제외).
- e2e: `docs/frontend/70-policy/testing.md` 기준 `tests/e2e-realbe` 전체 통과.
- 수동: 390px·1280px에서 가로 넘침, 글자 대비 4.5:1 이상 확인.
