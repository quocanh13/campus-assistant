package com.example.backend.service;

import java.util.UUID;

import org.springframework.stereotype.Service;

import com.example.backend.client.AgentClient;
import com.example.backend.client.response.AgentChatData;
import com.example.backend.dto.request.CreateStudentAgentMessageRequest;
import com.example.backend.dto.response.message.ChatWithAgentResponse;
import com.example.backend.entity.StudentAgentConversation;
import com.example.backend.exception.agent.AgentException;

import lombok.AllArgsConstructor;

@Service
@AllArgsConstructor
public class StudentAgentChatService {
    private final StudentAgentConversationService conversationService;
    private final StudentAgentMessageService messageService;
    private final AgentClient agentClient;

    /**
     * Sends the student's message to the agent-service and persists both sides
     * of the exchange only after the agent has replied successfully.
     */
    public ChatWithAgentResponse sendMessage(
            UUID conversationId,
            UUID accountId,
            CreateStudentAgentMessageRequest request) {
        StudentAgentConversation conversation =
                conversationService.getOwnedConversation(conversationId, accountId);

        messageService.ensureMessageNotExists(request.getId());

        String content = request.getContent().trim();
        AgentChatData agentData = agentClient.chat(
                conversationId,
                content,
                conversation.getStudentId());

        if (agentData == null) {
            throw new AgentException(
                    "AGENT_EMPTY_RESPONSE",
                    "Received empty response from agent service");
        }

        return messageService.createExchange(
                conversationId,
                request.getId(),
                content,
                agentData.getAnswer(),
                agentData.getRelatedDocument(),
                agentData.getToolData());
    }
}
