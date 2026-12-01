package com.example.backend.client;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import com.example.backend.client.response.AgentChatData;

class AgentClientTest {

    @Test
    void chatUsesSnakeCaseFields() {
        RestClient.Builder builder = RestClient.builder().baseUrl("http://agent-service");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        AgentClient agentClient = new AgentClient(builder.build());
        UUID conversationId = UUID.randomUUID();

        server.expect(requestTo("http://agent-service/conversations/" + conversationId))
                .andExpect(method(HttpMethod.POST))
                .andExpect(jsonPath("$.message").value("Học phí bao nhiêu?"))
                .andExpect(jsonPath("$.student_code").value(20210001))
                .andRespond(withSuccess("""
                        {
                          "code": "SUCCESS",
                          "data": {
                            "answer": "Học phí là ...",
                            "related_document": [
                              { "document_id": "doc-1", "chunk_indexes": [1, 2] }
                            ],
                            "tool_data": [
                              { "tool_name": "document_rag_search", "data": [] }
                            ]
                          }
                        }
                        """, MediaType.APPLICATION_JSON));

        AgentChatData data = agentClient.chat(conversationId, "Học phí bao nhiêu?", 20210001);

        assertEquals("Học phí là ...", data.getAnswer());
        assertEquals("doc-1", data.getRelatedDocument().get(0).getDocumentId());
        assertEquals(List.of(1, 2), data.getRelatedDocument().get(0).getChunkIndexes());
        assertEquals("document_rag_search", data.getToolData().get(0).get("tool_name"));
        server.verify();
    }

    @Test
    void generateTitleCallsConversationTitleEndpoint() {
        RestClient.Builder builder = RestClient.builder().baseUrl("http://agent-service");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        AgentClient agentClient = new AgentClient(builder.build());

        server.expect(requestTo("http://agent-service/conversation-title"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(jsonPath("$.message").value("Học phí học kỳ này là bao nhiêu?"))
                .andRespond(withSuccess("""
                        {
                          "code": "SUCCESS",
                          "data": { "title": "Học phí học kỳ này" }
                        }
                        """, MediaType.APPLICATION_JSON));

        String title = agentClient.generateTitle("Học phí học kỳ này là bao nhiêu?");

        assertEquals("Học phí học kỳ này", title);
        server.verify();
    }
}
