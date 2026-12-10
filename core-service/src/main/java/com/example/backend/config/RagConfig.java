package com.example.backend.config;

import java.net.http.HttpClient;
import java.time.Duration;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import com.example.backend.properties.RagProperties;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Configuration
@Getter
@AllArgsConstructor
public class RagConfig {
    private final RagProperties ragProperties;

    @Bean
    public RestClient ragRestClient(){
        return buildRestClient(ragProperties.getReadTimeout());
    }

    @Bean
    public RestClient ragDeleteRestClient(){
        return buildRestClient(ragProperties.getDeleteTimeout());
    }

    private RestClient buildRestClient(Duration readTimeout) {
        // Đặt timeout để không bị treo vô hạn khi RAG service không phản hồi
        HttpClient httpClient = HttpClient.newBuilder()
                .connectTimeout(ragProperties.getConnectTimeout())
                .build();

        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(httpClient);
        requestFactory.setReadTimeout(readTimeout);

        return RestClient.builder()
                .baseUrl(ragProperties.getBaseUrl())
                .requestFactory(requestFactory)
                // RestClient tự tạo (không qua Spring Boot) sẽ chọn XML converter trước
                // JSON nếu jackson-dataformat-xml có trên classpath. Ép JSON để RAG
                // (FastAPI/Pydantic) nhận đúng body dạng object thay vì XML -> 422.
                .defaultHeader(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                .build();
    }
}
