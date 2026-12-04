package com.example.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.example.backend.dto.request.CreateStudentAdminMessageRequest;
import com.example.backend.entity.ConversationState;
import com.example.backend.entity.StudentAdminConversation;
import com.example.backend.entity.StudentAdminMessage;
import com.example.backend.exception.business.BusinessError;
import com.example.backend.exception.business.BusinessException;
import com.example.backend.repository.AdminRepository;
import com.example.backend.repository.StudentAdminMessageRepository;
import com.example.backend.repository.StudentRepository;

@ExtendWith(MockitoExtension.class)
class StudentAdminMessageServiceTest {

    @Mock
    private StudentAdminMessageRepository messageRepository;

    @Mock
    private StudentAdminConversationService conversationService;

    @Mock
    private StudentRepository studentRepository;

    @Mock
    private AdminRepository adminRepository;

    @InjectMocks
    private StudentAdminMessageService messageService;

    @Test
    void rejectsSendingMessageToDoneConversation() {
        UUID conversationId = UUID.randomUUID();
        UUID accountId = UUID.randomUUID();
        StudentAdminConversation conversation = StudentAdminConversation.builder()
                .id(conversationId)
                .state(ConversationState.DONE)
                .build();
        when(conversationService.getParticipantConversation(conversationId, accountId))
                .thenReturn(conversation);

        CreateStudentAdminMessageRequest request = new CreateStudentAdminMessageRequest();
        request.setContent("Tin nhắn mới");

        BusinessException exception = assertThrows(
                BusinessException.class,
                () -> messageService.createMessage(conversationId, accountId, request));

        assertEquals(BusinessError.CONVERSATION_DONE.name(), exception.getCode());
        verify(messageRepository, never()).saveAndFlush(any(StudentAdminMessage.class));
    }
}
