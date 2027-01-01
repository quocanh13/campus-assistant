import os
from typing import Literal
from model import Qwen
from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI(
    title="Qwen",
    description="Fast API server for Qwen model",
    version="0.0.0"
)

class Content(BaseModel):
    role: Literal["system", "user", "assistant"]
    content: str

class Message(BaseModel):
    messages: list[Content] 

qwen = Qwen(os.getenv("MODEL_NAME"))

@app.post("/messages")
def send_message(message: Message):
    response = qwen.infer(message.messages)
    return response
    
