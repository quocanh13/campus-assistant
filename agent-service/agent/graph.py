from typing import TypedDict
from .state import State
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.prompts import ChatPromptTemplate
from langgraph.graph import StateGraph, START, END
from .nodes.generate_answer import generate_answer
from .nodes.validate_question import is_valid_question, handle_invalid_question
from dataclasses import dataclass, field

@dataclass
class AgentContext:
    conversation_id: str
    student_code: int
    related_document: list[str] = field(default_factory=list)

def build_agent():
    builder = StateGraph(State, context_schema=AgentContext)
    builder.add_node("handle_invalid_question", handle_invalid_question)
    builder.add_node("generate_answer", generate_answer)
    
    builder.add_conditional_edges(
        START,
        is_valid_question,
        {
            True: "generate_answer",
            False: "handle_invalid_question"
        }
    )
    builder.add_edge("generate_answer", END)
    builder.add_edge("handle_invalid_question", END)
    
    return builder.compile()


