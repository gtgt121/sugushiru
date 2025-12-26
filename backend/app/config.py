from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    # Database
    database_url: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/sugushiru"

    # WorkOS
    workos_api_key: str
    workos_client_id: str

    # Cerbos
    cerbos_host: str = "http://localhost:3592"

    # AI
    openai_api_key: str = ""
    anthropic_api_key: str = ""

    # Storage (Legacy S3/MinIO - kept for backward compatibility)
    s3_endpoint: str = "http://localhost:9000"
    s3_access_key: str = "minioadmin"
    s3_secret_key: str = "minioadmin"
    s3_bucket: str = "sugushiru-files"
    
    # Google Cloud Storage
    gcs_bucket: str = "knowledgehub-372e3.appspot.com"
    gcs_credentials_path: str = "/app/knowledgehub-372e3-ea4cdd15370a.json"

    # App
    app_host: str = "0.0.0.0"
    app_port: int = 8000
    cors_origins: str = "http://localhost:3000"

    class Config:
        env_file = ".env"


@lru_cache()
def get_settings() -> Settings:
    return Settings()

