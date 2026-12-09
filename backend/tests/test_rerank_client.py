"""Rerank 客户端测试：成功排序、非法下标过滤、429 重试与失败降级。"""
import httpx
import pytest
from sqlalchemy import select

from app.models.llm_log import LLMCallLog
from app.services.rerank_client import RerankClient

pytestmark = pytest.mark.asyncio


def _client() -> RerankClient:
    return RerankClient(model="m", base_url="http://rerank.test", api_key="k", timeout_s=1)


async def test_rerank_success_sorts_and_writes_log(db, monkeypatch):
    """正常响应按下标返回分数并写入调用日志。"""
    async def fake_post(self, payload):
        return {
            "results": [
                {"index": 1, "relevance_score": 0.9},
                {"index": 0, "relevance_score": 0.1},
            ],
            "usage": {"input_tokens": 7},
        }

    monkeypatch.setattr(RerankClient, "_post_with_retry", fake_post)
    results = await _client().rerank("q", ["a", "b"], session=db)
    assert results == [(1, 0.9), (0, 0.1)]

    logs = (await db.execute(select(LLMCallLog))).scalars().all()
    assert logs and logs[0].input_tokens == 7


async def test_rerank_filters_out_of_range_indices(db, monkeypatch):
    """服务端返回越界下标时过滤，不抛 IndexError。"""
    async def fake_post(self, payload):
        return {
            "results": [
                {"index": -1, "relevance_score": 1.0},
                {"index": 99, "relevance_score": 0.8},
            ]
        }

    monkeypatch.setattr(RerankClient, "_post_with_retry", fake_post)
    assert await _client().rerank("q", ["a"], session=db) == []


async def test_post_with_retry_handles_429(monkeypatch):
    """429 按 Retry-After 等待后重试，第二次成功返回。"""
    state = {"calls": 0}

    class FakeAsyncClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def post(self, url, headers=None, json=None):
            state["calls"] += 1
            request = httpx.Request("POST", url)
            if state["calls"] == 1:
                return httpx.Response(
                    429, headers={"Retry-After": "0"}, json={}, request=request
                )
            return httpx.Response(200, json={"results": []}, request=request)

    monkeypatch.setattr(httpx, "AsyncClient", FakeAsyncClient)
    body = await _client()._post_with_retry({"query": "q"})
    assert body == {"results": []}
    assert state["calls"] == 2


async def test_rerank_http_failure_returns_empty(monkeypatch):
    """非 429 的 HTTP 错误被吞掉，返回空列表供调用方保持原序。"""
    class FakeAsyncClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def post(self, url, headers=None, json=None):
            request = httpx.Request("POST", url)
            return httpx.Response(500, json={}, request=request)

    monkeypatch.setattr(httpx, "AsyncClient", FakeAsyncClient)
    assert await _client().rerank("q", ["a"]) == []


async def test_log_usage_failure_does_not_break_rerank(db, monkeypatch):
    """日志写入异常不影响 rerank 结果。"""
    async def fake_post(self, payload):
        return {"results": [{"index": 0, "relevance_score": 1.0}]}

    async def broken_log(**kwargs):
        raise RuntimeError("log down")

    monkeypatch.setattr(RerankClient, "_post_with_retry", fake_post)
    monkeypatch.setattr("app.services.llm_logger.LLMCallLogger.log", broken_log)
    assert await _client().rerank("q", ["a"], session=db) == [(0, 1.0)]
