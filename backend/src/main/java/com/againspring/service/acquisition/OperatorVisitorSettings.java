package com.againspring.service.acquisition;

import com.againspring.domain.ai.SystemSetting;
import com.againspring.repository.ai.SystemSettingRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.LinkedHashSet;
import java.util.Set;

/**
 * 운영자 방문 제외 목록 — system_setting 두 키로 관리한다(화면 없음).
 *
 * <p>배경(2026-12-01 효과 보고서): 운영자가 자기 사이트를 확인하러 들어온 방문이 "실제 한국 방문자"로
 * 잡혔다(10-29~30 한 visitor_key 105회, 11-30~12-01 한 visitor_key 24회). 실사람이 주 13명인
 * 규모에서는 운영자 한두 명이 지표를 흔든다.
 *
 * <ul>
 *   <li>{@value #KEY_VISITOR_KEYS} — 제외할 visitor_key({@code as_vid} 쿠키 값) 목록</li>
 *   <li>{@value #KEY_USER_IDS} — 제외할 계정 id 목록. 그 계정으로 기록된 방문 행(visit_events.user_id)의
 *       visitor_key를 전부 운영자로 본다</li>
 * </ul>
 * 값은 쉼표·공백·줄바꿈으로 구분한다. 키가 없거나 비어 있으면 아무도 제외하지 않는다.
 * 방문 행은 지우거나 재분류하지 않는다 — 집계에서만 뺀다. 목록을 고치면 과거 기간에도 바로 반영된다.
 */
@Component
@RequiredArgsConstructor
public class OperatorVisitorSettings {

    public static final String KEY_VISITOR_KEYS = "acquisition.operator_visitor_keys";
    public static final String KEY_USER_IDS = "acquisition.operator_user_ids";

    /** IN 절 크기 상한. 운영자 목록이 이보다 길 일은 없다 — 넘으면 앞에서부터 자른다. */
    static final int MAX_ENTRIES = 200;

    private final SystemSettingRepository repo;

    public Set<String> visitorKeys() {
        return read(KEY_VISITOR_KEYS);
    }

    public Set<String> userIds() {
        return read(KEY_USER_IDS);
    }

    private Set<String> read(String key) {
        return repo.findById(key).map(SystemSetting::getSettingValue).map(OperatorVisitorSettings::parse)
            .orElseGet(LinkedHashSet::new);
    }

    static Set<String> parse(String raw) {
        Set<String> out = new LinkedHashSet<>();
        if (raw == null) {
            return out;
        }
        for (String token : raw.split("[,\\s]+")) {
            if (!token.isEmpty() && out.size() < MAX_ENTRIES) {
                out.add(token);
            }
        }
        return out;
    }
}
