/**
 * Journey 19: 광장형 검색 패널 (SearchPanel)
 *
 * - 검색 아이콘 클릭 → 검색 오버레이 열기
 * - 검색창에 쿼리 입력 → Enter → 결과 또는 공결과 상태
 * - 뒤로 가기/X 버튼 → 닫기
 * - 카테고리 변경 후 재검색
 */
import type { Page } from '@playwright/test'
import { test, expect } from '../support/no-llm-fixture'
import { SEARCH_BTN_NAME, BACK_BTN_NAME, SHELL } from '../support/selectors'

// 검색 입력: aria-label "사연 검색" (placeholder는 광장 범위에 따라 바뀐다). 뒤로·지우기는 aria-label로 찾는다.
const searchInput = (page: Page) => page.getByRole('textbox', { name: '사연 검색' })

const BASE = process.env.E2E_BASE_URL ?? 'http://localhost:8090'

test.describe('Journey 19: 검색 패널 (SearchPanel)', () => {

  test('검색 — 아이콘 클릭 시 오버레이 열림', async ({ page }) => {
    await page.goto(`${BASE}/community`)
    await expect(page.locator(SHELL.brandBar)).toBeVisible({ timeout: 8_000 })

    const searchBtn = page.getByRole('button', SEARCH_BTN_NAME)
    await expect(searchBtn).toBeVisible()
    await searchBtn.click()

    const input = searchInput(page)
    await expect(input).toBeVisible({ timeout: 3_000 })
  })

  test('검색 — 쿼리 입력 → Enter → 결과 로드 또는 공결과', async ({ page }) => {
    await page.goto(`${BASE}/community`)
    await expect(page.locator(SHELL.brandBar)).toBeVisible({ timeout: 8_000 })

    await page.getByRole('button', SEARCH_BTN_NAME).click()
    const input = searchInput(page)
    await expect(input).toBeVisible()

    await input.fill('테스트')
    await input.press('Enter')

    const emptyMsg = page.getByText('검색 결과가 없습니다')
    const resultCount = page.getByText(/[\d,]+건/)
    await expect(emptyMsg.or(resultCount).first()).toBeVisible({ timeout: 8_000 })
  })

  test('검색 — 최근 검색 목록 표시', async ({ page }) => {
    await page.goto(`${BASE}/community`)
    await expect(page.locator(SHELL.brandBar)).toBeVisible({ timeout: 8_000 })

    await page.getByRole('button', SEARCH_BTN_NAME).click()
    const input = searchInput(page)
    await input.fill('첫번째')
    await input.press('Enter')

    await expect(
      page.getByText('검색 결과가 없습니다').or(page.getByText(/[\d,]+건/)).first(),
    ).toBeVisible({ timeout: 8_000 })

    const backBtn = page.getByRole('button', BACK_BTN_NAME)
    await backBtn.click()
    await expect(page.locator('text=최근 검색')).toBeVisible({ timeout: 5_000 })
  })

  test('검색 — 뒤로 가기 버튼으로 닫기', async ({ page }) => {
    await page.goto(`${BASE}/community`)
    await expect(page.locator(SHELL.brandBar)).toBeVisible({ timeout: 8_000 })

    await page.getByRole('button', SEARCH_BTN_NAME).click()
    const input = searchInput(page)
    await expect(input).toBeVisible()

    const backBtn = page.getByRole('button', BACK_BTN_NAME)
    await backBtn.click()
    await expect(input).not.toBeVisible({ timeout: 3_000 })
  })

  test('검색 — X 버튼으로 검색어 지우기', async ({ page }) => {
    await page.goto(`${BASE}/community`)
    await expect(page.locator(SHELL.brandBar)).toBeVisible({ timeout: 8_000 })

    await page.getByRole('button', SEARCH_BTN_NAME).click()
    const input = searchInput(page)
    await expect(input).toBeVisible()

    await input.fill('테스트입력')
    const clearBtn = page.getByRole('button', { name: '검색어 지우기' })
    await expect(clearBtn).toBeVisible({ timeout: 3_000 })
    await clearBtn.click()
    await expect(input).toHaveValue('')
  })

  test('검색 — 한 글자는 검색하지 않고 안내', async ({ page }) => {
    await page.goto(`${BASE}/community`)
    await expect(page.locator(SHELL.brandBar)).toBeVisible({ timeout: 8_000 })

    await page.getByRole('button', SEARCH_BTN_NAME).click()
    const input = searchInput(page)
    await expect(input).toBeVisible()

    await input.fill('가')
    await input.press('Enter')

    await expect(page.getByText('검색어는 두 글자 이상 입력해 주세요')).toBeVisible({ timeout: 3_000 })
    await expect(page.getByText(/^[\d,]+건$/)).not.toBeVisible()
  })

  test('검색 — 카테고리별 검색 범위', async ({ page }) => {
    await page.goto(`${BASE}/community`)
    await expect(page.locator(SHELL.brandBar)).toBeVisible({ timeout: 8_000 })

    await page.getByRole('link', { name: '연인', exact: true }).click()
    await page.waitForURL(/category=COUPLE/, { timeout: 8_000 })
    await expect(page.locator(SHELL.brandBar)).toBeVisible()

    await page.getByRole('button', SEARCH_BTN_NAME).click()
    const input = searchInput(page)
    await expect(input).toBeVisible()

    const placeholder = await input.getAttribute('placeholder')
    expect(placeholder).toContain('연인')
    expect(placeholder).toContain('광장')
  })
})
