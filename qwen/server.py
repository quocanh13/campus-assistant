import os
from model import Qwen
from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI(
    title="Qwen",
    description="Fast API server for Qwen model",
    version="0.0.0"
)

class Message(BaseModel):
    content: list

qwen = Qwen(os.getenv("MODEL_NAME"))

@app.pose("/messages")
def send_message(message: Message):
    pass
