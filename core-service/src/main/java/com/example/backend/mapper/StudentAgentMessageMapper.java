package com.example.backend.mapper;

import java.util.List;

import com.example.backend.dto.response.message.RelatedDocumentResponse;
import com.example.backend.dto.response.message.StudentAgentMessageResponse;
import com.example.backend.entity.StudentAgentMessage;

public class StudentAgentMessageMapper {
    public static StudentAgentMessageResponse toResponse(StudentAgentMessage message) {
        return toResponse(message, List.of());
    }

    public static StudentAgentMessageResponse toResponse(
            StudentAgentMessage message,
            List<RelatedDocumentResponse> relatedDocument) {
        return StudentAgentMessageResponse.builder()
                .id(message.getId())
                .conversationId(message.getConversationId())
                .role(message.getRole())
                .content(message.getContent())
                .createdAt(message.getCreatedAt())
                .relatedDocument(relatedDocument == null ? List.of() : relatedDocument)
                .build();
    }
}
