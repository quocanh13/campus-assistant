package com.example.backend.dto.response.message;

import java.util.UUID;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
@AllArgsConstructor
public class RelatedDocumentResponse {
    private UUID id;
    private String name;
}
