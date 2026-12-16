package com.example.backend;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;

import com.example.backend.repository.LoggingJpaRepository;

@SpringBootApplication
@ConfigurationPropertiesScan
@EnableJpaRepositories(repositoryBaseClass = LoggingJpaRepository.class)
public class BackendApplication {
	public static void main(String[] args) {
        System.out.println("Test");
		SpringApplication.run(BackendApplication.class, args);
	}

}
