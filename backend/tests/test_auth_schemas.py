"""认证 Schema 校验测试"""
import pytest
from pydantic import ValidationError

from app.schemas.auth import LoginRequest, RegisterRequest


def test_register_rejects_short_password():
    """注册密码少于 6 位时拒绝。"""
    with pytest.raises(ValidationError):
        RegisterRequest(username="alice", password="12345")


def test_register_accepts_six_char_password():
    """6 位密码满足最低要求。"""
    req = RegisterRequest(username="alice", password="123456")
    assert req.password == "123456"


def test_login_accepts_legacy_short_password():
    """登录保留历史短密码兼容，不强制 6 位。"""
    req = LoginRequest(username="alice", password="12345")
    assert req.password == "12345"


def test_register_username_length_validated():
    """注册用户名过短时拒绝。"""
    with pytest.raises(ValidationError):
        RegisterRequest(username="a", password="123456")


def test_login_accepts_legacy_short_username():
    """登录保留历史短用户名兼容。"""
    req = LoginRequest(username="a", password="123456")
    assert req.username == "a"


def test_password_over_72_bytes_rejected():
    """bcrypt 上限 72 字节，超长密码应在 Schema 层拒绝。"""
    with pytest.raises(ValidationError):
        LoginRequest(username="alice", password="密" * 25)  # 75 字节


def test_password_at_72_bytes_accepted():
    """恰好 72 字节的密码允许通过。"""
    req = LoginRequest(username="alice", password="a" * 72)
    assert len(req.password) == 72
