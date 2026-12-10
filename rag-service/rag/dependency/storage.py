from app.config import app_config
from rag.storage.storage import Storage, GoogleStorage
from rag.storage.s3_storage import S3

_storage_config = app_config.storage_config

storage: Storage
if _storage_config.storage_type == "S3":
    storage = S3(
        url=_storage_config.s3.url,
        bucket=_storage_config.s3.bucket,
        root_user=_storage_config.s3.root_user,
        root_password=_storage_config.s3.root_password
    )
elif _storage_config.storage_type == "GOOGLE":
    storage = GoogleStorage(bucket=_storage_config.google.bucket)
else:
    raise RuntimeError("Invalid STORAGE_TYPE = " + _storage_config.storage_type)
