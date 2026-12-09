"""应用配置测试：生产环境安全校验与 CORS 解析"""
import pytest
from pydantic import ValidationError

from app.core.config import Settings


def test_production_rejects_weak_jwt_secret():
    """生产环境不能使用示例或过短的 JWT 密钥。"""
    with pytest.raises(ValidationError):
        Settings(APP_ENV="production", JWT_SECRET="change-me-in-production")


def test_production_accepts_strong_jwt_secret():
    """生产环境允许 32 位以上的随机密钥。"""
    cfg = Settings(APP_ENV="production", JWT_SECRET="a" * 32, CORS_ORIGINS="")
    assert cfg.JWT_SECRET == "a" * 32
    assert cfg.cors_origins == []


def test_development_allows_all_cors_origins():
    """开发环境未配置来源时放开全部来源。"""
    cfg = Settings(APP_ENV="development", JWT_SECRET="dev")
    assert cfg.cors_origins == ["*"]


def test_cors_origins_parsed_from_comma_list():
    """CORS_ORIGINS 按逗号拆分并去除空白。"""
    cfg = Settings(
        APP_ENV="production",
        JWT_SECRET="a" * 32,
        CORS_ORIGINS="https://a.example.com, https://b.example.com",
    )
    assert cfg.cors_origins == ["https://a.example.com", "https://b.example.com"]
