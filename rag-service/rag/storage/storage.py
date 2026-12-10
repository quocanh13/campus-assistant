import uuid
from abc import ABC, abstractmethod
from google.cloud import storage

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
