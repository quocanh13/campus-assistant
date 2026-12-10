package com.example.backend.properties;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Configuration
@ConfigurationProperties(prefix = "frontend")
public class FrontendProperties {
    /**
     * Allowed frontend origin(s) for CORS. Supports a comma-separated list.
     */
    private String origin;
}
