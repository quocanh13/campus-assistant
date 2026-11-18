package com.example.backend.properties;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.lang.NonNull;

import lombok.Getter;

@ConfigurationProperties(prefix = "services.rag")
@Getter
public class RagProperties {
    @NonNull
    private final String baseUrl;
    private final Duration connectTimeout;
    private final Duration readTimeout;
    private final Duration deleteTimeout;

    public RagProperties(
            @NonNull String baseUrl,
            @DefaultValue("3s") Duration connectTimeout,
            @DefaultValue("30s") Duration readTimeout,
            @DefaultValue("5s") Duration deleteTimeout) {
        this.baseUrl = baseUrl;
        this.connectTimeout = connectTimeout;
        this.readTimeout = readTimeout;
        this.deleteTimeout = deleteTimeout;
    }
}
