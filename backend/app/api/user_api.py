import json

from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.services.rag_query import query_rag, stream_rag


class AskRequest(BaseModel):
    question: str = Field(..., min_length=1)


class AskResponse(BaseModel):
    answer: str
    sources: list[str | None]


class UserApi:
    def __init__(self):
        self.app = FastAPI(title="PDF Chatbot API")
        self.add_routes()

    def get_app(self):
        return self.app

    def get_root(self):
        return {"status": "ok"}

    def ask_question(self, request: AskRequest):
        question = request.question.strip()
        if not question:
            raise HTTPException(status_code=400, detail="Question cannot be empty.")

        return query_rag(question)

    def stream_question(self, request: AskRequest):
        question = request.question.strip()
        if not question:
            raise HTTPException(status_code=400, detail="Question cannot be empty.")

        return StreamingResponse(
            self.stream_answer_events(question),
            media_type="text/event-stream",
        )

    def stream_answer_events(self, question: str):
        for message in stream_rag(question):
            event = message["event"]
            data = json.dumps(message["data"])
            yield f"event: {event}\ndata: {data}\n\n"

    def add_routes(self):
        self.app.get("/")(self.get_root)
        self.app.post("/ask", response_model=AskResponse)(self.ask_question)
        self.app.post("/ask/stream")(self.stream_question)
