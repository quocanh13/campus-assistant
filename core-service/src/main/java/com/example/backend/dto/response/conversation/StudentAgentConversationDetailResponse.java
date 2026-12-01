package com.example.backend.dto.response.conversation;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import com.example.backend.dto.response.message.StudentAgentMessageResponse;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
@AllArgsConstructor
public class StudentAgentConversationDetailResponse {
    private UUID id;
    private String title;
    private Integer studentId;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private List<StudentAgentMessageResponse> messages;
}
