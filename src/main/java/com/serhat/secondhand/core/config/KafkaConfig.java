package com.serhat.secondhand.core.config;

import com.serhat.secondhand.escrow.application.EscrowKafkaProducer;
import com.serhat.secondhand.order.application.OrderKafkaProducer;
import lombok.RequiredArgsConstructor;
import org.apache.kafka.clients.admin.NewTopic;
import org.apache.kafka.common.TopicPartition;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.annotation.EnableKafka;
import org.springframework.kafka.config.TopicBuilder;
import org.springframework.kafka.core.KafkaAdmin;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.listener.DeadLetterPublishingRecoverer;
import org.springframework.kafka.listener.DefaultErrorHandler;
import org.springframework.util.backoff.FixedBackOff;

import java.util.stream.Stream;

/**
 * Topics and the retry/dead-letter rule. Producer, consumer and listener factories are Spring Boot's own, set up by
 * {@code spring.kafka.*} in application-core.yml.
 */
@Configuration
@EnableKafka
@RequiredArgsConstructor
public class KafkaConfig {

    public static final String PAYMENT_COMPLETED_TOPIC = "payment.completed.v1";
    public static final String PAYMENT_FAILED_TOPIC = "payment.failed.v1";
    public static final String PAYMENT_REFUNDED_TOPIC = "payment.refunded.v1";
    public static final String MAIL_DISPATCH_TOPIC = "mail.dispatch.v1";
    private static final String DLT_SUFFIX = ".DLT";

    private final KafkaTopicProperties topicProperties;

    /** Picked up by Boot's listener container factory: two retries a second apart, then {@code <topic>.DLT}. */
    @Bean
    public DefaultErrorHandler kafkaErrorHandler(KafkaTemplate<String, Object> kafkaTemplate) {
        DeadLetterPublishingRecoverer recoverer = new DeadLetterPublishingRecoverer(kafkaTemplate,
                (consumed, exception) -> new TopicPartition(consumed.topic() + DLT_SUFFIX, -1));
        return new DefaultErrorHandler(recoverer, new FixedBackOff(1000L, 2L));
    }

    @Bean
    public KafkaAdmin.NewTopics topics() {
        return new KafkaAdmin.NewTopics(Stream.of(
                        PAYMENT_COMPLETED_TOPIC, PAYMENT_FAILED_TOPIC, PAYMENT_REFUNDED_TOPIC, MAIL_DISPATCH_TOPIC,
                        EscrowKafkaProducer.ESCROW_RELEASED_TOPIC,
                        OrderKafkaProducer.ORDER_CANCELLED_TOPIC, OrderKafkaProducer.ORDER_REFUNDED_TOPIC)
                .map(name -> topic(name, topicProperties.partitions()))
                .toArray(NewTopic[]::new));
    }

    /** One per consumed topic; the recoverer lets Kafka choose the partition, so one is enough. */
    @Bean
    public KafkaAdmin.NewTopics deadLetterTopics() {
        return new KafkaAdmin.NewTopics(Stream.of(
                        PAYMENT_COMPLETED_TOPIC, EscrowKafkaProducer.ESCROW_RELEASED_TOPIC, MAIL_DISPATCH_TOPIC)
                .map(name -> topic(name + DLT_SUFFIX, 1))
                .toArray(NewTopic[]::new));
    }

    private NewTopic topic(String name, int partitions) {
        return TopicBuilder.name(name).partitions(partitions).replicas(topicProperties.replicas()).build();
    }
}
