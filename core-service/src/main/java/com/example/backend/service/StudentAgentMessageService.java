package com.example.backend.service;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.backend.dto.response.message.RelatedDocumentResponse;
import com.example.backend.dto.response.message.StudentAgentMessageResponse;
import com.example.backend.entity.Document;
import com.example.backend.entity.MessageDocument;
import com.example.backend.entity.MessageRole;
import com.example.backend.entity.StudentAgentMessage;
import com.example.backend.exception.business.BusinessError;
import com.example.backend.exception.business.BusinessException;
import com.example.backend.mapper.StudentAgentMessageMapper;
import com.example.backend.repository.DocumentRepository;
import com.example.backend.repository.MessageDocumentRepository;
import com.example.backend.repository.StudentAgentMessageRepository;
import com.example.backend.utils.ResourceUtil;

import lombok.AllArgsConstructor;

@Service
@AllArgsConstructor
public class StudentAgentMessageService {
    private final StudentAgentMessageRepository messageRepository;
    private final MessageDocumentRepository messageDocumentRepository;
    private final DocumentRepository documentRepository;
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
     * Persists the agent's reply and the documents it used to answer. Both are
     * written in the same transaction so a message never points to missing
     * rows.
     */
    @Transactional
    public StudentAgentMessageResponse createAssistantMessage(
            UUID conversationId,
            String content,
            List<String> relatedDocumentIds) {
        StudentAgentMessage message = StudentAgentMessage.builder()
                .id(UUID.randomUUID())
                .conversationId(conversationId)
                .role(MessageRole.ASSISTANT)
                .content(content != null ? content : "")
                .build();

        StudentAgentMessage savedMessage;
        try {
            savedMessage = messageRepository.saveAndFlush(message);
        } catch (DataIntegrityViolationException exception) {
            throw new BusinessException(BusinessError.CREATE_MESSAGE_FAILED);
        }

        List<RelatedDocumentResponse> relatedDocument =
                saveRelatedDocuments(savedMessage.getId(), relatedDocumentIds);

        return StudentAgentMessageMapper.toResponse(savedMessage, relatedDocument);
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

        List<RelatedDocumentResponse> relatedDocument = loadRelatedDocuments(
                List.of(message.getId()))
                .getOrDefault(message.getId(), List.of());

        return StudentAgentMessageMapper.toResponse(message, relatedDocument);
    }

    @Transactional(readOnly = true)
    public List<StudentAgentMessageResponse> getMessages(UUID conversationId, UUID accountId) {
        conversationService.getOwnedConversation(conversationId, accountId);

        List<StudentAgentMessage> messages = messageRepository
                .findAllByConversationIdOrderByCreatedAtAsc(conversationId);

        Map<UUID, List<RelatedDocumentResponse>> relatedDocuments =
                loadRelatedDocuments(messages.stream()
                        .map(StudentAgentMessage::getId)
                        .toList());

        return messages.stream()
                .map(message -> StudentAgentMessageMapper.toResponse(
                        message,
                        relatedDocuments.getOrDefault(message.getId(), List.of())))
                .toList();
    }

    private List<RelatedDocumentResponse> saveRelatedDocuments(
            UUID messageId,
            List<String> relatedDocumentIds) {
        if (relatedDocumentIds == null || relatedDocumentIds.isEmpty()) {
            return List.of();
        }

        List<UUID> requestedIds = relatedDocumentIds.stream()
                .filter(Objects::nonNull)
                .map(String::trim)
                .filter(value -> !value.isEmpty())
                .map(this::parseDocumentId)
                .filter(Objects::nonNull)
                .distinct()
                .toList();

        if (requestedIds.isEmpty()) {
            return List.of();
        }

        // Only keep documents that actually exist in the core database so the
        // foreign key on message_document cannot fail because of stale ids.
        Map<UUID, Document> documentsById = documentRepository.findAllById(requestedIds)
                .stream()
                .collect(Collectors.toMap(Document::getId, document -> document));

        List<UUID> validIds = requestedIds.stream()
                .filter(documentsById::containsKey)
                .toList();

        if (validIds.isEmpty()) {
            return List.of();
        }

        try {
            messageDocumentRepository.saveAll(validIds.stream()
                    .map(documentId -> MessageDocument.builder()
                            .messageId(messageId)
                            .documentId(documentId)
                            .build())
                    .toList());
        } catch (DataIntegrityViolationException exception) {
            throw new BusinessException(BusinessError.CREATE_MESSAGE_FAILED);
        }

        return validIds.stream()
                .map(documentId -> RelatedDocumentResponse.builder()
                        .id(documentId)
                        .name(documentsById.get(documentId).getName())
                        .build())
                .toList();
    }

    private Map<UUID, List<RelatedDocumentResponse>> loadRelatedDocuments(
            Collection<UUID> messageIds) {
        if (messageIds == null || messageIds.isEmpty()) {
            return Map.of();
        }

        List<MessageDocument> links = messageDocumentRepository.findAllByMessageIdIn(messageIds);
        if (links.isEmpty()) {
            return Map.of();
        }

        List<UUID> documentIds = links.stream()
                .map(MessageDocument::getDocumentId)
                .distinct()
                .toList();

        Map<UUID, Document> documentsById = documentRepository.findAllById(documentIds)
                .stream()
                .collect(Collectors.toMap(Document::getId, document -> document));

        Map<UUID, List<RelatedDocumentResponse>> result = new HashMap<>();
        for (MessageDocument link : links) {
            Document document = documentsById.get(link.getDocumentId());
            if (document == null) {
                continue;
            }
            result.computeIfAbsent(link.getMessageId(), key -> new ArrayList<>())
                    .add(RelatedDocumentResponse.builder()
                            .id(document.getId())
                            .name(document.getName())
                            .build());
        }
        return result;
    }

    private UUID parseDocumentId(String value) {
        try {
            return UUID.fromString(value);
        } catch (IllegalArgumentException exception) {
            return null;
        }
    }
}
