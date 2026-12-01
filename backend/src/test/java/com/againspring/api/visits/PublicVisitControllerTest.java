package com.againspring.api.visits;

import com.againspring.domain.VisitEvent;
import com.againspring.repository.VisitEventRepository;
import com.againspring.service.acquisition.VisitorClassifier;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.json.Jackson2ObjectMapperBuilder;
import org.springframework.mock.web.MockHttpServletRequest;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * PublicVisitController 계약 테스트.
 *
 * <p>배경(2026-08-29 인시던트): {@code frontend/lib/api/visits.ts}가 snake_case
 * (utm_source, session_key)로 요청 본문을 보냈는데 {@link PublicVisitController.VisitRequest}는
 * camelCase(utmSource, sessionKey) 필드를 기대했다. Jackson은 알 수 없는 프로퍼티를 조용히
 * 버렸고(에러 없음), path·referrer만 우연히 같은 이름이라 살아남았다. 그 결과
 * {@code visit_events.session_key}는 한 달간 100% NULL이었고 UTM 귀속은 전량 유실됐다.
 *
 * <p>기존 {@code com.againspring.api.PublicVisitControllerTest}는 {@link
 * PublicVisitController.VisitRequest}를 항상 Java 빌더로 직접 생성해 호출한다 — 즉
 * 실제 HTTP 요청이 거치는 JSON 역직렬화 단계를 한 번도 통과하지 않는다. 그래서 그 테스트는
 * 이 버그를 절대 잡을 수 없었다. 이 클래스는 그 구멍을 메운다: 실제 JSON 문자열을
 * Spring이 쓰는 것과 동일한 방식으로 구성한 {@link ObjectMapper}로 역직렬화해 필드가
 * 채워지는지(혹은 과거처럼 조용히 버려지는지) 직접 검증한다.
 */
@ExtendWith(MockitoExtension.class)
@DisplayName("PublicVisitController 계약 테스트 — JSON 필드명·봇 판정·admin 차단")
class PublicVisitControllerTest {

    @org.junit.jupiter.api.BeforeEach
    void resetRateLimiter() {
        PublicVisitController.resetRateLimitState();
    }


    /**
     * Spring Boot가 자동구성하는 ObjectMapper와 동일한 방식으로 만든다.
     * {@link Jackson2ObjectMapperBuilder}는 기본값으로
     * {@code DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES}를 끈다 — 이것이 바로
     * snake_case 필드가 예외 없이 "조용히" 사라졌던 이유다. 순수 {@code new ObjectMapper()}는
     * 이 기능이 기본 켜져 있어(예외 발생) 실제 운영 동작을 재현하지 못하므로 쓰지 않는다.
     */
    private final ObjectMapper mapper = Jackson2ObjectMapperBuilder.json().build();

    @Mock
    private VisitEventRepository visitEventRepository;

    private final VisitorClassifier visitorClassifier = new VisitorClassifier();

    private PublicVisitController controller() {
        return new PublicVisitController(visitEventRepository, visitorClassifier);
    }

    // ── 1. Jackson 필드명 계약 ────────────────────────────────────────────

    @Test
    @DisplayName("camelCase JSON → 모든 필드가 채워진다 (프런트가 실제로 보내는 형식)")
    void camelCaseJson_allFieldsPopulated() throws Exception {
        String json = """
            {
              "path": "/community",
              "utmSource": "instagram",
              "utmMedium": "social",
              "utmCampaign": "asm-job-1",
              "utmContent": "post_id_123",
              "referrer": "https://instagram.com",
              "sessionKey": "sess-camel-1",
              "visitorKey": "visitor-camel-1"
            }
            """;

        PublicVisitController.VisitRequest req =
                mapper.readValue(json, PublicVisitController.VisitRequest.class);

        assertThat(req.getPath()).isEqualTo("/community");
        assertThat(req.getUtmSource()).isEqualTo("instagram");
        assertThat(req.getUtmMedium()).isEqualTo("social");
        assertThat(req.getUtmCampaign()).isEqualTo("asm-job-1");
        assertThat(req.getUtmContent()).isEqualTo("post_id_123");
        assertThat(req.getReferrer()).isEqualTo("https://instagram.com");
        assertThat(req.getSessionKey()).isEqualTo("sess-camel-1");
        assertThat(req.getVisitorKey()).isEqualTo("visitor-camel-1");
    }

    @Test
    @DisplayName("🔴 회귀 문서화: snake_case JSON을 보내면 UTM·세션·방문자 필드가 조용히 유실된다")
    void snakeCaseJson_utmAndSessionFieldsSilentlyDropped() throws Exception {
        // 2026-08-29 인시던트 재현: 고쳐지기 전 frontend/lib/api/visits.ts가 실제로
        // 보내던 본문 형태. path·referrer는 단어가 하나뿐이라 우연히 살아남고, 나머지
        // (utm_source, utm_medium, utm_campaign, utm_content, session_key, visitor_key)는
        // 매칭되는 camelCase 프로퍼티가 없어 예외 없이 버려진다.
        String legacyBuggyJson = """
            {
              "path": "/community",
              "utm_source": "instagram",
              "utm_medium": "social",
              "utm_campaign": "asm-job-1",
              "utm_content": "post_id_123",
              "referrer": "https://instagram.com",
              "session_key": "sess-snake-1",
              "visitor_key": "visitor-snake-1"
            }
            """;

        PublicVisitController.VisitRequest req =
                mapper.readValue(legacyBuggyJson, PublicVisitController.VisitRequest.class);

        // 이름이 겹치는 필드만 살아남는다 — 이것이 인시던트 당시 "일부만 살아있어" 발견이
        // 늦어진 이유다.
        assertThat(req.getPath()).isEqualTo("/community");
        assertThat(req.getReferrer()).isEqualTo("https://instagram.com");

        // camelCase와 철자가 다른 나머지는 전부 NULL — 이 assertion들이 실패한다면
        // (즉 값이 채워진다면) DTO나 ObjectMapper 설정이 바뀌어 이 인시던트 클래스가
        // 더 이상 재현되지 않는다는 뜻이니, 이 테스트를 갱신할 것.
        assertThat(req.getUtmSource()).isNull();
        assertThat(req.getUtmMedium()).isNull();
        assertThat(req.getUtmCampaign()).isNull();
        assertThat(req.getUtmContent()).isNull();
        assertThat(req.getSessionKey()).isNull();
        assertThat(req.getVisitorKey()).isNull();
    }

    @Test
    @DisplayName("camelCase JSON → 컨트롤러를 거쳐 저장되는 VisitEvent까지 필드가 살아있다")
    void camelCaseJson_throughController_persistsAllFields() throws Exception {
        when(visitEventRepository.save(any(VisitEvent.class))).thenAnswer(inv -> inv.getArgument(0));
        MockHttpServletRequest http = new MockHttpServletRequest();
        http.setRemoteAddr("10.0.0.101");
        http.addHeader("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/125.0.0.0 Safari/537.36");

        String json = """
            {
              "path": "/community",
              "utmSource": "instagram",
              "sessionKey": "sess-e2e-1",
              "visitorKey": "visitor-e2e-1"
            }
            """;
        PublicVisitController.VisitRequest req =
                mapper.readValue(json, PublicVisitController.VisitRequest.class);

        ResponseEntity<Map<String, String>> res = controller().recordVisit(req, http);
        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);

        ArgumentCaptor<VisitEvent> captor = ArgumentCaptor.forClass(VisitEvent.class);
        verify(visitEventRepository).save(captor.capture());
        VisitEvent saved = captor.getValue();

        assertThat(saved.getUtmSource()).isEqualTo("instagram");
        assertThat(saved.getSessionKey()).isEqualTo("sess-e2e-1");
        assertThat(saved.getVisitorKey()).isEqualTo("visitor-e2e-1");
    }

    // ── 2. 봇 판정 연동 ──────────────────────────────────────────────────

    @Test
    @DisplayName("봇 User-Agent(Googlebot)로 방문하면 is_bot=true로 저장된다 (행은 보존)")
    void recordVisit_botUserAgent_storedWithBotFlagTrue() {
        when(visitEventRepository.save(any(VisitEvent.class))).thenAnswer(inv -> inv.getArgument(0));
        MockHttpServletRequest http = new MockHttpServletRequest();
        http.setRemoteAddr("10.0.0.102");
        http.addHeader("User-Agent", "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)");

        PublicVisitController.VisitRequest req = PublicVisitController.VisitRequest.builder()
                .path("/community")
                .sessionKey("sess-bot-1")
                .build();

        ResponseEntity<Map<String, String>> res = controller().recordVisit(req, http);
        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);

        ArgumentCaptor<VisitEvent> captor = ArgumentCaptor.forClass(VisitEvent.class);
        verify(visitEventRepository).save(captor.capture());
        assertThat(captor.getValue().isBot()).isTrue();
    }

    @Test
    @DisplayName("일반 브라우저 User-Agent는 is_bot=false로 저장된다")
    void recordVisit_normalUserAgent_storedWithBotFlagFalse() {
        when(visitEventRepository.save(any(VisitEvent.class))).thenAnswer(inv -> inv.getArgument(0));
        MockHttpServletRequest http = new MockHttpServletRequest();
        http.setRemoteAddr("10.0.0.103");
        http.addHeader("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/125.0.0.0 Safari/537.36");

        PublicVisitController.VisitRequest req = PublicVisitController.VisitRequest.builder()
                .path("/community")
                .sessionKey("sess-human-1")
                .build();

        ResponseEntity<Map<String, String>> res = controller().recordVisit(req, http);
        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);

        ArgumentCaptor<VisitEvent> captor = ArgumentCaptor.forClass(VisitEvent.class);
        verify(visitEventRepository).save(captor.capture());
        assertThat(captor.getValue().isBot()).isFalse();
    }

    // ── 3. /admin 경로 차단 ─────────────────────────────────────────────

    @Test
    @DisplayName("/admin 경로는 400으로 거부되고 저장되지 않는다")
    void recordVisit_adminPath_rejectedAndNeverSaved() {
        MockHttpServletRequest http = new MockHttpServletRequest();
        http.setRemoteAddr("10.0.0.104");
        PublicVisitController.VisitRequest req = PublicVisitController.VisitRequest.builder()
                .path("/admin/dashboard")
                .sessionKey("sess-admin-1")
                .build();

        ResponseEntity<Map<String, String>> res = controller().recordVisit(req, http);

        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        verify(visitEventRepository, never()).save(any());
    }

    // ── 3. 방문자 분류 / 스캐너 근접 ─────────────────────────────────────

    private static final String CHROME_WIN =
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";

    private VisitEvent record(String ip, String ua, String country, PublicVisitController.VisitRequest req) {
        when(visitEventRepository.save(any(VisitEvent.class))).thenAnswer(inv -> inv.getArgument(0));
        MockHttpServletRequest http = new MockHttpServletRequest();
        http.setRemoteAddr(ip);
        http.addHeader("User-Agent", ua);
        if (country != null) {
            http.addHeader("CF-IPCountry", country);
        }
        controller().recordVisit(req, http);
        ArgumentCaptor<VisitEvent> captor = ArgumentCaptor.forClass(VisitEvent.class);
        verify(visitEventRepository).save(captor.capture());
        return captor.getValue();
    }

    private static PublicVisitController.VisitRequest visit(String campaign, String referrer) {
        return PublicVisitController.VisitRequest.builder().path("/post/1")
            .utmCampaign(campaign).referrer(referrer).build();
    }

    @Test
    @DisplayName("분류값·근거·is_bot이 함께 저장된다 (Google-Safety → BOT_SCANNER)")
    void storesClassAndReason() {
        VisitEvent saved = record("10.0.1.1", "Google-Safety", "US", visit("c1", null));
        assertThat(saved.getVisitorClass()).isEqualTo("BOT_SCANNER");
        assertThat(saved.getClassReason()).isEqualTo("ua:google-safety");
        assertThat(saved.isBot()).isTrue();
    }

    @Test
    @DisplayName("해외 브라우저 + referrer 없음 + 직전 10초 스캐너(같은 campaign) → SUSPECT_SCANNER_PROXY, is_bot=true")
    void overseasAfterScanner_isSuspect() {
        when(visitEventRepository.existsByVisitorClassAndUtmCampaignAndOccurredAtGreaterThanEqual(
            org.mockito.ArgumentMatchers.eq("BOT_SCANNER"), org.mockito.ArgumentMatchers.eq("c1"),
            any(java.time.Instant.class))).thenReturn(true);
        VisitEvent saved = record("10.0.1.2", CHROME_WIN, "BR", visit("c1", null));
        assertThat(saved.getVisitorClass()).isEqualTo("SUSPECT_SCANNER_PROXY");
        assertThat(saved.getClassReason()).contains("campaign");
        assertThat(saved.isBot()).isTrue();
    }

    @Test
    @DisplayName("스캐너가 10초 밖이면(조회 false) 해외 사람으로 남는다")
    void overseasWithoutRecentScanner_staysHuman() {
        VisitEvent saved = record("10.0.1.3", CHROME_WIN, "BR", visit("c1", null));
        assertThat(saved.getVisitorClass()).isEqualTo("HUMAN_OVERSEAS");
        assertThat(saved.isBot()).isFalse();
    }

    @Test
    @DisplayName("다른 campaign의 스캐너는 무관 — campaign 불일치(조회 false)면 사람")
    void otherCampaignScanner_staysHuman() {
        when(visitEventRepository.existsByVisitorClassAndUtmCampaignAndOccurredAtGreaterThanEqual(
            org.mockito.ArgumentMatchers.eq("BOT_SCANNER"), org.mockito.ArgumentMatchers.eq("other"),
            any(java.time.Instant.class))).thenReturn(false);
        VisitEvent saved = record("10.0.1.4", CHROME_WIN, "BR", visit("other", null));
        assertThat(saved.getVisitorClass()).isEqualTo("HUMAN_OVERSEAS");
    }

    @Test
    @DisplayName("referrer가 있으면 스캐너 조회조차 하지 않고 사람 — 오탐 방지")
    void withReferrer_noLookup() {
        VisitEvent saved = record("10.0.1.5", CHROME_WIN, "BR", visit("c1", "https://t.co/abc"));
        assertThat(saved.getVisitorClass()).isEqualTo("HUMAN_OVERSEAS");
        verify(visitEventRepository, never())
            .existsByVisitorClassAndUtmCampaignAndOccurredAtGreaterThanEqual(any(), any(), any());
    }

    @Test
    @DisplayName("한국 방문자는 스캐너 직후여도 SUSPECT로 바꾸지 않는다")
    void korea_neverSuspect() {
        VisitEvent saved = record("10.0.1.6", CHROME_WIN, "KR", visit("c1", null));
        assertThat(saved.getVisitorClass()).isEqualTo("HUMAN_KR");
        assertThat(saved.isBot()).isFalse();
        verify(visitEventRepository, never())
            .existsByVisitorClassAndUtmCampaignAndOccurredAtGreaterThanEqual(any(), any(), any());
    }

    @Test
    @DisplayName("utm 없는 해외 방문은 같은 path 스캐너로 판정한다")
    void noUtm_usesPath() {
        when(visitEventRepository.existsByVisitorClassAndPathAndUtmCampaignIsNullAndOccurredAtGreaterThanEqual(
            org.mockito.ArgumentMatchers.eq("BOT_SCANNER"), org.mockito.ArgumentMatchers.eq("/post/1"),
            any(java.time.Instant.class))).thenReturn(true);
        VisitEvent saved = record("10.0.1.7", CHROME_WIN, "US", visit(null, null));
        assertThat(saved.getVisitorClass()).isEqualTo("SUSPECT_SCANNER_PROXY");
        assertThat(saved.getClassReason()).contains("path");
    }

    // ── 4. utm_source/referrer 모순 ──────────────────────────────────────

    private static PublicVisitController.VisitRequest youtubeViaTco(String visitorKey) {
        return PublicVisitController.VisitRequest.builder().path("/community/post_1")
            .utmSource("youtube").utmCampaign("story_1").referrer("https://t.co/abc").visitorKey(visitorKey).build();
    }

    @Test
    @DisplayName("한국 데스크톱 + utm_source=youtube + referrer t.co + 새 visitor_key → SUSPECT_SCANNER_PROXY")
    void youtubeUtmViaTco_newKey_isSuspectEvenInKorea() {
        when(visitEventRepository.existsByVisitorKey("vk-new")).thenReturn(false);
        VisitEvent saved = record("10.0.2.1", CHROME_WIN, "KR", youtubeViaTco("vk-new"));
        assertThat(saved.getVisitorClass()).isEqualTo("SUSPECT_SCANNER_PROXY");
        assertThat(saved.getClassReason()).isEqualTo("utm-ref-mismatch:youtube+t.co,new-key,desktop");
        assertThat(saved.isBot()).isTrue();
    }

    @Test
    @DisplayName("같은 조합이어도 이미 방문 기록이 있는 visitor_key면 사람으로 남는다")
    void youtubeUtmViaTco_knownKey_staysHuman() {
        when(visitEventRepository.existsByVisitorKey("vk-known")).thenReturn(true);
        VisitEvent saved = record("10.0.2.2", CHROME_WIN, "KR", youtubeViaTco("vk-known"));
        assertThat(saved.getVisitorClass()).isEqualTo("HUMAN_KR");
        assertThat(saved.isBot()).isFalse();
    }

    @Test
    @DisplayName("visitor_key가 없으면 새 키를 확인할 수 없으므로 조회 없이 사람으로 남는다")
    void youtubeUtmViaTco_noKey_staysHuman() {
        VisitEvent saved = record("10.0.2.3", CHROME_WIN, "KR", youtubeViaTco(null));
        assertThat(saved.getVisitorClass()).isEqualTo("HUMAN_KR");
        verify(visitEventRepository, never()).existsByVisitorKey(any());
    }

    @Test
    @DisplayName("모바일과 진짜 X 유입(utm_source=x + t.co)은 visitor_key 조회조차 하지 않는다")
    void mobileAndRealXTraffic_noLookup() {
        String mobile = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 "
            + "(KHTML, like Gecko) Version/26.6 Mobile/15E148 Safari/604.1";
        VisitEvent saved = record("10.0.2.4", mobile, "KR", youtubeViaTco("vk-m"));
        assertThat(saved.getVisitorClass()).isEqualTo("HUMAN_KR");
        verify(visitEventRepository, never()).existsByVisitorKey(any());
    }

    @Test
    @DisplayName("X 원글 링크(story_scoop)로 들어온 한국 데스크톱 방문자는 사람이다")
    void storyScoopDesktop_staysHuman() {
        PublicVisitController.VisitRequest req = PublicVisitController.VisitRequest.builder()
            .path("/community/post_1").utmSource("x").utmCampaign("story_scoop")
            .referrer("https://t.co/abc").visitorKey("vk-x").build();
        VisitEvent saved = record("10.0.2.5", CHROME_WIN, "KR", req);
        assertThat(saved.getVisitorClass()).isEqualTo("HUMAN_KR");
        verify(visitEventRepository, never()).existsByVisitorKey(any());
    }

    @Test
    @DisplayName("visitor_key 조회가 실패해도 방문은 기본 분류로 저장된다")
    void visitorKeyLookupFailure_fallsBackToBase() {
        when(visitEventRepository.existsByVisitorKey("vk-err")).thenThrow(new RuntimeException("db down"));
        VisitEvent saved = record("10.0.2.6", CHROME_WIN, "KR", youtubeViaTco("vk-err"));
        assertThat(saved.getVisitorClass()).isEqualTo("HUMAN_KR");
    }
}
