import uuid
import boto3
from google.cloud import storage
from abc import ABC, abstractmethod

class Storage(ABC):
    @abstractmethod
    def get_file(self, document_id: uuid.UUID) -> bytes:
        pass

class GoogleStorage(Storage):
    def __init__(
        self, 
        bucket: str
    ):
        self.client = storage.Client()
        self.bucket = self.client.bucket(bucket)

    def get_file(self, document_id: uuid.UUID) -> bytes:
        blob = self.bucket.blob(str(document_id))
        return blob.download_as_bytes()

class S3(Storage):
    def __init__(
        self,
        url: str,
        root_user: str,
        root_password: str,
        bucket: str
    ):
        self.client = boto3.client(
            "s3",
            endpoint_url=url,
            aws_access_key_id=root_user,
            aws_secret_access_key=root_password
        )
        self.bucket = bucket
    
    def get_file(self, document_id: uuid.UUID) -> bytes:
        response = self.client.get_object(
            Bucket=self.bucket,
            Key=str(document_id)
        )

        data = response["Body"].read()
        return data
        
        
    