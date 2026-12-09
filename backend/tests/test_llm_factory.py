"""LLMFactory 测试：实例缓存与缺失配置报错。"""
import pytest

from app.core.config import settings
from app.core.exceptions import ConfigError
from app.services.llm_factory import LLMFactory


def _configure(monkeypatch) -> None:
    """给各档位填入可构造实例的最小配置。"""
    values = {
        "LLM_LIGHT_MODEL": "light-model",
        "LLM_LIGHT_BASE_URL": "https://light.test/v1",
        "LLM_LIGHT_API_KEY": "light-key",
        "LLM_MEDIUM_MODEL": "medium-model",
        "LLM_MEDIUM_BASE_URL": "https://medium.test/v1",
        "LLM_MEDIUM_API_KEY": "medium-key",
        "LLM_HEAVY_MODEL": "heavy-model",
        "LLM_HEAVY_BASE_URL": "https://heavy.test/v1",
        "LLM_HEAVY_API_KEY": "heavy-key",
        "EMBEDDING_MODEL": "embedding-model",
        "EMBEDDING_BASE_URL": "https://embedding.test/v1",
        "EMBEDDING_API_KEY": "embedding-key",
        "RERANK_MODEL": "rerank-model",
        "RERANK_BASE_URL": "https://rerank.test/v1",
        "RERANK_API_KEY": "rerank-key",
        "JEV_API_KEY": "jev-key",
        "JEV_ENDPOINT": "https://jev.test/v1",
        "JEV_MODEL": "jev-model",
    }
    for name, value in values.items():
        monkeypatch.setattr(settings, name, value)
    LLMFactory.reset()


@pytest.fixture(autouse=True)
def _reset_factory():
    LLMFactory.reset()
    yield
    LLMFactory.reset()


def test_factory_caches_instances(monkeypatch):
    """同一档位重复获取返回同一实例。"""
    _configure(monkeypatch)
    assert LLMFactory.get_light() is LLMFactory.get_light()
    assert LLMFactory.get_medium() is LLMFactory.get_medium()
    assert LLMFactory.get_heavy() is LLMFactory.get_heavy()
    assert LLMFactory.get_embedding() is LLMFactory.get_embedding()
    assert LLMFactory.get_rerank_client() is LLMFactory.get_rerank_client()
    assert LLMFactory.get_jev() is LLMFactory.get_jev()


@pytest.mark.parametrize(
    ("getter_name", "config_name"),
    [
        ("get_light", "LLM_LIGHT_API_KEY"),
        ("get_medium", "LLM_MEDIUM_API_KEY"),
        ("get_heavy", "LLM_HEAVY_API_KEY"),
        ("get_embedding", "EMBEDDING_API_KEY"),
        ("get_jev", "JEV_API_KEY"),
    ],
)
def test_missing_config_raises_config_error(monkeypatch, getter_name, config_name):
    """必填配置为空时抛出 ConfigError，而不是构造出无效客户端。"""
    _configure(monkeypatch)
    monkeypatch.setattr(settings, config_name, "")
    if config_name == "JEV_API_KEY":
        monkeypatch.setattr(settings, "MAKERS_MODELS_KEY", "")
    with pytest.raises(ConfigError):
        getattr(LLMFactory, getter_name)()
