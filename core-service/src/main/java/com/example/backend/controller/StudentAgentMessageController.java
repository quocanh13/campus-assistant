package com.example.backend.controller;

import java.util.List;
import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.backend.dto.request.CreateStudentAgentMessageRequest;
import com.example.backend.dto.response.BaseResponse;
import com.example.backend.dto.response.message.ChatWithAgentResponse;
import com.example.backend.dto.response.message.StudentAgentMessageResponse;
import com.example.backend.security.JwtData;
import com.example.backend.service.StudentAgentChatService;
import com.example.backend.service.StudentAgentMessageService;

import jakarta.validation.Valid;
import lombok.AllArgsConstructor;

@RestController
@RequestMapping({
        "/student-agent-conversations/{conversation_id}/messages",
        "/student_agent_conversation/{conversation_id}/messages"
})
@AllArgsConstructor
public class StudentAgentMessageController {
    private final StudentAgentMessageService messageService;
    private final StudentAgentChatService chatService;

    @PostMapping
    public ResponseEntity<BaseResponse<ChatWithAgentResponse>> createMessage(
            @AuthenticationPrincipal JwtData jwtData,
            @PathVariable("conversation_id") UUID conversationId,
            @Valid @RequestBody CreateStudentAgentMessageRequest request) {
        ChatWithAgentResponse chat = chatService.sendMessage(
                conversationId, jwtData.getAccountId(), request);
        BaseResponse<ChatWithAgentResponse> response = BaseResponse.success(
                "Send message successfully", chat);
        return ResponseEntity.ok().body(response);
    }

    @GetMapping
    public ResponseEntity<BaseResponse<List<StudentAgentMessageResponse>>> getMessages(
            @AuthenticationPrincipal JwtData jwtData,
            @PathVariable("conversation_id") UUID conversationId) {
        List<StudentAgentMessageResponse> messages = messageService.getMessages(
                conversationId, jwtData.getAccountId());
        BaseResponse<List<StudentAgentMessageResponse>> response = BaseResponse.success(
                "Get messages successfully", messages);
        return ResponseEntity.ok().body(response);
    }

    @GetMapping("/{messageId}")
    public ResponseEntity<BaseResponse<StudentAgentMessageResponse>> getMessage(
            @AuthenticationPrincipal JwtData jwtData,
            @PathVariable("conversation_id") UUID conversationId,
            @PathVariable UUID messageId) {
        StudentAgentMessageResponse message = messageService.getMessage(
                conversationId, messageId, jwtData.getAccountId());
        BaseResponse<StudentAgentMessageResponse> response = BaseResponse.success(
                "Get message successfully", message);
        return ResponseEntity.ok().body(response);
    }
}
