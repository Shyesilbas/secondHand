package com.serhat.secondhand.core.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** Size of the topics {@link KafkaConfig} creates ({@code app.kafka.topics} in application-app.yml). */
@ConfigurationProperties(prefix = "app.kafka.topics")
public record KafkaTopicProperties(int partitions, short replicas) {
}
