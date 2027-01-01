from api.schema import *
from agent.config import get_chat_config
from agent.context import AgentContext
from langgraph.graph.state import CompiledStateGraph

class AgentService:
    def __init__(self, agent: CompiledStateGraph):
        self.agent = agent
    
    def chat(
        self, 
        conversation_id: str,
        request: ChatRequest
    ) -> dict:
        chat_config = get_chat_config(conversation_id=conversation_id)
        context = AgentContext(
            conversation_id=conversation_id,
            student_code=request.student_code,
        )
        result = self.agent.invoke(
            {
                "question" : request.message
            },
            config=chat_config,
            context=context,
        )


        data = {
            "answer" : result["answer"],
            "related_document" : context.related_document,
            "tool_data" : result["tool_data"]
        }
          
        return data
    

        