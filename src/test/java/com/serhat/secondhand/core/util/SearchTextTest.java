package com.serhat.secondhand.core.util;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class SearchTextTest {

    @Test
    void shortenedIdsFromTheUiAreUsableAsPrefixes() {
        assertThat(SearchText.normalize("  C1AF1313-D0A… ")).isEqualTo("c1af1313-d0a");
        assertThat(SearchText.normalize("c1af1313-d0a...")).isEqualTo("c1af1313-d0a");
        assertThat(SearchText.normalize("#ORD-2026-0001")).isEqualTo("ord-2026-0001");
    }

    @Test
    void whitespaceCollapsesAndBlankIsNull() {
        assertThat(SearchText.normalize("Ali    Yilmaz")).isEqualTo("ali yilmaz");
        assertThat(SearchText.normalize("   ")).isNull();
        assertThat(SearchText.normalize("...")).isNull();
        assertThat(SearchText.normalize(null)).isNull();
    }

    @Test
    void onlyDigitsBecomeAnId() {
        assertThat(SearchText.asLong("42")).isEqualTo(42L);
        assertThat(SearchText.asLong("4a")).isNull();
        assertThat(SearchText.asLong("0")).isNull();
        assertThat(SearchText.asLong(null)).isNull();
    }

    @Test
    void turkishLettersFoldTheSameWayInEveryCase() {
        assertThat(SearchText.fold("Yılmaz")).isEqualTo("yilmaz");
        assertThat(SearchText.fold("YILMAZ")).isEqualTo("yilmaz");
        assertThat(SearchText.fold("İSTANBUL Şükrü Çağ Öz")).isEqualTo("istanbul sukru cag oz");
        assertThat(SearchText.fold("  ")).isNull();
    }

    @Test
    void likeWildcardsInTheQueryAreEscaped() {
        assertThat(SearchText.containsPattern("50%_off!")).isEqualTo("%50!%!_off!!%");
        assertThat(SearchText.foldSql("u.name")).startsWith("cast(function('translate', lower(u.name), '").endsWith("') as String)");
    }
}
