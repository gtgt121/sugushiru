from typing import Optional
import PyPDF2
from docx import Document
from openpyxl import load_workbook
from PIL import Image
import io
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.database import AsyncSessionLocal
from app.models import Document as DocumentModel


class DocumentProcessor:
    async def process_document(
        self,
        document_id: str,
        file_content: bytes,
        content_type: str,
    ):
        """Process document and extract text"""
        try:
            text = None

            if content_type == "application/pdf":
                text = self._extract_pdf(file_content)
            elif content_type in [
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                "application/msword",
            ]:
                text = self._extract_docx(file_content)
            elif content_type in [
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                "application/vnd.ms-excel",
            ]:
                text = self._extract_excel(file_content)
            elif content_type.startswith("image/"):
                text = f"[画像ファイル: {content_type}]"
            elif content_type.startswith("text/"):
                text = file_content.decode("utf-8", errors="ignore")

            # Save extracted text
            if text:
                async with AsyncSessionLocal() as db:
                    result = await db.execute(
                        select(DocumentModel).where(DocumentModel.id == document_id)
                    )
                    document = result.scalar_one_or_none()
                    if document:
                        document.extracted_text = text[:50000]  # Limit to 50k chars
                        await db.commit()

        except Exception as e:
            print(f"Error processing document {document_id}: {e}")

    def _extract_pdf(self, content: bytes) -> Optional[str]:
        """Extract text from PDF"""
        try:
            pdf_file = io.BytesIO(content)
            pdf_reader = PyPDF2.PdfReader(pdf_file)
            text = ""
            for page in pdf_reader.pages:
                text += page.extract_text() + "\n"
            return text
        except Exception as e:
            print(f"Error extracting PDF: {e}")
            return None

    def _extract_docx(self, content: bytes) -> Optional[str]:
        """Extract text from DOCX"""
        try:
            doc_file = io.BytesIO(content)
            doc = Document(doc_file)
            text = "\n".join([paragraph.text for paragraph in doc.paragraphs])
            return text
        except Exception as e:
            print(f"Error extracting DOCX: {e}")
            return None

    def _extract_excel(self, content: bytes) -> Optional[str]:
        """Extract text from Excel"""
        try:
            excel_file = io.BytesIO(content)
            workbook = load_workbook(excel_file)
            text = ""
            for sheet in workbook.worksheets:
                text += f"\n[Sheet: {sheet.title}]\n"
                for row in sheet.iter_rows(values_only=True):
                    text += " | ".join([str(cell) if cell else "" for cell in row]) + "\n"
            return text
        except Exception as e:
            print(f"Error extracting Excel: {e}")
            return None

