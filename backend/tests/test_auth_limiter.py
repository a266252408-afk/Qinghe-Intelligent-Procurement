"""认证失败限流集成测试"""
import pytest

from app.core.exceptions import InvalidCredentialsError, InvalidInviteCodeError, RateLimitExceededError
from app.core.rate_limit import FailureRateLimiter
from app.core.security import decode_token
from app.schemas.auth import LoginRequest, TeamJoin
from app.services import auth_service
from app.services.auth_service import AuthService

pytestmark = pytest.mark.asyncio


async def test_login_blocks_after_repeated_failures(db, monkeypatch):
    """同一用户名连续失败达到上限后，即使密码正确也暂时拒绝。"""
    limiter = FailureRateLimiter(max_failures=2, window_s=60)
    monkeypatch.setattr(auth_service, "_login_limiter", limiter)

    await AuthService.login_or_register(
        LoginRequest(username="limiter_user", password="secret"), db
    )
    for _ in range(2):
        with pytest.raises(InvalidCredentialsError):
            await AuthService.login(
                LoginRequest(username="limiter_user", password="wrong"), db
            )
    with pytest.raises(RateLimitExceededError):
        await AuthService.login(
            LoginRequest(username="limiter_user", password="secret"), db
        )


async def test_join_team_blocks_after_repeated_invalid_codes(db, monkeypatch):
    """邀请码连续输错达到上限后暂时拒绝继续尝试。"""
    limiter = FailureRateLimiter(max_failures=2, window_s=60)
    monkeypatch.setattr(auth_service, "_join_limiter", limiter)

    token = await AuthService.login_or_register(
        LoginRequest(username="join_limiter_user", password="secret"), db
    )
    user_id = decode_token(token.access_token)["user_id"]
    for _ in range(2):
        with pytest.raises(InvalidInviteCodeError):
            await AuthService.join_team(user_id, TeamJoin(invite_code="BAD000"), db)
    with pytest.raises(RateLimitExceededError):
        await AuthService.join_team(user_id, TeamJoin(invite_code="BAD000"), db)
