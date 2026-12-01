package com.againspring.marketing;

/**
 * {@link MarketingPublishGuard}가 ASM 게시 요청을 막았다. 잡 상태는 바꾸지 않는다(READY 그대로).
 */
public class MarketingPublishBlockedException extends IllegalStateException {

    public enum Reason {
        /** 테스트(렌더 전용) 잡 — 영구 차단. */
        TEST_JOB,
        /** 플랫폼별 N건/M분 상한 도달 — 창이 비면 다음 폴링에서 다시 시도한다. */
        BURST
    }

    private final Reason reason;
    private final String platform;

    public MarketingPublishBlockedException(Reason reason, String platform, String message) {
        super(message);
        this.reason = reason;
        this.platform = platform;
    }

    public Reason getReason() {
        return reason;
    }

    /** BURST일 때 상한에 걸린 플랫폼. TEST_JOB이면 null. */
    public String getPlatform() {
        return platform;
    }
}
