package com.serhat.secondhand.admin.application;

import jakarta.persistence.EntityManager;
import jakarta.persistence.TypedQuery;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;

/**
 * One filtered admin list: collects the conditions that apply, then runs the page and its count with the same
 * WHERE clause and parameters. Conditions are JPQL written in the caller; user input only ever becomes a parameter.
 */
final class AdminPageQuery {

    private final StringBuilder where = new StringBuilder(" WHERE 1=1");
    private final Map<String, Object> params = new HashMap<>();
    private final Map<String, Object> orderParams = new HashMap<>();

    /** Adds a condition; its parameters follow with {@link #param}. */
    AdminPageQuery and(String condition) {
        where.append(" AND ").append(condition);
        return this;
    }

    /** Adds {@code path = :param} unless the value is null. */
    AdminPageQuery andEquals(String path, String param, Object value) {
        return value == null ? this : and(path + " = :" + param).param(param, value);
    }

    AdminPageQuery param(String name, Object value) {
        params.put(name, value);
        return this;
    }

    /** A parameter only the ORDER BY uses; the count query has no ORDER BY and would reject it. */
    AdminPageQuery orderParam(String name, Object value) {
        orderParams.put(name, value);
        return this;
    }

    /**
     * @param select  data query up to WHERE, with its fetch joins
     * @param count   count query up to WHERE; joins that conditions refer to must use the same aliases
     * @param orderBy ORDER BY clause
     * @param mapper  turns the rows of the page into its content, called once per page
     */
    <E, D> Page<D> fetch(EntityManager entityManager, Class<E> type, String select, String count, String orderBy,
                         Pageable pageable, Function<List<E>, List<D>> mapper) {
        TypedQuery<E> dataQuery = entityManager.createQuery(select + where + " " + orderBy, type);
        TypedQuery<Long> countQuery = entityManager.createQuery(count + where, Long.class);
        params.forEach((name, value) -> {
            dataQuery.setParameter(name, value);
            countQuery.setParameter(name, value);
        });
        orderParams.forEach(dataQuery::setParameter);
        dataQuery.setFirstResult((int) pageable.getOffset());
        dataQuery.setMaxResults(pageable.getPageSize());
        List<D> content = mapper.apply(dataQuery.getResultList());
        return new PageImpl<>(content, pageable, countQuery.getSingleResult());
    }
}
