package com.againspring.integration;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationInfo;
import org.flywaydb.core.api.MigrationState;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Flyway migrations that ship with the backend succeed on real MariaDB (Testcontainers).
 * 새 마이그레이션 추가 시 hasSize 값도 함께 갱신할 것.
 */
class FlywayMigrationIT extends MariaDbIntegrationSupport {

    @Autowired
    private Flyway flyway;

    @Autowired
    private DataSource dataSource;

    @Test
    void allMigrationsApplied() {
        MigrationInfo[] applied = flyway.info().applied();
        long failedCount = java.util.Arrays.stream(applied)
                .filter(m -> m.getState() == MigrationState.FAILED)
                .count();
        int pendingCount = flyway.info().pending().length;

        assertThat(failedCount).as("실패한 마이그레이션").isZero();
        assertThat(pendingCount).as("미적용 마이그레이션").isZero();
        // V136(x_original_post_stats)까지 포함 — 총 136개
        // (V133 marketing_experiment_redesign · V134 visitor_twin_and_view_class · V135 marketing_job_publish_guard)
        // 주의: 마이그레이션 추가 시 이 숫자도 함께 갱신할 것.
        // 2026-08-29: V119 추가 때 갱신이 누락돼 이 단언이 조용히 깨진 채 있었다.
        // 개수만 세는 단언이라 "무엇이" 늘었는지는 알려주지 않는다 — 실패하면
        // src/main/resources/db/migration/ 의 V*.sql 개수와 대조할 것.
        assertThat(applied).as("전체 적용 마이그레이션 수").hasSize(136);
    }

    @Test
    void v135PublishGuardColumnsExist() throws SQLException {
        assertThat(columnExists("marketing_job", "test_job"))
                .as("V135: marketing_job.test_job 컬럼 존재").isTrue();
        assertThat(columnExists("marketing_job", "publish_requested_at"))
                .as("V135: marketing_job.publish_requested_at 컬럼 존재").isTrue();
    }

    @Test
    void v24TutorialColumnExists() throws SQLException {
        assertThat(columnExists("users", "tutorial_completed_at"))
                .as("V24: users.tutorial_completed_at 컬럼 존재").isTrue();
    }

    @Test
    void v24TutorialColumnExistsOnUsers() throws SQLException {
        // V56에서 legacy mediation tables(messages 등) 삭제 — messages 컬럼 검사는 제거됨
        // V24: users.tutorial_completed_at 은 users 테이블에 있으므로 유효
        assertThat(columnExists("users", "tutorial_completed_at"))
                .as("V24: users.tutorial_completed_at 컬럼 존재").isTrue();
    }

    private boolean columnExists(String table, String column) throws SQLException {
        try (Connection conn = dataSource.getConnection();
             ResultSet rs = conn.getMetaData().getColumns(null, null, table, column)) {
            return rs.next();
        }
    }
}
