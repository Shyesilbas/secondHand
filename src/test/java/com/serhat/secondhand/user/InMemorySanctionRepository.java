package com.serhat.secondhand.user;

import com.serhat.secondhand.user.domain.entity.UserSanction;
import com.serhat.secondhand.user.domain.entity.enums.SanctionStatus;
import com.serhat.secondhand.user.domain.repository.UserSanctionRepository;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicLong;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/** A {@link UserSanctionRepository} mock backed by a list, for tests that need the records to add up. */
public final class InMemorySanctionRepository {

    private InMemorySanctionRepository() {
    }

    public static UserSanctionRepository create(List<UserSanction> store) {
        UserSanctionRepository repo = mock(UserSanctionRepository.class);
        AtomicLong seq = new AtomicLong();
        when(repo.nextSanctionNoSequence()).thenAnswer(inv -> seq.incrementAndGet());
        when(repo.save(any(UserSanction.class))).thenAnswer(inv -> {
            UserSanction s = inv.getArgument(0);
            if (store.stream().noneMatch(x -> x == s)) {
                store.add(s);
            }
            return s;
        });
        when(repo.findById(any())).thenAnswer(inv -> store.stream()
                .filter(s -> Objects.equals(s.getId(), inv.getArgument(0))).findFirst());
        when(repo.findByUser_IdAndStatus(anyLong(), any())).thenAnswer(inv -> store.stream()
                .filter(s -> Objects.equals(s.getUser().getId(), inv.getArgument(0)) && s.getStatus() == inv.getArgument(1))
                .toList());
        when(repo.findByUser_IdOrderByCreatedAtDesc(anyLong())).thenAnswer(inv -> store.stream()
                .filter(s -> Objects.equals(s.getUser().getId(), inv.getArgument(0)))
                .sorted(Comparator.comparing(UserSanction::getStartsAt).reversed()).toList());
        when(repo.findByComplaintIdAndStatus(anyString(), any())).thenAnswer(inv -> store.stream()
                .filter(s -> Objects.equals(s.getComplaintId(), inv.getArgument(0)) && s.getStatus() == inv.getArgument(1))
                .toList());
        when(repo.findDue(any(), any(), any())).thenAnswer(inv -> {
            SanctionStatus status = inv.getArgument(0);
            LocalDateTime now = inv.getArgument(1);
            return new ArrayList<>(store.stream()
                    .filter(s -> s.getStatus() == status && s.getEndsAt() != null && !s.getEndsAt().isAfter(now))
                    .toList());
        });
        return repo;
    }

    public static Optional<UserSanction> only(List<UserSanction> store) {
        return store.size() == 1 ? Optional.of(store.get(0)) : Optional.empty();
    }
}
