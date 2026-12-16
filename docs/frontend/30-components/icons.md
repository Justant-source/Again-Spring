---
title: 아이콘 카탈로그 (frontend)
last_updated: 2026-12-16
---

# 아이콘 카탈로그

> 권위 구현: `frontend/components/shared/Icon.tsx` (Material Symbols 경로 데이터 한 벌).
> 라이선스: Material Symbols, Apache 2.0 — `frontend/public/licenses/MaterialSymbols-Apache-2.0.txt`.

## 정책

- 사용자 화면 아이콘은 `Icon` 한 벌만 쓴다. 파일마다 따로 그린 SVG 금지 (투표함, 점선 물음표, 겹친 점 같은 장식 SVG 삭제).
- 쓰는 곳: 하단 네비, 상단 검색·뒤로, 더보기, 닫기.
- 조회·댓글·투표 수는 아이콘이 아니라 글자로 쓴다.
- 채워진 변형(`homeFill`, `notificationsFill`, `editSquareFill`, `personFill`)은 네비 활성 상태에만 쓴다.
- 이모지 금지 (장식·기능 글리프 포함). 자동 검사: `npm run lint:emoji`.

## 사용

```tsx
import { Icon } from '@/components/shared/Icon';
<Icon name="search" size={20} />
```

## 아이콘 이름

| 이름 | 용도 |
|---|---|
| `search` | 상단 검색 |
| `arrowBack` | 뒤로 |
| `close` | 닫기 |
| `more` | 더보기 |
| `chevronRight` | 행 오른쪽 이동 표시 |
| `home` / `homeFill` | 광장 네비 |
| `notifications` / `notificationsFill` | 알림 네비 |
| `editSquare` / `editSquareFill` | 글쓰기 네비 |
| `person` / `personFill` | 내 활동 네비 |

*최종 갱신: 2026-12-16*
