package com.serhat.secondhand.core.websocket;

import com.serhat.secondhand.core.redis.RedisKeys;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.listener.ChannelTopic;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;

@Configuration
public class StompFanoutConfig {

    @Bean
    public RedisMessageListenerContainer stompFanoutListenerContainer(RedisConnectionFactory connectionFactory,
                                                                      StompFanoutListener listener) {
        RedisMessageListenerContainer container = new RedisMessageListenerContainer();
        container.setConnectionFactory(connectionFactory);
        container.addMessageListener(listener, new ChannelTopic(RedisKeys.WEBSOCKET_FANOUT_CHANNEL));
        return container;
    }
}
