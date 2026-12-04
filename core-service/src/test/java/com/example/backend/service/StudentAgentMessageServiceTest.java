package com.example.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.example.backend.dto.response.message.StudentAgentMessageResponse;
import com.example.backend.entity.Document;
import com.example.backend.entity.MessageDocument;
import com.example.backend.entity.StudentAgentMessage;
import com.example.backend.repository.DocumentRepository;
import com.example.backend.repository.MessageDocumentRepository;
import com.example.backend.repository.StudentAgentMessageRepository;

@ExtendWith(MockitoExtension.class)
class StudentAgentMessageServiceTest {

    @Mock
    private StudentAgentMessageRepository messageRepository;

    @Mock
    private MessageDocumentRepository messageDocumentRepository;

    @Mock
    private DocumentRepository documentRepository;

    @Mock
    private StudentAgentConversationService conversationService;

    @InjectMocks
    private StudentAgentMessageService messageService;

    @Test
    void savesRelatedDocumentsOfAssistantMessage() {
        UUID conversationId = UUID.randomUUID();
        UUID documentId = UUID.randomUUID();
        Document document = Document.builder()
                .id(documentId)
                .name("quy-che-dao-tao.pdf")
                .build();

        when(messageRepository.saveAndFlush(any(StudentAgentMessage.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        when(documentRepository.findAllById(any()))
                .thenReturn(List.of(document));

        StudentAgentMessageResponse response = messageService.createAssistantMessage(
                conversationId,
                "Theo quy chế ...",
                List.of(documentId.toString()));

        assertEquals(1, response.getRelatedDocument().size());
        assertEquals(documentId, response.getRelatedDocument().get(0).getId());
        assertEquals("quy-che-dao-tao.pdf", response.getRelatedDocument().get(0).getName());

        ArgumentCaptor<List<MessageDocument>> captor = captor();
        verify(messageDocumentRepository).saveAll(captor.capture());

        List<MessageDocument> saved = captor.getValue();
        assertEquals(1, saved.size());
        assertEquals(response.getId(), saved.get(0).getMessageId());
        assertEquals(documentId, saved.get(0).getDocumentId());
    }

    @Test
    void skipsInvalidAndMissingDocuments() {
        UUID conversationId = UUID.randomUUID();
        UUID existingId = UUID.randomUUID();
        UUID missingId = UUID.randomUUID();

        when(messageRepository.saveAndFlush(any(StudentAgentMessage.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        when(documentRepository.findAllById(any()))
                .thenReturn(List.of(Document.builder()
                        .id(existingId)
                        .name("quy-dinh.pdf")
                        .build()));

        StudentAgentMessageResponse response = messageService.createAssistantMessage(
                conversationId,
                "answer",
                List.of(existingId.toString(), missingId.toString(), "not-a-uuid"));

        assertEquals(List.of(existingId),
                response.getRelatedDocument().stream().map(item -> item.getId()).toList());

        ArgumentCaptor<List<MessageDocument>> captor = captor();
        verify(messageDocumentRepository).saveAll(captor.capture());
        assertEquals(1, captor.getValue().size());
        assertEquals(existingId, captor.getValue().get(0).getDocumentId());
    }

    @Test
    void storesNoRelatedDocumentsWhenAgentReturnsNone() {
        when(messageRepository.saveAndFlush(any(StudentAgentMessage.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        StudentAgentMessageResponse response = messageService.createAssistantMessage(
                UUID.randomUUID(),
                "answer",
                List.of());

        assertTrue(response.getRelatedDocument().isEmpty());
    }

    @SuppressWarnings("unchecked")
    private static ArgumentCaptor<List<MessageDocument>> captor() {
        return ArgumentCaptor.forClass(List.class);
    }
}
