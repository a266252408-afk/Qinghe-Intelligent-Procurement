"""知识库 Agent Pydantic Schema"""
from pydantic import BaseModel
from app.schemas.knowledge import SearchResult


class KnowledgeQueryInput(BaseModel):
    question: str
    session_id: str = ""


class KnowledgeQueryResult(BaseModel):
    answer: str
    sources: list[str] = []
    results: list[SearchResult] = []
    trend_chart_option: dict | None = None
