# UI 개편 v2 — 마케팅 색 맞춤 패치 (T6, 미적용)

- 상태: **2026-12-16 운영 적용 완료** (운영자 지시). 적용 시 색·그라디언트 기대값 테스트도 함께 고침. 롤백 이미지 태그 `pre-ui-v2` (asm·renderer·social-poster).
- 기준: [ui-overhaul-v2.md](../ui-overhaul-v2.md) §4·§8-7 · 태스크 [ui-overhaul-v2-plan.md](../ui-overhaul-v2-plan.md) T6

## 기준 커밋 (2026-12-16 준비 시점 WSL HEAD)

| 저장소 | 경로 (WSL) | 기준 커밋 | 패치 |
|---|---|---|---|
| ASM | `~/Data/Again-Spring-Marketing` | `be364f6350b30e9c7aa9efc90edb1fa7fa0575c2` | `asm.patch` (11 파일) |
| WaggleBot | `~/Data/WaggleBot` | `9bc55e3e4ede0b4c1b02f54194a23d6663c8c9b8` | `wagglebot.patch` (4 파일) |

패치는 기준 커밋에서 `git clone` 한 임시 사본에서만 편집해 `git diff`로 뽑았다. 두 운영 작업 트리·인덱스·컨테이너는 건드리지 않았다.

## 적용 명령

```bash
# ASM (단일 공유 운영 인스턴스: 적용 후 재빌드·재기동은 운영자 승인 후)
cd ~/Data/Again-Spring-Marketing
git apply --check <패치 경로>/asm.patch && git apply <패치 경로>/asm.patch

# WaggleBot (작업 트리가 운영 컨테이너에 bind mount됨: 적용 = 실계정 발행 영상 반영)
cd ~/Data/WaggleBot
git apply --check <패치 경로>/wagglebot.patch && git apply <패치 경로>/wagglebot.patch
```

적용 전 확인: 두 저장소 모두 작업 트리에 미커밋 변경이 있으면 `git apply --check`가 통과해도 **적용하지 않는다**.

## git apply --check 결과 (2026-12-16)

- 기준 커밋을 새로 clone 해서 확인: ASM `ASM_CHECK_OK`, WaggleBot `WB_CHECK_OK`.
- 구문 확인: 변경 `.py` `py_compile` 통과, `layout.json` JSON 파싱 통과, 변경 `.js` 7개 `node --check` 통과.
- 준비 시점 작업 트리 상태 (적용 불가 사유 아님, 보고만):
  - ASM 작업 트리: `app/llm/claude_bridge.py`, `services/llm-bridge/src/claude_invoker.py`, `services/llm-bridge/src/main.py` 수정 중. 패치 대상과 겹치지 않는다.
  - WaggleBot 작업 트리: `.claude/settings.local.json.bak-permfix`(미추적)만 있음.

## 바뀐 색 (요약)

| 옛 값 | 새 값 | 역할 |
|---|---|---|
| `#C9785A` | `#D9480F` | 작성자 진영색 |
| `#5F8F76` | `#0B7A4B` | 상대방 진영색 |
| 옛 틴트·따뜻한 배경 (`#F4A896` `#FDEEE6` `#A8C8B4` `#E6F0EB` `#FFF7F2` `#FBF3EC` `#FFF8F0` `#F3E7DC` 등) | `#F4F4F4` | 구역 띠. 그라디언트는 단색으로 |
| `#222222` `#5C4030` `#3D2C24` `#161616` | `#1A1A1A` | 글자 |
| `#94969B` `#9C9C9C` `#7A7A7A` `#5F6B7C` `#A08670` `#7A6A60` `#C9B5A4` | `#767676` | 보조 글자 |
| `#D4D4D4` `#E5DED2` `#EEEEEE` `#E7E7E7` `#EADFD0` `#E8C5B0` | `#EBEBEB` | 선 |
| `#F8F8F8` `#F2F2F2` | `#F4F4F4` | 면 |
| `#FB5957` (블라인드 빨강, WaggleBot `themes.tone_l` 댓글 입력 전송) | `#1A1A1A` | 주요 버튼 |

WaggleBot 적용 범위: `config/layout.json`은 파일 앞부분(`themes` 이전, 웹 UI가 아닌 기본 테마)에 진영 색만 바꾸고 나머지는 `themes` 블록(다시봄 `tone_l`)만 바꾼다. `_frames.py`는 `palette`·`cfg.get` 기본값을 같은 규칙으로 바꾼다.

## 바꾸지 않은 것 (판단 필요)

- ASM `tests/test_ig_feed_pipeline.py`, 크롭 `crop_to_body_card`: 배경 대비는 **왼쪽 위 픽셀 기준**이라 색 상수에 의존하지 않는다. 테스트 픽셀은 자체 fixture 값이라 그대로 통과 대상. `/read` 본문 카드 `#F8F8F8`/배경 대비 유지 규칙과 충돌 없음.
- ASM `services/social-poster/src/routes/capture-x-thread.js` 타일 감지(`HORIZONTAL_TILE_CONTRAST_MIN`): 픽셀 차이 기반이라 색 변경과 무관.
- WaggleBot `layout.json` 최상위 `scenes`/`global` (waggle 기본 테마), `header.bg #FBD024`, `scenes.outro`·`scenes.chat` 노란색: 다시봄 개편 범위 밖이라 미변경. `#FF5436` BEST 배지(`scenes.comments`, `_frames.py` 기본값)는 블라인드 빨강 계열이지만 쓰이는 테마가 `tone_l`이 아니라 미변경. **운영자 결정 필요.**
- WaggleBot `_frames.py` `_draw_sprout_mark` (새싹 마크, 장식 도형): 미변경. 개편 §4 "장식 금지" 기준으로 제거 여부 결정 필요.
- 글꼴: ASM `ig_feed_pipeline.py`·`pipeline.py`·renderer 템플릿은 `Noto Sans KR`/`Noto Serif KR`/`Apple SD Gothic Neo`를 참조. §4 규칙은 Pretendard 자체 호스팅. Pretendard는 렌더 컨테이너에 없어 이번 패치에서는 바꾸지 않았다. 컨테이너에 글꼴 설치 후 별도 패치 필요.
- ASM `services/renderer` `shortFrame.js`·`cardNews.js`의 세리프 제목(`Noto Serif KR`): 글꼴 규칙 §4와 어긋남. 같은 이유로 보류.
- WaggleBot `worker/test/*.py`, `sibom_composite.py.backup`, `.v2_test`: 데모·백업 파일이라 미변경.

## 위험

- `render.test.js` 기대값이 `#F4F4F4` 포함 여부로 바뀌었다. 여러 자리가 같은 값이라 검사가 약해졌다. 적용 후 필요하면 클래스별 검사로 강화.
- 그라디언트 제거로 A/B 측 구분은 진영 글자색·막대에만 남는다. 카드 배경 식별이 약해지는지 캡처로 확인.
- WaggleBot `_flatten_rgba` 기본 배경 `#FFF8F0`→`#F4F4F4`: 투명 PNG 평탄화 색이 바뀐다. 시봄이 자산 렌더 결과를 확인.

## 적용 후 확인할 것

1. ASM: `pytest tests/test_ig_feed_pipeline.py` (크롭·컴포즈 테스트), `services/renderer` `npm test` (render.test.js).
2. ASM: 인스타 피드 1건을 **테스트 탭에서** 렌더해 육안 확인 (`feedback_marketing_video_qa_in_test_tab`: 스크립트 통과 ≠ 합격). 훅·비율 카드·본문 카드 색 확인.
3. WaggleBot: 쇼츠 프레임 한두 장을 프레임 단위로 렌더해 확인. 전체 TTS 렌더는 하지 않는다. 기존 `smoke_intro_v2.py`는 옛 ink 기준 주석이 있으니 판단 후 실행.
4. X 캡처(`/read`)와 인스타 크롭이 새 `/read`에서 성공하는지 (`docs/_active/ui-overhaul-v2.md` §9).
5. 운영 반영은 설계 §8-9 절차 (dev 확인 → 명시 지시 → prod 마케팅 동시 배포). ASM 재빌드는 `feedback_asm_shared_instance_danger`에 따라 발행 스케줄러 영향 확인 후.
