/**
 * OG 카드 JSX (Satori / next/og ImageResponse 용).
 *
 * Satori 제약: flexbox 서브셋만 (grid 없음, CSS var 없음, 웹폰트 없음).
 * 색은 사용자 화면 토큰(docs/_active/ui-overhaul-v2.md §4)과 같은 무채색만 쓴다.
 * 공유 미리보기는 투표 전에도 보이므로 비율(%)은 그리지 않고 참여 수만 보여준다.
 */
import type { OgPostData } from './fetchPostForOg';
import { OG_CAT_LABELS } from './fetchPostForOg';

const BRAND_INK = '#1A1A1A';
const BRAND_SUB = '#767676';
const BRAND_BG = '#FFFFFF';
const BRAND_LINE = '#EBEBEB';

// ── Satori는 React 없이 JSX만 소비 — 타입 alias ──────────────────
type CSSProp = Record<string, string | number>;

interface OgCardProps {
  /** null → fallback 카드 (비공개/삭제/오류) */
  data: OgPostData | null;
}

export function OgCard({ data }: OgCardProps) {
  // ── fallback 카드 ────────────────────────────────────────────────
  if (!data) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: '100%',
          height: '100%',
          background: BRAND_BG,
          padding: 64,
          fontFamily: 'NotoSansKR',
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <div style={{ display: 'flex', fontSize: 40, fontWeight: 700, color: BRAND_INK, marginBottom: 16 }}>
          다시봄
        </div>
        <div style={{ display: 'flex', fontSize: 22, color: BRAND_SUB, textAlign: 'center' }}>
          갈등 사연 커뮤니티
        </div>
        <div style={{ display: 'flex', marginTop: 24, fontSize: 18, color: BRAND_SUB }}>
          againspring.net
        </div>
      </div>
    );
  }

  const { title, category, totalVotes } = data;
  const catLabel = OG_CAT_LABELS[(category || '').toUpperCase()] ?? '기타';

  const pillStyle: CSSProp = {
    display: 'flex',
    alignItems: 'center',
    fontSize: 22,
    color: BRAND_SUB,
    fontWeight: 400,
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        background: BRAND_BG,
        padding: '60px 72px',
        fontFamily: 'NotoSansKR',
      }}
    >
      {/* 헤더: 브랜드명 + 카테고리 */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingBottom: 20,
          borderBottom: `1px solid ${BRAND_LINE}`,
        }}
      >
        <span style={{ display: 'flex', fontSize: 30, fontWeight: 700, color: BRAND_INK }}>
          다시봄
        </span>
        <span style={pillStyle}>{catLabel}</span>
      </div>

      {/* 제목 — 최대 2줄, 폰트 크기 캡 */}
      <div
        style={{
          display: 'flex',
          marginTop: 48,
          fontSize: title.length > 22 ? 44 : 52,
          fontWeight: 700,
          color: BRAND_INK,
          lineHeight: 1.35,
        }}
      >
        {title}
      </div>

      {/* 푸터: 참여 수 · 도메인 */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          marginTop: 'auto',
        }}
      >
        <span style={{ display: 'flex', fontSize: 24, color: BRAND_SUB }}>
          {totalVotes > 0 ? `${totalVotes.toLocaleString('ko-KR')}명 참여` : '아직 참여가 없어요'}
        </span>
        <span style={{ display: 'flex', fontSize: 22, color: BRAND_SUB }}>
          againspring.net
        </span>
      </div>
    </div>
  );
}
