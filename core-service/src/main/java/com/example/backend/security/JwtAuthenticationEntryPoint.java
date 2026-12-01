package com.example.backend.security;

import java.io.IOException;

import org.springframework.context.MessageSource;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.stereotype.Component;

import com.example.backend.dto.response.BaseResponse;
import com.example.backend.exception.security.JwtAuthenticationError;
import com.example.backend.exception.security.JwtAuthenticationException;
import com.fasterxml.jackson.databind.ObjectMapper;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@Component
public class JwtAuthenticationEntryPoint implements AuthenticationEntryPoint {
    private final MessageSource messageSource;
    private final ObjectMapper objectMapper;

    public JwtAuthenticationEntryPoint(MessageSource messageSource, ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
        this.messageSource = messageSource;
    }

    @Override
    public void commence(
            HttpServletRequest request,
            HttpServletResponse response,
            AuthenticationException authException
    ) throws IOException {
        JwtAuthenticationException jwtAuthException;
        if (authException instanceof JwtAuthenticationException exception) {
            jwtAuthException = exception;
        } else {
            jwtAuthException = new JwtAuthenticationException(
                    JwtAuthenticationError.TOKEN_NOT_FOUND);
        }

        String code = jwtAuthException.getCode();
        String message = messageSource.getMessage(
                "exception.security.jwt." + code,
                null,
                code,
                LocaleContextHolder.getLocale());

        BaseResponse<Void> body = BaseResponse.<Void>builder()
                .code(code)
                .message(message)
                .data(null)
                .build();

        response.setStatus(jwtAuthException.getStatusCode().value());
        response.setContentType("application/json");
        objectMapper.writeValue(response.getWriter(), body);
    }
}
