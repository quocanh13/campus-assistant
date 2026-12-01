package com.example.backend.service;

import java.util.List;
import java.util.UUID;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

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
     * Persists and commits the student's message before it is forwarded to the
     * agent-service, so the question is never lost when the agent call fails.
     */
    @Transactional
    public StudentAgentMessageResponse createStudentMessage(
            UUID conversationId,
            UUID messageId,
            String content) {
        StudentAgentMessage message = StudentAgentMessage.builder()
                .id(messageId == null ? UUID.randomUUID() : messageId)
                .conversationId(conversationId)
                .role(MessageRole.STUDENT)
                .content(content.trim())
                .build();

        try {
            return StudentAgentMessageMapper.toResponse(
                    messageRepository.saveAndFlush(message));
        } catch (DataIntegrityViolationException exception) {
            throw new BusinessException(BusinessError.CREATE_MESSAGE_FAILED);
        }
    }

    /**
     * Persists the agent's reply after the agent-service has answered.
     */
    @Transactional
    public StudentAgentMessageResponse createAssistantMessage(
            UUID conversationId,
            String content) {
        StudentAgentMessage message = StudentAgentMessage.builder()
                .id(UUID.randomUUID())
                .conversationId(conversationId)
                .role(MessageRole.ASSISTANT)
                .content(content != null ? content : "")
                .build();

        try {
            return StudentAgentMessageMapper.toResponse(
                    messageRepository.saveAndFlush(message));
        } catch (DataIntegrityViolationException exception) {
            throw new BusinessException(BusinessError.CREATE_MESSAGE_FAILED);
        }
    }

    @Transactional(readOnly = true)
    public boolean hasAnyMessage(UUID conversationId) {
        return messageRepository.existsByConversationId(conversationId);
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
