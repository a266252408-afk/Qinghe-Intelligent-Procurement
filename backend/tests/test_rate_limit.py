"""失败次数限流器测试"""
import pytest

from app.core.exceptions import RateLimitExceededError
from app.core.rate_limit import FailureRateLimiter

pytestmark = pytest.mark.asyncio


async def test_blocks_after_max_failures():
    """失败达到上限后拒绝继续尝试。"""
    limiter = FailureRateLimiter(max_failures=2, window_s=60)
    await limiter.ensure_allowed("user")
    await limiter.record_failure("user")
    await limiter.record_failure("user")
    with pytest.raises(RateLimitExceededError):
        await limiter.ensure_allowed("user")


async def test_reset_clears_failures():
    """成功操作后清零，不再触发限流。"""
    limiter = FailureRateLimiter(max_failures=1, window_s=60)
    await limiter.record_failure("user")
    await limiter.reset("user")
    await limiter.ensure_allowed("user")


async def test_zero_disables_limiter():
    """配置为 0 时关闭限流。"""
    limiter = FailureRateLimiter(max_failures=0, window_s=60)
    for _ in range(100):
        await limiter.record_failure("user")
    await limiter.ensure_allowed("user")
