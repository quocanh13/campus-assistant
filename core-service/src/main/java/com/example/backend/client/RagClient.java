package com.example.backend.client;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

import com.example.backend.client.request.IngestionRequest;
import com.example.backend.client.request.IngestConversationRequest;
import com.example.backend.client.request.QueryRequest;
import com.example.backend.client.request.UpdateDocumentRequest;
import com.example.backend.client.response.QueryResponse;
import com.example.backend.client.response.RagBaseResponse;
import com.example.backend.config.RagConfig;
import com.example.backend.entity.Document;
import com.example.backend.exception.rag.RagException;

@Component
public class RagClient {
    private final Logger logger = LoggerFactory.getLogger(getClass());
    private final RestClient restClient;
    private final RestClient deleteRestClient;
    private final RagConfig ragConfig;

    public RagClient(
            @Qualifier("ragRestClient") RestClient restClient,
            @Qualifier("ragDeleteRestClient") RestClient deleteRestClient,
            RagConfig ragConfig) {
        this.restClient = restClient;
        this.deleteRestClient = deleteRestClient;
        this.ragConfig = ragConfig;
    }

    public Void ingestDocument(
        Document document,
        int fromCohort,
        int toCohort,
        ArrayList<String> keywords,
        LocalDateTime validAt,
        LocalDateTime expiredAt
    ){
        IngestionRequest body = new IngestionRequest(
            document.getId(), document.getMimeType(), document.getName(),
            fromCohort, toCohort, keywords,
            validAt.toString(), 
            expiredAt == null ? null : expiredAt.toString()
        );
        try{
            RagBaseResponse<Void> response = restClient.post()
                    .uri(ragConfig.getRagProperties().getBaseUrl() + "/document/ingest")
                    .body(body).retrieve()
                    .body(new ParameterizedTypeReference<RagBaseResponse<Void>>() {});
            logger.info("POST " + ragConfig.getRagProperties().getBaseUrl() + "/document/ingest" + " -> OK");
            return response.getData();
        } catch (RestClientResponseException e) {
            RagBaseResponse<Void> resonseData = e.getResponseBodyAs(new ParameterizedTypeReference<RagBaseResponse<Void>>() {});
            throw new RagException(resonseData, e.getStatusCode());
        } catch (ResourceAccessException e){
            throw ragUnavailable(e);
        } catch (RestClientException e){
            throw ragError(e);
        }
    }

    public QueryResponse query(String query){
        QueryRequest body = new QueryRequest(query);
        try{
            RagBaseResponse<QueryResponse> response = restClient.post()
                    .uri(ragConfig.getRagProperties().getBaseUrl() + "/document/retrieve")
                    .body(body).retrieve()
                    .body(new ParameterizedTypeReference<RagBaseResponse<QueryResponse>>() {});
            if(response == null)
                throw new IllegalStateException("Query response is null");
            logger.info("POST " + ragConfig.getRagProperties().getBaseUrl() + "/document/retrieve" + " -> OK");
            return response.getData();  
        } catch (RestClientResponseException e){
            RagBaseResponse<Void> resonseData = e.getResponseBodyAs(new ParameterizedTypeReference<RagBaseResponse<Void>>() {});
            throw new RagException(resonseData, e.getStatusCode());
        } catch (ResourceAccessException e){
            throw ragUnavailable(e);
        } catch (RestClientException e){
            throw ragError(e);
        }
    }

    public void deleteDocument(UUID fileId){
        try{
            deleteRestClient.delete()
                .uri(ragConfig.getRagProperties().getBaseUrl() + "/document/" + fileId.toString())
                .retrieve()
                .body(new ParameterizedTypeReference<RagBaseResponse<Void>>() {});
        } catch (RestClientResponseException e){
            RagBaseResponse<Void> responseData = e.getResponseBodyAs(new ParameterizedTypeReference<RagBaseResponse<Void>>() {});
            throw new RagException(responseData, e.getStatusCode());
        } catch (ResourceAccessException e){
            throw ragUnavailable(e);
        } catch (RestClientException e){
            throw ragError(e);
        }
    }

    public void updateDocument(
        UUID documentId,
        String name,
        LocalDateTime validAt,
        LocalDateTime expiredAt
    ){
        UpdateDocumentRequest body = UpdateDocumentRequest.builder()
            .name(name)
            .validAt(validAt == null ? null : validAt.toString())
            .expiredAt(expiredAt == null ? null : expiredAt.toString())
            .build();
        try{
            restClient.patch()
                .uri(ragConfig.getRagProperties().getBaseUrl() + "/document/" + documentId.toString())
                .body(body).retrieve()
                .body(new ParameterizedTypeReference<RagBaseResponse<Void>>() {});
            logger.info(
                "PATCH " + ragConfig.getRagProperties().getBaseUrl()
                + "/document/" + documentId + " -> OK"
            );
        } catch (RestClientResponseException e){
            RagBaseResponse<Void> responseData = e.getResponseBodyAs(new ParameterizedTypeReference<RagBaseResponse<Void>>() {});
            throw new RagException(responseData, e.getStatusCode());
        } catch (ResourceAccessException e){
            throw ragUnavailable(e);
        } catch (RestClientException e){
            throw ragError(e);
        }
    }

    public void ingestConversation(
        UUID conversationId,
        String title,
        List<IngestConversationRequest.Message> messages
    ){
        IngestConversationRequest body = IngestConversationRequest.builder()
            .conversationId(conversationId)
            .title(title)
            .messages(messages)
            .build();
        try{
            restClient.post()
                .uri(ragConfig.getRagProperties().getBaseUrl() + "/conversation/ingest")
                .body(body).retrieve()
                .body(new ParameterizedTypeReference<RagBaseResponse<Void>>() {});
            logger.info(
                "POST " + ragConfig.getRagProperties().getBaseUrl()
                + "/conversation/ingest (" + conversationId + ") -> OK"
            );
        } catch (RestClientResponseException e){
            RagBaseResponse<Void> responseData = e.getResponseBodyAs(new ParameterizedTypeReference<RagBaseResponse<Void>>() {});
            throw new RagException(responseData, e.getStatusCode());
        } catch (ResourceAccessException e){
            throw ragUnavailable(e);
        } catch (RestClientException e){
            throw ragError(e);
        }
    }

    public void deleteConversation(UUID conversationId){
        try{
            deleteRestClient.delete()
                .uri(ragConfig.getRagProperties().getBaseUrl() + "/conversation/" + conversationId.toString())
                .retrieve()
                .body(new ParameterizedTypeReference<RagBaseResponse<Void>>() {});
            logger.info(
                "DELETE " + ragConfig.getRagProperties().getBaseUrl()
                + "/conversation/" + conversationId + " -> OK"
            );
        } catch (RestClientResponseException e){
            RagBaseResponse<Void> responseData = e.getResponseBodyAs(new ParameterizedTypeReference<RagBaseResponse<Void>>() {});
            throw new RagException(responseData, e.getStatusCode());
        } catch (ResourceAccessException e){
            throw ragUnavailable(e);
        } catch (RestClientException e){
            throw ragError(e);
        }
    }

    private RagException ragUnavailable(ResourceAccessException exception) {
        logger.error("Cannot reach RAG service: {}", exception.getMessage());
        return RagException.builder()
                .statusCode(HttpStatus.SERVICE_UNAVAILABLE)
                .code("RAG_UNAVAILABLE")
                .message("RAG service is not reachable, please try again later")
                .detail(null)
                .build();
    }

    private RagException ragError(RestClientException exception) {
        logger.error("Unexpected response from RAG service: {}", exception.getMessage());
        return RagException.builder()
                .statusCode(HttpStatus.BAD_GATEWAY)
                .code("RAG_ERROR")
                .message("Cannot communicate with RAG service, please try again later")
                .detail(null)
                .build();
    }
}
