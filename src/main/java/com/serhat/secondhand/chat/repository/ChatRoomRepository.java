package com.serhat.secondhand.chat.repository;

import com.serhat.secondhand.chat.entity.ChatRoom;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;

@Repository
public interface ChatRoomRepository extends JpaRepository<ChatRoom, Long> {

    /** A room the user deleted stays out of their list until a message newer than the hide arrives. */
    String NOT_HIDDEN_FOR_USER = "AND NOT EXISTS (SELECT 1 FROM ChatRoomHide h WHERE h.chatRoomId = cr.id "
            + "AND h.userId = :userId AND (cr.lastMessageTime IS NULL OR cr.lastMessageTime <= h.hiddenAt)) ";
    
    /**
     * One page of the user's room ids, newest activity first. Ids only, so the page is limited in SQL;
     * fetching the participantIds collection here would make Hibernate paginate in memory.
     */
    @Query(value = "SELECT cr.id FROM ChatRoom cr WHERE :userId MEMBER OF cr.participantIds " + NOT_HIDDEN_FOR_USER +
            "ORDER BY cr.lastMessageTime DESC NULLS LAST, cr.updatedAt DESC, cr.id DESC",
            countQuery = "SELECT COUNT(cr) FROM ChatRoom cr WHERE :userId MEMBER OF cr.participantIds " + NOT_HIDDEN_FOR_USER)
    Page<Long> findRoomIdPageByParticipantId(@Param("userId") Long userId, Pageable pageable);

    @EntityGraph(attributePaths = {"participantIds"})
    @Query("SELECT cr FROM ChatRoom cr WHERE cr.id IN :ids")
    List<ChatRoom> findAllWithParticipantsByIdIn(@Param("ids") Collection<Long> ids);
    
    @Query("SELECT cr FROM ChatRoom cr WHERE cr.roomType = 'DIRECT' AND :userId1 MEMBER OF cr.participantIds AND :userId2 MEMBER OF cr.participantIds ORDER BY cr.createdAt ASC")
    List<ChatRoom> findDirectChatRooms(@Param("userId1") Long userId1, @Param("userId2") Long userId2);
    
    default Optional<ChatRoom> findDirectChatRoom(Long userId1, Long userId2) {
        List<ChatRoom> rooms = findDirectChatRooms(userId1, userId2);
        return rooms.isEmpty() ? Optional.empty() : Optional.of(rooms.get(0));
    }

    @Query("SELECT cr FROM ChatRoom cr WHERE cr.roomType = 'LISTING' AND cr.listingId = :listingId AND :userId MEMBER OF cr.participantIds ORDER BY cr.createdAt ASC")
    List<ChatRoom> findListingChatRooms(@Param("listingId") String listingId, @Param("userId") Long userId);

    /**
     * Makes requests that open the same conversation wait for each other until the transaction ends, so the
     * second one finds the room the first one saved. Call it before looking the room up.
     */
    @Query(value = "SELECT CAST(pg_advisory_xact_lock(hashtextextended(:conversationKey, 0)) AS text)", nativeQuery = true)
    String lockConversation(@Param("conversationKey") String conversationKey);

}
