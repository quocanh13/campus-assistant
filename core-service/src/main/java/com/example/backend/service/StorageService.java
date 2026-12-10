package com.example.backend.service;

import org.springframework.web.multipart.MultipartFile;

public interface StorageService {
    void uploadFile(String key, MultipartFile file);

    byte[] getFileContent(String key);

    void deleteFile(String key);
}
