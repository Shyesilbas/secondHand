package com.serhat.secondhand.user.application;

import com.serhat.secondhand.user.domain.dto.UserDto;
import com.serhat.secondhand.user.domain.mapper.UserMapper;
import com.serhat.secondhand.user.domain.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Component;

/**
 * Cache boundary for {@code user:profile}, separated from {@link UserService} so reads and evictions
 * always pass through the Spring cache proxy without self-injection.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class UserProfileCache {

    private final UserRepository userRepository;
    private final UserMapper userMapper;

    @Cacheable(value = "user:profile", key = "#id")
    public UserDto getById(Long id) {
        log.info("[CACHE MISS] user:profile:{}", id);
        return userRepository.findById(id)
                .map(userMapper::toDto)
                .orElse(null);
    }

    @CacheEvict(value = "user:profile", key = "#userId")
    public void evict(Long userId) {
        // Evicted by Spring Cache.
    }
}
