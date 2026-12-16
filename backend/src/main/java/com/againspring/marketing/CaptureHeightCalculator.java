package com.againspring.marketing;

import java.util.ArrayList;
import java.util.List;

/**
 * Candidate CSS Y values for X-thread story part crops on {@code /community/{id}/read}.
 * Authoritative cuts are still ASM DOM measurements; these are verification + fallback.
 *
 * <p>Layout constants mirror {@code frontend/app/community/[id]/read/page.tsx} at viewport 430
 * (blind-style UI, 2026-12-16). Measured in Chromium at 430px / DPR 3: header row 24px + 16px margin,
 * solo label row 20px + 14px margin, paired tab row 40px + 16px margin, card padding 18px top / 16px sides,
 * body {@code <p>} 15px / line-height 26px, body width 366px. The title {@code <h1>} is not in the
 * chrome: it is assumed to be one line (28px + 12px margin). Multi-line titles shift the DOM cut point,
 * and the ASM DOM measurement stays authoritative.
 */
public final class CaptureHeightCalculator {

    public static final int VIEWPORT_WIDTH = 430;
    public static final int PAGE_PAD_X = 16;
    public static final int PAGE_PAD_TOP = 16;
    public static final int CARD_PAD_X = 16;
    public static final int CARD_PAD_TOP = 18;
    /** Content width inside the story card: 430 - 2*16 - 2*16 = 366 (measured). */
    public static final int CONTENT_WIDTH = VIEWPORT_WIDTH - (PAGE_PAD_X * 2) - (CARD_PAD_X * 2); // 366
    public static final double FONT_SIZE = 15.0;
    /** Body line box (measured: computed line-height 26px). */
    public static final double LINE_H = 26.0;
    /** CJK ~1em per glyph at 15px. Conservative: DOM wraps ASCII/spaces tighter. */
    public static final int CHARS_PER_LINE = Math.max(1, (int) Math.floor(CONTENT_WIDTH / FONT_SIZE)); // 24
    /**
     * Header row: back chevron (24px box) + marginBottom 16.
     * Title is single-line ellipsis — length ignored.
     */
    public static final double HEADER_H = 24.0 + 16.0;
    /** Solo faction label (20px line box + marginBottom 14). */
    public static final double FACTION_LABEL_H = 20.0 + 14.0;
    /** Paired tab row (40px underline tabs incl. border + marginBottom 16). */
    public static final double TAB_ROW_H = 40.0 + 16.0;

    private CaptureHeightCalculator() {}

    /**
     * @param title ignored for height (ellipsis); retained for call-site clarity
     * @param body  published body
     * @param resolved capture cuts + block budget
     * @param paired whether faction tabs are shown
     * @return CSS Y of each cut (from page top), same length as {@code resolved.splits()}; empty when no splits
     */
    public static List<Double> partHeightsCss(
            String title, String body, CaptureSplitSupport.ResolvedCapture resolved, boolean paired) {
        if (resolved == null || resolved.splits().isEmpty()) return List.of();

        List<String> blocks = CaptureSplitSupport.nonEmptyBlocks(body);
        int usable = Math.min(resolved.captureBlockCount(), blocks.size());
        double chrome = PAGE_PAD_TOP + HEADER_H + (paired ? TAB_ROW_H : FACTION_LABEL_H) + CARD_PAD_TOP;

        List<Double> heights = new ArrayList<>();
        for (int cut : resolved.splits()) {
            int end = Math.min(cut, usable);
            heights.add(chrome + bodyLinesThrough(blocks, end) * LINE_H);
        }
        return heights;
    }

    private static double bodyLinesThrough(List<String> blocks, int endExclusive1Based) {
        int end = Math.min(endExclusive1Based, blocks.size());
        if (end <= 0) return 0;
        double bodyLines = 0;
        for (int i = 0; i < end; i++) {
            bodyLines += visualLines(blocks.get(i));
        }
        if (end > 1) {
            bodyLines += (end - 1); // pre-wrap newlines between blocks
        }
        return bodyLines;
    }

    static int visualLines(String block) {
        if (block == null || block.isEmpty()) return 1;
        return Math.max(1, (int) Math.ceil(block.length() / (double) CHARS_PER_LINE));
    }
}
