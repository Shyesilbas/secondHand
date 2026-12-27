package com.serhat.secondhand.favoritelist.application;

import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.favoritelist.config.FavoriteListConfig;
import com.serhat.secondhand.favoritelist.dto.AddToListRequest;
import com.serhat.secondhand.favoritelist.dto.CreateFavoriteListRequest;
import com.serhat.secondhand.favoritelist.entity.FavoriteList;
import com.serhat.secondhand.favoritelist.mapper.FavoriteListMapper;
import com.serhat.secondhand.favoritelist.repository.FavoriteListItemRepository;
import com.serhat.secondhand.favoritelist.repository.FavoriteListLikeRepository;
import com.serhat.secondhand.favoritelist.repository.FavoriteListRepository;
import com.serhat.secondhand.favoritelist.util.FavoriteListErrorCodes;
import com.serhat.secondhand.listing.domain.entity.SportsListing;
import com.serhat.secondhand.listing.domain.repository.listing.ListingRepository;
import com.serhat.secondhand.testsupport.RecordingTransactions;
import com.serhat.secondhand.user.application.UserService;
import com.serhat.secondhand.user.domain.entity.User;
import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

/** A lost race on a unique key must roll back with the domain error, not try to commit a dead transaction. */
@ExtendWith(MockitoExtension.class)
class FavoriteListParallelWriteTest {

    private static final DataIntegrityViolationException DUPLICATE = new DataIntegrityViolationException("dup");

    @Mock private FavoriteListRepository listRepository;
    @Mock private FavoriteListItemRepository itemRepository;
    @Mock private FavoriteListLikeRepository likeRepository;
    @Mock private ListingRepository listingRepository;
    @Mock private FavoriteListMapper mapper;
    @Mock private UserService userService;

    private final RecordingTransactions transactions = new RecordingTransactions();
    private final User owner = User.builder().id(1L).build();
    private final User visitor = User.builder().id(2L).build();
    private final FavoriteList list = FavoriteList.builder().id(7L).owner(owner).isPublic(true).build();
    private FavoriteListService service;

    @BeforeEach
    void setUp() {
        service = transactions.proxy(new FavoriteListService(listRepository, itemRepository, likeRepository,
                listingRepository, mapper, userService, new FavoriteListConfig()));
    }

    @Test
    void createList() {
        when(userService.findById(1L)).thenReturn(Result.success(owner));
        when(listRepository.save(any())).thenThrow(DUPLICATE);

        assertRolledBackWith(FavoriteListErrorCodes.FAVORITE_LIST_NAME_EXISTS,
                () -> service.createList(1L, CreateFavoriteListRequest.builder().name("Yaz").build()));
    }

    @Test
    void addItemToList() {
        UUID listingId = UUID.randomUUID();
        when(userService.findById(1L)).thenReturn(Result.success(owner));
        when(listRepository.findById(7L)).thenReturn(Optional.of(list));
        when(listingRepository.findById(listingId)).thenReturn(Optional.of(SportsListing.builder().id(listingId).build()));
        when(itemRepository.save(any())).thenThrow(DUPLICATE);

        assertRolledBackWith(FavoriteListErrorCodes.ITEM_ALREADY_IN_LIST,
                () -> service.addItemToList(1L, 7L, AddToListRequest.builder().listingId(listingId).build()));
    }

    @Test
    void likeList() {
        when(userService.findById(2L)).thenReturn(Result.success(visitor));
        when(listRepository.findById(7L)).thenReturn(Optional.of(list));
        when(likeRepository.save(any())).thenThrow(DUPLICATE);

        assertRolledBackWith(FavoriteListErrorCodes.ALREADY_LIKED, () -> service.likeList(2L, 7L));
    }

    private void assertRolledBackWith(FavoriteListErrorCodes code, ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(BusinessException.class,
                e -> assertThat(e.getErrorCode()).isEqualTo(code.getCode()));
        assertThat(transactions.commits()).isZero();
        assertThat(transactions.rollbacks()).isEqualTo(1);
    }
}
