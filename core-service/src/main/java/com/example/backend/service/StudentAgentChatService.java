package com.example.backend.service;

import java.util.List;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import com.example.backend.client.AgentClient;
import com.example.backend.client.response.AgentChatData;
import com.example.backend.dto.request.CreateStudentAgentConversationRequest;
import com.example.backend.dto.request.CreateStudentAgentMessageRequest;
import com.example.backend.dto.response.conversation.StudentAgentConversationDetailResponse;
import com.example.backend.dto.response.conversation.StudentAgentConversationResponse;
import com.example.backend.dto.response.message.ChatWithAgentResponse;
import com.example.backend.dto.response.message.StudentAgentMessageResponse;
import com.example.backend.entity.StudentAgentConversation;
import com.example.backend.exception.agent.AgentException;

import lombok.AllArgsConstructor;

@Service
@AllArgsConstructor
public class StudentAgentChatService {
    private static final int MAX_TITLE_LENGTH = 80;
    private static final Logger logger = LoggerFactory.getLogger(StudentAgentChatService.class);

    private final StudentAgentConversationService conversationService;
    private final StudentAgentMessageService messageService;
    private final AgentClient agentClient;

    /**
     * Persists the student's message first, then forwards it to the
     * agent-service and stores the reply once it arrives. If the agent call
     * fails, the student's message stays in the database.
     */
    public ChatWithAgentResponse sendMessage(
            UUID conversationId,
            UUID accountId,
            CreateStudentAgentMessageRequest request) {
        StudentAgentConversation conversation =
                conversationService.getOwnedConversation(conversationId, accountId);

        messageService.ensureMessageNotExists(request.getId());

        String content = request.getContent().trim();
        StudentAgentMessageResponse studentMessage = messageService.createStudentMessage(
                conversationId,
                request.getId(),
                content);

        AgentChatData agentData = agentClient.chat(
                conversationId,
                content,
                conversation.getStudentId());

        if (agentData == null) {
            throw new AgentException(
                    "AGENT_EMPTY_RESPONSE",
                    "Received empty response from agent service");
        }

        StudentAgentMessageResponse assistantMessage = messageService.createAssistantMessage(
                conversationId,
                agentData.getAnswer(),
                agentData.getRelatedDocument());

        return ChatWithAgentResponse.builder()
                .studentMessage(studentMessage)
                .assistantMessage(assistantMessage)
                .relatedDocument(agentData.getRelatedDocument())
                .toolData(agentData.getToolData())
                .build();
    }

    /**
     * Generates a title from the first message, creates the conversation, then
     * sends that same message to the agent and stores both messages.
     */
    public StudentAgentConversationDetailResponse createConversationWithMessage(
            UUID accountId,
            CreateStudentAgentMessageRequest request) {
        conversationService.ensureStudentProfileExists(accountId);
        messageService.ensureMessageNotExists(request.getId());

        String content = request.getContent().trim();
        String title = resolveTitle(agentClient.generateTitle(content), content);

        CreateStudentAgentConversationRequest createRequest =
                new CreateStudentAgentConversationRequest();
        createRequest.setTitle(title);

        StudentAgentConversationResponse conversation =
                conversationService.createConversation(accountId, createRequest);

        ChatWithAgentResponse exchange;
        try {
            exchange = sendMessage(conversation.getId(), accountId, request);
        } catch (RuntimeException exception) {
            // Keep the conversation when the student's message was already
            // persisted; only remove it if nothing was written yet.
            if (!messageService.hasAnyMessage(conversation.getId())) {
                deleteConversationQuietly(conversation.getId(), accountId);
            }
            throw exception;
        }

        return StudentAgentConversationDetailResponse.builder()
                .id(conversation.getId())
                .title(conversation.getTitle())
                .studentId(conversation.getStudentId())
                .createdAt(conversation.getCreatedAt())
                .updatedAt(conversation.getUpdatedAt())
                .messages(List.of(
                        exchange.getStudentMessage(),
                        exchange.getAssistantMessage()))
                .build();
    }

    private String resolveTitle(String generatedTitle, String content) {
        String title = generatedTitle == null ? "" : generatedTitle.trim();
        if (title.isEmpty()) {
            title = content.replaceAll("\\s+", " ").trim();
        }
        if (title.length() > MAX_TITLE_LENGTH) {
            title = title.substring(0, MAX_TITLE_LENGTH).trim();
        }
        return title;
    }

    private void deleteConversationQuietly(UUID conversationId, UUID accountId) {
        try {
            conversationService.deleteConversation(conversationId, accountId);
        } catch (RuntimeException cleanupException) {
            logger.error(
                    "Failed to delete conversation {} after message send failure",
                    conversationId,
                    cleanupException);
        }
    }
}
