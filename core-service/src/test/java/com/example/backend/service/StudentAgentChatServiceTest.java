package com.example.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.example.backend.client.AgentClient;
import com.example.backend.client.response.AgentChatData;
import com.example.backend.dto.request.CreateStudentAgentMessageRequest;
import com.example.backend.dto.response.message.ChatWithAgentResponse;
import com.example.backend.dto.response.message.StudentAgentMessageResponse;
import com.example.backend.entity.MessageRole;
import com.example.backend.entity.StudentAgentConversation;
import com.example.backend.exception.agent.AgentException;

@ExtendWith(MockitoExtension.class)
class StudentAgentChatServiceTest {

    @Mock
    private StudentAgentConversationService conversationService;

    @Mock
    private StudentAgentMessageService messageService;

    @Mock
    private AgentClient agentClient;

    @InjectMocks
    private StudentAgentChatService chatService;

    @Test
    void savesStudentMessageBeforeCallingAgent() {
        UUID conversationId = UUID.randomUUID();
        UUID accountId = UUID.randomUUID();
        CreateStudentAgentMessageRequest request = request("Học phí kỳ này?");

        StudentAgentConversation conversation = StudentAgentConversation.builder()
                .id(conversationId)
                .studentId(20210001)
                .build();
        StudentAgentMessageResponse studentMessage = message(
                conversationId, MessageRole.STUDENT, "Học phí kỳ này?");
        StudentAgentMessageResponse assistantMessage = message(
                conversationId, MessageRole.ASSISTANT, "Học phí là ...");

        when(conversationService.getOwnedConversation(conversationId, accountId))
                .thenReturn(conversation);
        when(messageService.createStudentMessage(conversationId, null, "Học phí kỳ này?"))
                .thenReturn(studentMessage);
        when(agentClient.chat(conversationId, "Học phí kỳ này?", 20210001))
                .thenReturn(new AgentChatData(
                        "Học phí là ...", List.of("doc-1"), List.of()));
        when(messageService.createAssistantMessage(
                conversationId, "Học phí là ...", List.of("doc-1")))
                .thenReturn(assistantMessage);

        ChatWithAgentResponse response = chatService.sendMessage(conversationId, accountId, request);

        InOrder order = inOrder(messageService, agentClient);
        order.verify(messageService)
                .createStudentMessage(conversationId, null, "Học phí kỳ này?");
        order.verify(agentClient).chat(conversationId, "Học phí kỳ này?", 20210001);
        order.verify(messageService)
                .createAssistantMessage(conversationId, "Học phí là ...", List.of("doc-1"));

        assertEquals(studentMessage, response.getStudentMessage());
        assertEquals(assistantMessage, response.getAssistantMessage());
    }

    @Test
    void keepsStudentMessageAndSkipsAssistantWhenAgentFails() {
        UUID conversationId = UUID.randomUUID();
        UUID accountId = UUID.randomUUID();
        CreateStudentAgentMessageRequest request = request("Học phí kỳ này?");

        StudentAgentConversation conversation = StudentAgentConversation.builder()
                .id(conversationId)
                .studentId(20210001)
                .build();
        StudentAgentMessageResponse studentMessage = message(
                conversationId, MessageRole.STUDENT, "Học phí kỳ này?");

        when(conversationService.getOwnedConversation(conversationId, accountId))
                .thenReturn(conversation);
        when(messageService.createStudentMessage(conversationId, null, "Học phí kỳ này?"))
                .thenReturn(studentMessage);
        when(agentClient.chat(conversationId, "Học phí kỳ này?", 20210001))
                .thenThrow(new AgentException("AGENT_CONNECTION_ERROR", "Agent is down"));

        assertThrows(AgentException.class,
                () -> chatService.sendMessage(conversationId, accountId, request));

        InOrder order = inOrder(messageService, agentClient);
        order.verify(messageService)
                .createStudentMessage(conversationId, null, "Học phí kỳ này?");
        order.verify(agentClient).chat(conversationId, "Học phí kỳ này?", 20210001);
        verify(messageService, never()).createAssistantMessage(any(), anyString(), any());
    }

    private static CreateStudentAgentMessageRequest request(String content) {
        CreateStudentAgentMessageRequest request = new CreateStudentAgentMessageRequest();
        request.setContent(content);
        return request;
    }

    private static StudentAgentMessageResponse message(
            UUID conversationId,
            MessageRole role,
            String content) {
        return StudentAgentMessageResponse.builder()
                .id(UUID.randomUUID())
                .conversationId(conversationId)
                .role(role)
                .content(content)
                .build();
    }
}
