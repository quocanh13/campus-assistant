package com.example.backend.service;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.backend.client.response.AgentRelatedDocument;
import com.example.backend.dto.response.message.ChatWithAgentResponse;
import com.example.backend.dto.response.message.StudentAgentMessageResponse;
import com.example.backend.entity.MessageRole;
import com.example.backend.entity.StudentAgentMessage;
import com.example.backend.exception.business.BusinessError;
import com.example.backend.exception.business.BusinessException;
import com.example.backend.mapper.StudentAgentMessageMapper;
import com.example.backend.repository.StudentAgentMessageRepository;
import com.example.backend.utils.ResourceUtil;

import lombok.AllArgsConstructor;

@Service
@AllArgsConstructor
public class StudentAgentMessageService {
    private final StudentAgentMessageRepository messageRepository;
    private final StudentAgentConversationService conversationService;

    public void ensureMessageNotExists(UUID messageId) {
        if (messageId != null && messageRepository.existsById(messageId)) {
            throw new BusinessException(
                    BusinessError.MESSAGE_EXISTS,
                    ResourceUtil.createArgs(messageId));
        }
    }

    /**
     * Persists the student's message and the agent's reply in the same transaction.
     * Called only after the agent-service has answered successfully.
     */
    @Transactional
    public ChatWithAgentResponse createExchange(
            UUID conversationId,
            UUID studentMessageId,
            String content,
            String assistantContent,
            List<AgentRelatedDocument> relatedDocument,
            List<Map<String, Object>> toolData) {
        StudentAgentMessage studentMessage = StudentAgentMessage.builder()
                .id(studentMessageId == null ? UUID.randomUUID() : studentMessageId)
                .conversationId(conversationId)
                .role(MessageRole.STUDENT)
                .content(content.trim())
                .build();

        StudentAgentMessage assistantMessage = StudentAgentMessage.builder()
                .id(UUID.randomUUID())
                .conversationId(conversationId)
                .role(MessageRole.ASSISTANT)
                .content(assistantContent != null ? assistantContent : "")
                .build();

        try {
            studentMessage = messageRepository.saveAndFlush(studentMessage);
            assistantMessage = messageRepository.saveAndFlush(assistantMessage);
        } catch (DataIntegrityViolationException exception) {
            throw new BusinessException(BusinessError.CREATE_MESSAGE_FAILED);
        }

        return ChatWithAgentResponse.builder()
                .studentMessage(StudentAgentMessageMapper.toResponse(studentMessage))
                .assistantMessage(StudentAgentMessageMapper.toResponse(assistantMessage))
                .relatedDocument(relatedDocument)
                .toolData(toolData)
                .build();
    }

    @Transactional(readOnly = true)
    public StudentAgentMessageResponse getMessage(
            UUID conversationId,
            UUID messageId,
            UUID accountId) {
        conversationService.getOwnedConversation(conversationId, accountId);

        StudentAgentMessage message = messageRepository
                .findByIdAndConversationId(messageId, conversationId)
                .orElseThrow(() -> new BusinessException(
                        BusinessError.MESSAGE_NOT_FOUND,
                        ResourceUtil.createArgs(messageId)));

        return StudentAgentMessageMapper.toResponse(message);
    }

    @Transactional(readOnly = true)
    public List<StudentAgentMessageResponse> getMessages(UUID conversationId, UUID accountId) {
        conversationService.getOwnedConversation(conversationId, accountId);

        return messageRepository
                .findAllByConversationIdOrderByCreatedAtAsc(conversationId)
                .stream()
                .map(StudentAgentMessageMapper::toResponse)
                .toList();
    }
}
