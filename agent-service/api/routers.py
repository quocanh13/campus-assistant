from fastapi import APIRouter
from api.schema import *
from dependency.agent import agent_service, analyzer_service, conversation_service

router = APIRouter()

@router.post("/conversation-title")
def generate_conversation_title(request: ConversationTitleRequest):
    title = conversation_service.generate_title(request.message)
    result = ConversationTitleResponse(title=title)
    response = BaseResponse.success(
        data=result.model_dump()
    )
    return response.model_dump(exclude_none=True)

@router.post("/conversations/{conversation_id}")
def chat(conversation_id: str, request: ChatRequest):
    result = agent_service.chat(
        conversation_id=conversation_id,
        request=request
    )
    response = BaseResponse.success(
        data=result
    )
    return response.model_dump(exclude_none=True)

@router.get("/documents/{document_id}/analyze")
def analyze_document(document_id: str):
    result = analyzer_service.analyze_document(document_id)
    response = BaseResponse.success(
        data=result
    )
    return response.model_dump(exclude_none=True)