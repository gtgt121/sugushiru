from google.cloud import storage
from google.oauth2 import service_account
from google.cloud.exceptions import Forbidden
from app.config import get_settings
import uuid
import os
from typing import Tuple

settings = get_settings()


class StorageService:
    def __init__(self):
        """Initialize Google Cloud Storage client"""
        # サービスアカウントの認証情報を使用
        credentials_path = settings.gcs_credentials_path
        
        if os.path.exists(credentials_path):
            print(f"[DEBUG] Loading GCS credentials from: {credentials_path}")
            credentials = service_account.Credentials.from_service_account_file(
                credentials_path
            )
            # プロジェクトIDを認証情報ファイルから取得
            import json
            with open(credentials_path, 'r') as f:
                creds_data = json.load(f)
                project_id = creds_data.get('project_id')
            
            self.storage_client = storage.Client(
                credentials=credentials,
                project=project_id
            )
            print(f"[DEBUG] GCS client initialized with project: {project_id}")
        else:
            print(f"[WARNING] GCS credentials file not found at: {credentials_path}, using default credentials")
            # 認証情報ファイルがない場合はデフォルトの認証情報を使用（環境変数など）
            self.storage_client = storage.Client()
        
        self.bucket_name = settings.gcs_bucket
        print(f"[DEBUG] Using GCS bucket: {self.bucket_name}")
        self._ensure_bucket_exists()

    def _ensure_bucket_exists(self):
        """Ensure the GCS bucket exists"""
        try:
            bucket = self.storage_client.bucket(self.bucket_name)
            # バケットの存在確認は権限が必要なため、エラーを無視して続行
            # 実際のアップロード時にエラーが発生する場合は、その時点で対処
            try:
                bucket.reload()  # バケット情報を取得（存在確認）
                print(f"[DEBUG] GCS bucket exists: {self.bucket_name}")
            except Exception as e:
                print(f"[WARNING] Could not verify bucket existence (this is OK if bucket exists): {e}")
                # バケットが存在しない場合は作成を試みる（権限がある場合）
                try:
                    bucket = self.storage_client.create_bucket(self.bucket_name)
                    print(f"[DEBUG] Created bucket: {self.bucket_name}")
                except Exception as create_error:
                    print(f"[WARNING] Could not create bucket {self.bucket_name}: {create_error}")
                    print(f"[INFO] Continuing anyway - bucket may already exist or will be created manually")
        except Exception as e:
            print(f"[WARNING] Error checking bucket existence (continuing anyway): {e}")

    async def upload_file(
        self, 
        file_content: bytes, 
        filename: str, 
        content_type: str,
        user_id: str = None,
        team_id: str = None
    ) -> Tuple[str, str]:
        """
        Upload file to Google Cloud Storage and return (gcs_path, url)
        
        Args:
            file_content: File content as bytes
            filename: Original filename
            content_type: MIME type of the file
            user_id: User ID who uploaded the file
            team_id: Team ID the file belongs to
        
        Returns:
            Tuple of (gcs_path, public_url)
        """
        # Generate unique file ID
        file_extension = filename.split(".")[-1] if "." in filename else ""
        file_id = str(uuid.uuid4())
        file_name_with_ext = f"{file_id}.{file_extension}" if file_extension else file_id
        
        # Create organized path structure: users/{user_id}/teams/{team_id}/documents/{file_id}.{ext}
        if user_id and team_id:
            gcs_path = f"users/{user_id}/teams/{team_id}/documents/{file_name_with_ext}"
        elif user_id:
            gcs_path = f"users/{user_id}/documents/{file_name_with_ext}"
        else:
            # Fallback for backward compatibility
            gcs_path = f"documents/{file_name_with_ext}"
        
        # Get bucket and blob
        bucket = self.storage_client.bucket(self.bucket_name)
        blob = bucket.blob(gcs_path)
        
        # Set metadata
        blob.content_type = content_type
        blob.metadata = {
            'original_filename': filename,
            'user_id': user_id or '',
            'team_id': team_id or ''
        }
        
        # Upload file
        try:
            blob.upload_from_string(file_content, content_type=content_type)
            print(f"[DEBUG] File uploaded successfully to GCS: {gcs_path}")
        except Forbidden as e:
            error_msg = str(e)
            print(f"[ERROR] Permission denied when uploading to GCS: {error_msg}")
            raise Exception(
                f"Google Cloud Storageへのアップロード権限がありません。\n"
                f"サービスアカウント 'cloud-storage@knowledgehub-372e3.iam.gserviceaccount.com' に "
                f"'Storage Object Creator' または 'Storage Admin' ロールを付与してください。\n"
                f"詳細: {error_msg}"
            )
        except Exception as e:
            print(f"[ERROR] Failed to upload file to GCS: {type(e).__name__}: {str(e)}")
            raise Exception(f"Failed to upload file to Google Cloud Storage: {str(e)}")
        
        # Make blob publicly readable (or use signed URLs for private access)
        # For now, we'll make it publicly readable for simplicity
        # In production, you might want to use signed URLs instead
        try:
            blob.make_public()
            print(f"[DEBUG] Blob made public: {gcs_path}")
        except Exception as e:
            print(f"[WARNING] Failed to make blob public (continuing anyway): {str(e)}")
            # 公開に失敗しても続行（signed URLを使用する場合など）
        
        # Generate public URL
        url = blob.public_url
        print(f"[DEBUG] Generated public URL: {url}")
        
        return gcs_path, url

    async def delete_file(self, gcs_path: str):
        """Delete file from Google Cloud Storage"""
        try:
            bucket = self.storage_client.bucket(self.bucket_name)
            blob = bucket.blob(gcs_path)
            if blob.exists():
                blob.delete()
                print(f"Deleted file: {gcs_path}")
            else:
                print(f"File not found: {gcs_path}")
        except Exception as e:
            print(f"Error deleting file from GCS: {e}")

    async def get_file(self, gcs_path: str) -> bytes:
        """Get file content from Google Cloud Storage"""
        try:
            bucket = self.storage_client.bucket(self.bucket_name)
            blob = bucket.blob(gcs_path)
            if blob.exists():
                return blob.download_as_bytes()
            else:
                raise FileNotFoundError(f"File not found: {gcs_path}")
        except Exception as e:
            print(f"Error getting file from GCS: {e}")
            raise

    async def get_signed_url(self, gcs_path: str, expiration_minutes: int = 60) -> str:
        """
        Generate a signed URL for private file access
        
        Args:
            gcs_path: Path to the file in GCS
            expiration_minutes: URL expiration time in minutes
        
        Returns:
            Signed URL string
        """
        try:
            bucket = self.storage_client.bucket(self.bucket_name)
            blob = bucket.blob(gcs_path)
            
            if not blob.exists():
                raise FileNotFoundError(f"File not found: {gcs_path}")
            
            url = blob.generate_signed_url(
                expiration=expiration_minutes * 60,  # Convert to seconds
                method='GET'
            )
            return url
        except Exception as e:
            print(f"Error generating signed URL: {e}")
            raise
