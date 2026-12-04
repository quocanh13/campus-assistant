package com.example.backend.repository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.example.backend.entity.MessageDocument;
import com.example.backend.entity.MessageDocumentId;

public interface MessageDocumentRepository
        extends JpaRepository<MessageDocument, MessageDocumentId> {
    List<MessageDocument> findAllByMessageId(UUID messageId);

    List<MessageDocument> findAllByMessageIdIn(Collection<UUID> messageIds);
}
