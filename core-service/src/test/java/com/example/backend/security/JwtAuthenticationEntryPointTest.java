package com.example.backend.security;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;
import org.springframework.context.MessageSource;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import com.example.backend.config.MessageConfig;
import com.example.backend.exception.security.JwtAuthenticationError;
import com.example.backend.exception.security.JwtAuthenticationException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

class JwtAuthenticationEntryPointTest {

    private final MessageSource messageSource = new MessageConfig().messageSource();
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void messageSourceLoadsMessagesBundle() {
        String message = messageSource.getMessage(
                "exception.security.jwt.TOKEN_NOT_FOUND",
                null,
                LocaleContextHolder.getLocale());

        assertEquals("Token not found", message);
    }

    @Test
    void returns401InsteadOf500WhenTokenIsMissing() throws Exception {
        JwtAuthenticationEntryPoint entryPoint =
                new JwtAuthenticationEntryPoint(messageSource, objectMapper);
        MockHttpServletResponse response = new MockHttpServletResponse();

        entryPoint.commence(
                new MockHttpServletRequest(),
                response,
                new JwtAuthenticationException(JwtAuthenticationError.TOKEN_NOT_FOUND));

        assertEquals(401, response.getStatus());
        JsonNode body = objectMapper.readTree(response.getContentAsString());
        assertEquals("TOKEN_NOT_FOUND", body.get("code").asText());
        assertEquals("Token not found", body.get("message").asText());
    }
}
