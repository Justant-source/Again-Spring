'use client';

import { useCallback, useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  getXOriginalsReport,
  type XOriginalsReport,
  type XOriginalWindowRow,
} from '@/lib/api/admin/xOriginals';

const PLACEMENT_LABEL: Record<string, string> = {
  REPLY: '자기답글',
  PROFILE: '프로필',
  MIXED: '섞임',
  '(none)': '—',
};

/** 수집 안 된 값(null)은 0이 아니라 "미수집"으로 보여 준다. */
function num(v: number | null | undefined): string {
  return v == null ? '미수집' : v.toLocaleString('ko-KR');
}

function ratio(v: number | null | undefined): string {
  return v == null ? '—' : v.toFixed(2);
}

function lastDay(endExclusive: string): string {
  const d = new Date(`${endExclusive}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

function windowLabel(w: XOriginalWindowRow): string {
  return `${w.startKst} ~ ${lastDay(w.endKst)}`;
}

/**
 * X 원글(story-scoop) 성과: 14일 창 비교 + 원글별 표.
 * 배경(2026-12-01): 실사람을 데려오는 유일한 경로인데 노출·클릭이 수집되지 않아
 * 링크 위치나 하루 원글 수를 바꿔도 비교할 수 없었다.
 */
export function XOriginalsPanel() {
  const [report, setReport] = useState<XOriginalsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setReport(await getXOriginalsReport(14, 2));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Card className="space-y-4 p-6" data-testid="x-originals-panel">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-gray-800">X 원글 성과 (사연 스쿱)</h3>
          <p className="mt-1 text-sm text-gray-500">
            원글 노출 → 링크 클릭 → 실사람 방문. 14일 창끼리 링크 위치와 하루 원글 수를
            비교합니다. 지표는 매일 07:10에 수집하며, 게시 후 20시간이 지난 글부터 잡힙니다.
          </p>
        </div>
        <Button variant="outline" onClick={() => void load()} disabled={loading}>
          새로고침
        </Button>
      </div>

      {error && (
        <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading && !report ? (
        <p className="text-sm text-gray-500">불러오는 중…</p>
      ) : report ? (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-testid="x-originals-windows">
              <thead>
                <tr className="border-b text-left text-xs text-gray-500">
                  <th className="py-2 pr-3">기간 (KST)</th>
                  <th className="py-2 pr-3">링크 위치</th>
                  <th className="py-2 pr-3 text-right">원글</th>
                  <th className="py-2 pr-3 text-right">하루 평균</th>
                  <th className="py-2 pr-3 text-right">노출 합</th>
                  <th className="py-2 pr-3 text-right">노출 중앙값</th>
                  <th className="py-2 pr-3 text-right">링크 클릭</th>
                  <th className="py-2 pr-3 text-right">답글 링크 방문자</th>
                  <th className="py-2 pr-3 text-right">프로필 링크 방문자</th>
                  <th className="py-2 pr-3 text-right">원글당 사람</th>
                  <th className="py-2 text-right">노출 1천당 사람</th>
                </tr>
              </thead>
              <tbody>
                {report.windows.map((w) => (
                  <tr key={w.startKst} className="border-b last:border-0">
                    <td className="py-2 pr-3 whitespace-nowrap">{windowLabel(w)}</td>
                    <td className="py-2 pr-3">{PLACEMENT_LABEL[w.placement] ?? w.placement}</td>
                    <td className="py-2 pr-3 text-right">
                      {w.originals}
                      <span className="text-xs text-gray-400"> ({w.activeDays}일)</span>
                    </td>
                    <td className="py-2 pr-3 text-right">{w.originalsPerActiveDay.toFixed(1)}</td>
                    <td className="py-2 pr-3 text-right">
                      {num(w.impressions)}
                      <span className="text-xs text-gray-400">
                        {' '}
                        ({w.measured}/{w.originals})
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-right">{num(w.medianImpressions)}</td>
                    <td className="py-2 pr-3 text-right">
                      {num(w.linkClicks)}
                      <span className="text-xs text-gray-400">
                        {' '}
                        ({w.linkClicksMeasured}/{w.originals})
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-right">{w.scoopHumanVisitors}</td>
                    <td className="py-2 pr-3 text-right">{w.profileHumanVisitors}</td>
                    <td className="py-2 pr-3 text-right">{ratio(w.humansPerOriginal)}</td>
                    <td className="py-2 text-right">{ratio(w.humansPer1kImpressions)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-gray-400">
            괄호 안은 (지표가 수집된 원글 / 전체 원글)입니다. 사람 = 봇 분류를 통과한 방문자.
            프로필 링크 방문은 원글 하나에 묶을 수 없어 기간으로만 셉니다.
          </p>

          {report.posts.length === 0 ? (
            <p className="text-sm text-gray-500" data-testid="x-originals-empty">
              이 기간에 게시된 원글이 없습니다.
            </p>
          ) : (
            <div className="max-h-96 overflow-auto">
              <table className="w-full text-sm" data-testid="x-originals-posts">
                <thead>
                  <tr className="border-b text-left text-xs text-gray-500">
                    <th className="py-2 pr-3">게시일</th>
                    <th className="py-2 pr-3">사연</th>
                    <th className="py-2 pr-3">링크</th>
                    <th className="py-2 pr-3 text-right">노출</th>
                    <th className="py-2 pr-3 text-right">좋아요</th>
                    <th className="py-2 pr-3 text-right">답글</th>
                    <th className="py-2 pr-3 text-right">프로필 방문</th>
                    <th className="py-2 pr-3 text-right">링크 클릭</th>
                    <th className="py-2 pr-3 text-right">유입(봇 포함)</th>
                    <th className="py-2 text-right">사람</th>
                  </tr>
                </thead>
                <tbody>
                  {report.posts.map((p) => (
                    <tr key={p.actionId} className="border-b last:border-0">
                      <td className="py-2 pr-3 whitespace-nowrap">{p.postedDateKst}</td>
                      <td className="max-w-xs truncate py-2 pr-3">
                        {p.tweetUrl ? (
                          <a
                            href={p.tweetUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-blue-600 hover:underline"
                          >
                            {p.title ?? p.postId ?? p.tweetId}
                          </a>
                        ) : (
                          (p.title ?? p.postId ?? '—')
                        )}
                      </td>
                      <td className="py-2 pr-3">{PLACEMENT_LABEL[p.placement] ?? p.placement}</td>
                      <td className="py-2 pr-3 text-right">{num(p.impressions)}</td>
                      <td className="py-2 pr-3 text-right">{num(p.likes)}</td>
                      <td className="py-2 pr-3 text-right">{num(p.replies)}</td>
                      <td className="py-2 pr-3 text-right">{num(p.profileVisits)}</td>
                      <td className="py-2 pr-3 text-right">{num(p.linkClicks)}</td>
                      <td className="py-2 pr-3 text-right">{p.landingHits}</td>
                      <td className="py-2 text-right">{p.humanVisitors}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="break-all text-xs text-gray-400">
            프로필 링크 방문을 정확히 세려면 X 프로필 웹사이트를 이 주소로 바꿔 주세요:{' '}
            <code>{report.profileUrl}</code>
          </p>
        </>
      ) : null}
    </Card>
  );
}
