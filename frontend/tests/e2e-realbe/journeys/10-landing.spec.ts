/**
 * Journey 10: 홈 `/` (@mobile 태그 — 모바일에서도 검증)
 *
 * UI 개편 v2: 홈은 소개 페이지가 아니라 글 목록이다.
 * - 슬로건·알약·오늘의 사연 카드·"다시봄 광장" CTA 없음 (삭제)
 * - "지금 뜨는 사연" 순위 행(home-rank-row) → 사연 상세 이동
 * - 서버 렌더 첫 HTML에 순위 행의 상세 링크(와 제목)가 들어 있다 (검색 노출 유지, 설계 §9)
 */
import { test, expect } from '../support/no-llm-fixture'
import { HOME, SHELL } from '../support/selectors'

const BASE = process.env.E2E_BASE_URL ?? 'http://localhost:8090'

test.describe('Journey 10: 홈 글 목록', () => {

  test('@mobile 홈 — 공통 상단 + 순위 행 표시, 소개 문구 없음', async ({ page }) => {
    await page.goto(`${BASE}/`)
    await expect(page.locator(SHELL.brandBar)).toBeVisible({ timeout: 8_000 })
    await expect(page.getByText('지금 뜨는 사연')).toBeVisible()

    // 옛 소개 페이지 요소가 남아 있으면 안 된다
    await expect(page.getByText('나의 갈등,')).toHaveCount(0)
    await expect(page.getByText('혼자 판단하기')).toHaveCount(0)
    await expect(page.getByRole('button', { name: '다시봄 광장' })).toHaveCount(0)
    await expect(page.locator('[data-testid="landing-cta"]')).toHaveCount(0)
  })

  test('@mobile 홈 — 순위 행 클릭 → 사연 상세 이동 (/read 아님)', async ({ page }) => {
    await page.goto(`${BASE}/`)
    const row = page.locator(HOME.rankRow).first()
    const hasRow = await row.isVisible({ timeout: 8_000 }).catch(() => false)
    test.skip(!hasRow, '순위 행 없음 (데이터 없음 — 정상 상태)')
    await row.click()
    await page.waitForURL(/\/community\/[^/?]+$/, { timeout: 10_000 })
    expect(page.url()).not.toContain('/read')
  })

  test('홈 — 서버 렌더 HTML에 순위 행 상세 링크가 들어 있다', async ({ page, request }) => {
    await page.goto(`${BASE}/`)
    const row = page.locator(HOME.rankRow).first()
    const hasRow = await row.isVisible({ timeout: 8_000 }).catch(() => false)
    test.skip(!hasRow, '순위 행 없음 (데이터 없음 — 정상 상태)')

    const href = await row.getAttribute('href')
    expect(href).toMatch(/^\/community\/[^/?]+$/)

    const html = await (await request.get(`${BASE}/`)).text()
    expect(html).toContain(`href="${href}"`)
  })
})
