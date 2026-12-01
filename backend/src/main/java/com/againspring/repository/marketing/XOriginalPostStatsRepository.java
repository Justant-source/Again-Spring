package com.againspring.repository.marketing;

import com.againspring.domain.marketing.XOriginalPostStats;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;

@Repository
public interface XOriginalPostStatsRepository extends JpaRepository<XOriginalPostStats, Long> {

    List<XOriginalPostStats> findByActionIdInOrderByCollectedAtAsc(Collection<Long> actionIds);
}
