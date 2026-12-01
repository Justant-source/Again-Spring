import { api } from '@/lib/api/client';

/**
 * X 원글(story-scoop) 성과 — 어드민 마케팅 통계 탭.
 *
 * 원글 → 노출 → 링크 클릭 → 실사람 방문을 원글별로 잇고, 같은 값을 14일 창으로 묶어
 * 링크 위치(자기답글/프로필)와 하루 원글 수를 창끼리 비교한다.
 * 서버 응답 형태는 `backend/.../marketing/XOriginalPostReportService.ReportDto`가 SSOT다.
 *
 * 수집되지 않은 지표는 0이 아니라 null이다.
 */

export interface XOriginalPostRow {
  actionId: number;
  postedAt: string;
  postedDateKst: string;
  postId: string | null;
  title: string | null;
  tweetId: string | null;
  tweetUrl: string | null;
  /** REPLY(자기답글 링크) / PROFILE(링크 답글 없음) */
  placement: string;
  linkTweetId: string | null;
  impressions: number | null;
  likes: number | null;
  replies: number | null;
  reposts: number | null;
  profileVisits: number | null;
  linkImpressions: number | null;
  linkClicks: number | null;
  collectedAt: string | null;
  /** story_scoop 링크로 들어온 전체 페이지뷰(봇 포함) */
  landingHits: number;
  humanVisits: number;
  humanVisitors: number;
}

export interface XOriginalWindowRow {
  startKst: string;
  /** 미포함(exclusive) */
  endKst: string;
  /** REPLY / PROFILE / MIXED / (none) */
  placement: string;
  originals: number;
  activeDays: number;
  originalsPerActiveDay: number;
  measured: number;
  impressions: number | null;
  medianImpressions: number | null;
  linkClicksMeasured: number;
  linkClicks: number | null;
  scoopHumanVisitors: number;
  profileHumanVisitors: number;
  humansPerOriginal: number | null;
  humansPer1kImpressions: number | null;
}

export interface XOriginalsReport {
  windowDays: number;
  windows: XOriginalWindowRow[];
  posts: XOriginalPostRow[];
  /** X 프로필 웹사이트 칸에 넣을 UTM 주소 */
  profileUrl: string;
}

/** GET /api/admin/marketing/stats/x-originals?windowDays=14&windows=2 */
export async function getXOriginalsReport(
  windowDays: number = 14,
  windows: number = 2
): Promise<XOriginalsReport> {
  const res = await api.get<XOriginalsReport>('/api/admin/marketing/stats/x-originals', {
    params: { windowDays, windows },
  });
  return res.data;
}
