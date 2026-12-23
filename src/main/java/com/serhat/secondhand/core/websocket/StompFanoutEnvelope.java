package com.serhat.secondhand.core.websocket;

import com.serhat.secondhand.core.redis.RedisKeys;

/** One fan-out message on {@link RedisKeys#WEBSOCKET_FANOUT_CHANNEL}: the STOMP destination and the JSON body. */
public record StompFanoutEnvelope(String destination, String payloadJson) {
}
