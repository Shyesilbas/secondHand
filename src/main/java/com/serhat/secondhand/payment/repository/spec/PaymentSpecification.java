package com.serhat.secondhand.payment.repository.spec;

import com.serhat.secondhand.payment.entity.Payment;
import com.serhat.secondhand.payment.entity.PaymentDirection;
import com.serhat.secondhand.payment.entity.PaymentTransactionType;
import com.serhat.secondhand.core.util.SearchText;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.Predicate;
import org.hibernate.query.criteria.JpaExpression;
import org.springframework.data.jpa.domain.Specification;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

public class PaymentSpecification {

    public static Specification<Payment> withFilters(
            Long userId,
            PaymentTransactionType transactionType,
            String providerName,
            PaymentDirection paymentDirection,
            LocalDateTime dateFrom,
            LocalDateTime dateTo,
            BigDecimal amountMin,
            BigDecimal amountMax,
            String searchTerm
    ) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            // User filter: (fromUser = userId OR toUser = userId)
            Predicate fromUserPredicate = cb.equal(root.get("fromUser").get("id"), userId);
            Predicate toUserPredicate = cb.equal(root.get("toUser").get("id"), userId);
            predicates.add(cb.or(fromUserPredicate, toUserPredicate));

            if (transactionType != null) {
                if (transactionType == PaymentTransactionType.ITEM_SALE) {
                    Predicate directMatch = cb.equal(root.get("transactionType"), PaymentTransactionType.ITEM_SALE);
                    Predicate purchaseMatch = cb.and(
                        cb.equal(root.get("transactionType"), PaymentTransactionType.ITEM_PURCHASE),
                        cb.equal(root.get("toUser").get("id"), userId)
                    );
                    predicates.add(cb.or(directMatch, purchaseMatch));
                } else if (transactionType == PaymentTransactionType.ITEM_PURCHASE) {
                    Predicate directMatch = cb.equal(root.get("transactionType"), PaymentTransactionType.ITEM_PURCHASE);
                    Predicate saleMatch = cb.and(
                        cb.equal(root.get("transactionType"), PaymentTransactionType.ITEM_SALE),
                        cb.equal(root.get("fromUser").get("id"), userId)
                    );
                    predicates.add(cb.or(directMatch, saleMatch));
                } else {
                    predicates.add(cb.equal(root.get("transactionType"), transactionType));
                }
            }

            if (providerName != null && !providerName.isBlank()) {
                predicates.add(cb.equal(root.get("providerName"), providerName));
            }

            if (paymentDirection != null) {
                if (paymentDirection == PaymentDirection.INCOMING) {
                    predicates.add(cb.equal(root.get("toUser").get("id"), userId));
                } else if (paymentDirection == PaymentDirection.OUTGOING) {
                    predicates.add(cb.equal(root.get("fromUser").get("id"), userId));
                }
            }

            if (dateFrom != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("processedAt"), dateFrom));
            }

            if (dateTo != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("processedAt"), dateTo));
            }

            if (amountMin != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("amount"), amountMin));
            }

            if (amountMax != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("amount"), amountMax));
            }

            String term = SearchText.fold(searchTerm);
            if (term != null) {
                // Transaction reference (the receipt and the list show its first characters), provider
                // reference, listing title or no, and the other party's "first last" name with Turkish
                // letters folded. One LEFT JOIN per party, reused by every predicate.
                String pattern = SearchText.containsPattern(term);
                char escape = SearchText.ESCAPE_CHAR;
                var toUser = root.join("toUser", jakarta.persistence.criteria.JoinType.LEFT);
                var fromUser = root.join("fromUser", jakarta.persistence.criteria.JoinType.LEFT);
                predicates.add(cb.or(
                        cb.like(((JpaExpression<?>) root.get("id")).cast(String.class), pattern, escape),
                        cb.like(cb.lower(root.get("providerTransactionId")), pattern, escape),
                        cb.like(fold(cb, root.get("listingTitle")), pattern, escape),
                        cb.like(cb.lower(root.get("listingNo")), pattern, escape),
                        cb.like(fold(cb, fullName(cb, toUser)), pattern, escape),
                        cb.like(fold(cb, fullName(cb, fromUser)), pattern, escape)));
            }

            // Optimize N+1 issues by adding fetch in count queries avoiding errors
            if (Long.class != query.getResultType()) {
                root.fetch("fromUser", jakarta.persistence.criteria.JoinType.LEFT);
                root.fetch("toUser", jakarta.persistence.criteria.JoinType.LEFT);
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    private static jakarta.persistence.criteria.Expression<String> fullName(
            CriteriaBuilder cb, jakarta.persistence.criteria.From<?, ?> user) {
        return cb.concat(cb.concat(cb.coalesce(user.get("name"), ""), " "), cb.coalesce(user.get("surname"), ""));
    }

    /** Same fold as {@link SearchText#foldSql}: {@code translate(lower(x), from, to)}. */
    private static jakarta.persistence.criteria.Expression<String> fold(
            CriteriaBuilder cb, jakarta.persistence.criteria.Expression<String> value) {
        return cb.function("translate", String.class, cb.lower(value),
                cb.literal(SearchText.FOLD_FROM_SQL), cb.literal(SearchText.FOLD_TO_SQL));
    }
}
