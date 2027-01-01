from app.config import app_config
from typing import TypedDict
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.prompts import ChatPromptTemplate
from langgraph.graph import StateGraph, START, END

llm = ChatGoogleGenerativeAI(model="gemini-3.5-flash-lite")

class State(TypedDict):
    question: str
    answer: str

def llm_node(state: State) -> State:
    result = llm.invoke(state["question"])
    return {"answer" : result.content[0]["text"]}

builder = StateGraph(State)

builder.add_node("llm", llm_node)

builder.add_edge(START, "llm")
builder.add_edge("llm", END)

graph = builder.compile()
input: State = {
    "question" : "What is linked lists?"
}
result = graph.stream(input=input, stream_mode="messages")
for content, metadata in result:
    print(content, end="\n\n", flush=True)
    print(metadata, end="\n\n", flush=True)