/**
 * 설계 문서 docs/_active/ui-overhaul-v2.md §9 금지 패턴 검사.
 *
 * 사용자 화면 코드(app/, components/, lib/)에서 다음을 찾으면 실패한다.
 *   - 알약 모양 999px (모서리 6px 규칙)
 *   - 블라인드 빨강 #FB5957
 *   - 이전 진영색 #C9785A, #5F8F76 (새 진영색은 #D9480F, #0B7A4B)
 *
 * /admin 외관(app/(admin), components/admin, admin 경로 세그먼트)은 검사에서 제외한다.
 * 주석 안의 문자열도 검사 대상이다. 금지 값을 주석에도 적지 않는다.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = process.cwd()
const SCAN_DIRS = ['app', 'components', 'lib']
const EXTS = new Set(['.ts', '.tsx', '.css'])

const FORBIDDEN: { name: string; pattern: RegExp }[] = [
  // 음수 lookbehind: -99999px(화면 밖 측정용)는 알약이 아니므로 제외
  { name: '알약 모양 999px', pattern: /(?<![\d-])999px/ },
  { name: '블라인드 빨강 #FB5957', pattern: /#fb5957/i },
  { name: '이전 작성자 진영색 #C9785A', pattern: /#c9785a/i },
  { name: '이전 상대방 진영색 #5F8F76', pattern: /#5f8f76/i },
]

function isAdminPath(rel: string): boolean {
  return rel.split(path.sep).some((seg) => seg === '(admin)' || seg === 'admin')
}

function walk(dir: string, out: string[]): void {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry)
    const rel = path.relative(ROOT, full)
    if (isAdminPath(rel)) continue
    if (statSync(full).isDirectory()) {
      walk(full, out)
    } else if (EXTS.has(path.extname(entry))) {
      out.push(full)
    }
  }
}

function collectFiles(): string[] {
  const files: string[] = []
  for (const d of SCAN_DIRS) {
    const full = path.join(ROOT, d)
    try {
      walk(full, files)
    } catch {
      // 디렉터리가 없으면 건너뜀
    }
  }
  return files
}

describe('설계 §9 금지 패턴 (사용자 화면, /admin 제외)', () => {
  const files = collectFiles()

  it('검사 대상 파일을 찾는다', () => {
    expect(files.length).toBeGreaterThan(50)
  })

  for (const { name, pattern } of FORBIDDEN) {
    it(`${name} 0건`, () => {
      const hits: string[] = []
      for (const file of files) {
        const lines = readFileSync(file, 'utf8').split('\n')
        lines.forEach((line, i) => {
          if (pattern.test(line)) {
            hits.push(`${path.relative(ROOT, file)}:${i + 1}`)
          }
        })
      }
      expect(hits, hits.join('\n')).toEqual([])
    })
  }
})
