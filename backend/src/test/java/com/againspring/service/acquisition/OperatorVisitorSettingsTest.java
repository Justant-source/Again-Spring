package com.againspring.service.acquisition;

import com.againspring.domain.ai.SystemSetting;
import com.againspring.repository.ai.SystemSettingRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class OperatorVisitorSettingsTest {

    @Test
    @DisplayName("쉼표·공백·줄바꿈으로 구분하고 빈 값과 중복은 버린다")
    void parsesList() {
        assertThat(OperatorVisitorSettings.parse(" a,b\n c ,, a\t d ")).containsExactly("a", "b", "c", "d");
        assertThat(OperatorVisitorSettings.parse(null)).isEmpty();
        assertThat(OperatorVisitorSettings.parse("  ")).isEmpty();
    }

    @Test
    @DisplayName("목록은 상한(200)에서 잘린다")
    void capsEntries() {
        StringBuilder raw = new StringBuilder();
        for (int i = 0; i < 250; i++) {
            raw.append("k").append(i).append(',');
        }
        assertThat(OperatorVisitorSettings.parse(raw.toString())).hasSize(OperatorVisitorSettings.MAX_ENTRIES);
    }

    @Test
    @DisplayName("키가 없으면 아무도 제외하지 않는다, 있으면 그 값을 읽는다")
    void readsFromSystemSetting() {
        SystemSettingRepository repo = mock(SystemSettingRepository.class);
        when(repo.findById(OperatorVisitorSettings.KEY_VISITOR_KEYS)).thenReturn(Optional.empty());
        when(repo.findById(OperatorVisitorSettings.KEY_USER_IDS)).thenReturn(Optional.of(
            SystemSetting.builder().settingKey(OperatorVisitorSettings.KEY_USER_IDS).settingValue("u1, u2").build()));
        OperatorVisitorSettings settings = new OperatorVisitorSettings(repo);

        assertThat(settings.visitorKeys()).isEmpty();
        assertThat(settings.userIds()).containsExactly("u1", "u2");
    }
}
