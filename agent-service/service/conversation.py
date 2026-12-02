import logging
import re

from google import genai
from google.genai import types

_logger = logging.getLogger(__name__)

MAX_TITLE_LENGTH = 80

_GENERATE_TITLE_SYSTEM_INSTRUCTION = """
Bạn là trợ lý đặt tiêu đề cho các cuộc trò chuyện hỏi đáp của sinh viên.

Dựa trên tin nhắn đầu tiên của sinh viên, hãy tạo một tiêu đề ngắn gọn, rõ nghĩa bằng tiếng Việt.

Yêu cầu:
- Tối đa 80 ký tự, nên khoảng 5 đến 10 từ.
- Không dùng Markdown, không đặt trong dấu ngoặc kép.
- Không thêm lời chào, lời giải thích, nhãn "Tiêu đề:" hay ký tự thừa.
- Giữ nguyên tên riêng, mã môn học, thuật ngữ chuyên ngành và từ viết tắt cần thiết.
- Chỉ trả về duy nhất nội dung tiêu đề.
"""


class ConversationService:
    def __init__(self, api_key: str, model: str):
        self.model = model
        self._client = genai.Client(api_key=api_key)

    def generate_title(self, message: str) -> str:
        message = (message or "").strip()
        if not message:
            return ""

        response = self._client.models.generate_content(
            model=self.model,
            config=types.GenerateContentConfig(
                system_instruction=_GENERATE_TITLE_SYSTEM_INSTRUCTION,
                temperature=0.3,
            ),
            contents=[message],
        )

        title = self._sanitize(response.text)
        if not title:
            title = self._fallback(message)
        return title

    @staticmethod
    def _sanitize(text: str | None) -> str:
        if not text:
            return ""

        title = text.strip().splitlines()[0].strip()
        title = title.strip("\"'`“”‘’ ")
        title = re.sub(r"^[#*_]+\s*|\s*[*_#]+$", "", title)
        title = re.sub(r"^(tiêu đề|title)\s*[:\-–—]*\s*", "", title, flags=re.IGNORECASE)
        title = re.sub(r"^[\-–—•]+\s*", "", title)
        title = re.sub(r"\s+", " ", title).strip()
        title = title.strip("\"'`“”‘’ ")

        if len(title) > MAX_TITLE_LENGTH:
            title = title[:MAX_TITLE_LENGTH].rstrip()
        return title

    @staticmethod
    def _fallback(message: str) -> str:
        title = re.sub(r"\s+", " ", message).strip()
        return title[:MAX_TITLE_LENGTH].rstrip()
