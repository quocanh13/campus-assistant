package com.example.backend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

import com.example.backend.exception.storage.StorageError;
import com.example.backend.exception.storage.StorageException;
import com.example.backend.properties.GoogleStorageProperties;
import com.google.cloud.storage.BlobId;
import com.google.cloud.storage.BlobInfo;
import com.google.cloud.storage.Storage;
import com.google.cloud.storage.StorageOptions;

@Component
@ConditionalOnProperty(name = "services.storage.type", havingValue = "GOOGLE")
public class GoogleStorageService implements StorageService {
    private final Storage storage;
    private final GoogleStorageProperties googleStorageProperties;
    private final Logger logger = LoggerFactory.getLogger(getClass());

    public GoogleStorageService(GoogleStorageProperties googleStorageProperties){
        this.googleStorageProperties = googleStorageProperties;
        this.storage = StorageOptions.getDefaultInstance().getService();
    }

    @Override
    public void uploadFile(String key, MultipartFile file){
        BlobId blobId = BlobId.of(googleStorageProperties.getBucket(), key);
        BlobInfo blobInfo = BlobInfo.newBuilder(blobId)
            .setContentType(file.getContentType())
            .build();
        try{
            storage.create(blobInfo, file.getBytes());
        } catch(Exception e){
            logger.error(e.getMessage());
            throw new StorageException(StorageError.UPLOAD_FILE_FAILED);
        }
    }

    @Override
    public byte[] getFileContent(String key) {
        BlobId blobId = BlobId.of(googleStorageProperties.getBucket(), key);
        try {
            return storage.readAllBytes(blobId);
        } catch (Exception e) {
            logger.error(e.getMessage());
            throw new StorageException(StorageError.GET_FILE_FAILED);
        }
    }

    @Override
    public void deleteFile(String key) {
        BlobId blobId = BlobId.of(googleStorageProperties.getBucket(), key);
        try {
            storage.delete(blobId);
        } catch (Exception e) {
            logger.error("Failed to delete Google Storage object: {}", key, e);
            throw new StorageException(StorageError.DELETE_FILE_FAILED);
        }
    }
}
