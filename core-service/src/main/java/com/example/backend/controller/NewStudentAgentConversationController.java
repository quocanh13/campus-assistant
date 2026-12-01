package com.example.backend.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.backend.dto.request.CreateStudentAgentMessageRequest;
import com.example.backend.dto.response.BaseResponse;
import com.example.backend.dto.response.conversation.StudentAgentConversationDetailResponse;
import com.example.backend.security.JwtData;
import com.example.backend.service.StudentAgentChatService;

import jakarta.validation.Valid;
import lombok.AllArgsConstructor;

@RestController
@RequestMapping("/new-student-agent-conversation")
@AllArgsConstructor
public class NewStudentAgentConversationController {
    private final StudentAgentChatService chatService;

    @PostMapping
    public ResponseEntity<BaseResponse<StudentAgentConversationDetailResponse>>
            createConversationWithMessage(
                    @AuthenticationPrincipal JwtData jwtData,
                    @Valid @RequestBody CreateStudentAgentMessageRequest request) {
        StudentAgentConversationDetailResponse conversation =
                chatService.createConversationWithMessage(jwtData.getAccountId(), request);
        BaseResponse<StudentAgentConversationDetailResponse> response = BaseResponse.success(
                "Create conversation successfully", conversation);
        return ResponseEntity.ok().body(response);
    }
}
