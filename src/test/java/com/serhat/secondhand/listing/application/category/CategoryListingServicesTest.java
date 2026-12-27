package com.serhat.secondhand.listing.application.category;

import com.serhat.secondhand.listing.application.common.SellerListingsCacheVersion;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.listing.application.books.BooksListingService;
import com.serhat.secondhand.listing.application.clothing.ClothingListingService;
import com.serhat.secondhand.listing.application.common.ListingVisibilityPolicy;
import com.serhat.secondhand.listing.application.electronics.ElectronicListingService;
import com.serhat.secondhand.listing.application.realestate.RealEstateListingService;
import com.serhat.secondhand.listing.application.sports.SportsListingService;
import com.serhat.secondhand.listing.application.vehicle.VehicleListingService;
import com.serhat.secondhand.listing.domain.entity.BooksListing;
import com.serhat.secondhand.listing.domain.entity.ClothingListing;
import com.serhat.secondhand.listing.domain.entity.ElectronicListing;
import com.serhat.secondhand.listing.domain.entity.Listing;
import com.serhat.secondhand.listing.domain.entity.RealEstateListing;
import com.serhat.secondhand.listing.domain.entity.SportsListing;
import com.serhat.secondhand.listing.domain.entity.VehicleListing;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingStatus;
import com.serhat.secondhand.listing.util.ListingErrorCodes;
import com.serhat.secondhand.listing.validation.common.ListingValidationEngine;
import com.serhat.secondhand.testsupport.RecordingTransactions;
import com.serhat.secondhand.user.application.UserBlockService;
import com.serhat.secondhand.user.domain.entity.User;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.mockito.Answers;
import org.mockito.stubbing.Answer;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.data.jpa.repository.JpaRepository;

import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Rules every listing vertical must keep, run against all six services. */
class CategoryListingServicesTest {

    private static final long OWNER_ID = 1L;
    private static final long BLOCKED_VIEWER_ID = 9L;
    private static final UUID LISTING_ID = UUID.randomUUID();

    /** Collaborators that answer with a Result succeed unless a test says otherwise. */
    private static final Answer<Object> RESULTS_SUCCEED = invocation ->
            invocation.getMethod().getReturnType() == Result.class
                    ? Result.success()
                    : Answers.RETURNS_DEFAULTS.answer(invocation);

    static Stream<Arguments> verticals() {
        return Stream.of(
                Arguments.of(VehicleListingService.class, new VehicleListing()),
                Arguments.of(ElectronicListingService.class, new ElectronicListing()),
                Arguments.of(RealEstateListingService.class, new RealEstateListing()),
                Arguments.of(ClothingListingService.class, new ClothingListing()),
                Arguments.of(BooksListingService.class, new BooksListing()),
                Arguments.of(SportsListingService.class, new SportsListing()));
    }

    @ParameterizedTest
    @MethodSource("verticals")
    void rejectedUpdate_rollsBackWhatWasAlreadyWritten(Class<?> type, Listing listing) throws Exception {
        RecordingTransactions transactions = new RecordingTransactions();
        Object service = transactions.proxy(service(type, listing, Result.error(ListingErrorCodes.INVALID_PRICE)));

        Result<?> result = update(service, type);

        assertThat(result.getErrorCode()).isEqualTo(ListingErrorCodes.INVALID_PRICE.getCode());
        assertThat(transactions.rollbacks()).isEqualTo(1);
        assertThat(transactions.commits()).isZero();
    }

    @ParameterizedTest
    @MethodSource("verticals")
    void validUpdate_commits(Class<?> type, Listing listing) throws Exception {
        RecordingTransactions transactions = new RecordingTransactions();
        Object service = transactions.proxy(service(type, listing, Result.success()));

        assertThat(update(service, type).isSuccess()).isTrue();
        assertThat(transactions.commits()).isEqualTo(1);
        assertThat(transactions.rollbacks()).isZero();
    }

    /** The base class method is reached by a self-call, so only an annotation on updateXxx itself evicts. */
    @ParameterizedTest
    @MethodSource("verticals")
    void update_evictsTheSellersListingPages(Class<?> type, Listing listing) {
        for (String name : List.of("update", "create")) {
            CacheEvict evict = method(type, name).getAnnotation(CacheEvict.class);
            assertThat(evict.cacheNames()).containsExactly(SellerListingsCacheVersion.CACHE);
            assertThat(evict.allEntries()).isFalse();
            assertThat(evict.key()).isEqualTo(name.equals("update") ? "#currentUserId" : "#sellerId");
        }
    }

    @ParameterizedTest
    @MethodSource("verticals")
    void details_ofUnpublishedListing_areHiddenFromGuestsAndOtherUsers(Class<?> type, Listing listing) throws Exception {
        Object service = service(type, listing, Result.success());

        for (ListingStatus status : List.of(ListingStatus.DRAFT, ListingStatus.INACTIVE, ListingStatus.DELETED)) {
            listing.setStatus(status);
            assertHidden(service, type, null, ListingErrorCodes.LISTING_NOT_FOUND);
            assertHidden(service, type, 5L, ListingErrorCodes.LISTING_NOT_FOUND);
        }
        assertHidden(service, type, OWNER_ID, ListingErrorCodes.LISTING_NOT_FOUND); // deleted: gone for the owner too
        for (ListingStatus status : List.of(ListingStatus.DRAFT, ListingStatus.INACTIVE)) {
            listing.setStatus(status);
            details(service, type, OWNER_ID); // the edit form reads the owner's draft here
        }
    }

    @ParameterizedTest
    @MethodSource("verticals")
    void details_ofActiveListing_areHiddenOnlyFromBlockedUsers(Class<?> type, Listing listing) throws Exception {
        Object service = service(type, listing, Result.success());

        details(service, type, null);
        details(service, type, 5L);
        assertHidden(service, type, BLOCKED_VIEWER_ID, ListingErrorCodes.LISTING_ACCESS_DENIED_BLOCKED);
    }

    private static void assertHidden(Object service, Class<?> type, Long viewerId, ListingErrorCodes expected) {
        assertThatThrownBy(() -> details(service, type, viewerId))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(expected.getCode());
    }

    /** Builds the service with mocks for every constructor argument; its repository returns {@code listing}. */
    private static Object service(Class<?> type, Listing listing, Result<Void> validation) throws Exception {
        listing.setId(LISTING_ID);
        listing.setStatus(ListingStatus.ACTIVE);
        listing.setSeller(User.builder().id(OWNER_ID).build());

        var constructor = type.getConstructors()[0];
        Object[] args = Arrays.stream(constructor.getParameterTypes())
                .map(parameter -> collaborator(parameter, listing, validation))
                .toArray();
        AbstractListingService<?, ?> service = (AbstractListingService<?, ?>) constructor.newInstance(args);

        UserBlockService blocks = mock(UserBlockService.class);
        when(blocks.isBlockedEitherWay(BLOCKED_VIEWER_ID, OWNER_ID)).thenReturn(true);
        service.setVisibilityPolicy(new ListingVisibilityPolicy(blocks));
        return service;
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    private static Object collaborator(Class<?> parameter, Listing listing, Result<Void> validation) {
        if (List.class.isAssignableFrom(parameter)) {
            return List.of();
        }
        Object mock = mock(parameter, RESULTS_SUCCEED);
        if (mock instanceof JpaRepository repository) {
            when(repository.findById(any())).thenReturn(Optional.of(listing));
        }
        if (mock instanceof ListingValidationEngine engine) {
            when(engine.cleanupAndValidate(any(), any())).thenReturn((Result) validation);
        }
        return mock;
    }

    private static Result<?> update(Object service, Class<?> type) throws Exception {
        Method update = method(type, "update");
        return (Result<?>) update.invoke(service, LISTING_ID, mock(update.getParameterTypes()[1]), OWNER_ID);
    }

    private static void details(Object service, Class<?> type, Long viewerId) throws Exception {
        Method details = Arrays.stream(type.getDeclaredMethods())
                .filter(m -> m.getName().endsWith("Details")).findFirst().orElseThrow();
        try {
            details.invoke(service, LISTING_ID, viewerId);
        } catch (InvocationTargetException e) {
            throw (Exception) e.getCause();
        }
    }

    private static Method method(Class<?> type, String prefix) {
        return Arrays.stream(type.getDeclaredMethods())
                .filter(m -> m.getName().startsWith(prefix) && m.getReturnType() == Result.class
                        && java.lang.reflect.Modifier.isPublic(m.getModifiers()) && !m.isBridge())
                .findFirst().orElseThrow();
    }
}
