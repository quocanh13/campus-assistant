package com.example.backend.properties;

import org.springframework.boot.context.properties.ConfigurationProperties;

import lombok.AllArgsConstructor;
import lombok.Getter;

@ConfigurationProperties(prefix = "services.google-storage")
@Getter
@AllArgsConstructor
public class GoogleStorageProperties {
    private String bucket;
}
