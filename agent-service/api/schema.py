from uuid import UUID
from pydantic import BaseModel, Field, field_validator
from typing import Any
from datetime import datetime

class ChatRequest(BaseModel):
    message: str
    student_code: int
    
class ChatResponse(BaseModel):
    answer: str
    rag_data: list[dict]

class ConversationTitleRequest(BaseModel):
    message: str = Field(min_length=1)

    @field_validator("message")
    @classmethod
    def message_must_not_be_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("message must not be blank")
        return value

class ConversationTitleResponse(BaseModel):
    title: str

class BaseResponse(BaseModel):
    code: str
    message: str | None
    detail: list[dict] | None = None
    data: Any = None
    
    @staticmethod
    def error(
        code: str,
        message: str,
        detail: list[dict] | None = None
    ) -> "BaseResponse":
        return BaseResponse(
            code=code,
            message=message,
            detail=detail
        )
    
    @staticmethod
    def success(
        message: str | None = None,
        data: Any = None
    ) -> "BaseResponse":
        return BaseResponse(
            code="SUCCESS", 
            message=message, 
            data=data
        )