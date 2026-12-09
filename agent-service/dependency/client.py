from app.config import app_config
from client.rag import DocumentRagClient, ConversationRagClient
from client.redis import RedisClient
from client.mysql_db import create_pool
from client.storage import S3, GoogleStorage, Storage
from app.config import app_config

_rag_client_config = app_config.rag_client_config
_redis_config = app_config.redis_config
_mysql_config = app_config.mysql_config
_storage_config = app_config.storage_config

document_rag_client = DocumentRagClient(_rag_client_config.base_url)
converstaion_rag_client = ConversationRagClient(_rag_client_config.base_url)

redis_client = RedisClient(
    host=_redis_config.host,
    port=_redis_config.port,
    db=_redis_config.db
)

mysql_pool = create_pool(
    host=_mysql_config.host,
    port=_mysql_config.port,
    user=_mysql_config.user,
    password=_mysql_config.password,
    database=_mysql_config.database,
    pool_name=_mysql_config.pool_name,
    pool_size=_mysql_config.pool_size
)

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