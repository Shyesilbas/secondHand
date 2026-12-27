package com.serhat.secondhand.favoritelist;

import com.serhat.secondhand.favoritelist.repository.FavoriteListRepository;
import com.serhat.secondhand.favoritelist.repository.projection.FavoriteListSummaryProjection;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.jdbc.core.JdbcTemplate;

import java.math.BigDecimal;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Needs a migrated PostgreSQL ({@code -Pintegration-tests}); every row is rolled back.
 * Point it at another database with {@code TEST_DB_URL}.
 */
@DataJpaTest(properties = {
        "spring.datasource.url=${TEST_DB_URL:jdbc:postgresql://localhost:5433/secondhand}",
        "spring.datasource.username=postgres",
        "spring.datasource.password=postgres",
        "spring.flyway.enabled=false",
        "spring.jpa.hibernate.ddl-auto=none"
})
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
class FavoriteListSummaryIntegrationTest {

    @Autowired private FavoriteListRepository repository;
    @Autowired private JdbcTemplate jdbc;

    @Test
    void likesDoNotMultiplyTheTotalPrice() {
        Long owner = insertUser();
        Long listId = jdbc.queryForObject(
                "INSERT INTO favorite_lists (user_id, name, is_public, created_at) VALUES (?, 'Yaz', true, now()) RETURNING id",
                Long.class, owner);
        addListing(listId, owner, "100");
        addListing(listId, owner, "200");
        for (int i = 0; i < 3; i++) {
            jdbc.update("INSERT INTO favorite_list_likes (favorite_list_id, user_id, created_at) VALUES (?, ?, now())",
                    listId, insertUser());
        }

        FavoriteListSummaryProjection summary =
                repository.findPublicListSummaries(owner, PageRequest.of(0, 5)).getContent().get(0);

        assertThat(summary.getTotalPrice()).isEqualByComparingTo("300");
        assertThat(summary.getItemCount()).isEqualTo(2);
        assertThat(summary.getLikeCount()).isEqualTo(3);
    }

    private Long insertUser() {
        return jdbc.queryForObject("INSERT INTO users (email, gender) VALUES (?, 'PREFER_NOT_TO_SAY') RETURNING id",
                Long.class, UUID.randomUUID() + "@favorite-list.test");
    }

    private void addListing(Long listId, Long sellerId, String price) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO listings (id, listing_no, listing_type, seller_id, price, currency) VALUES (?, ?, 'SPORTS', ?, ?, 'TRY')",
                id, id.toString().substring(0, 8), sellerId, new BigDecimal(price));
        jdbc.update("INSERT INTO favorite_list_items (favorite_list_id, listing_id, added_at) VALUES (?, ?, now())", listId, id);
    }
}
