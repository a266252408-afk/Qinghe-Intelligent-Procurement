"""进程内失败次数限流器：用于登录与邀请码等敏感操作的暴力尝试防护。"""
import asyncio
import time
from collections import defaultdict, deque

from app.core.exceptions import RateLimitExceededError


class FailureRateLimiter:
    """按 key 统计滑动窗口内的失败次数，成功后可清零。

    只统计失败而不是所有请求，避免正常用户频繁登录被误伤。
    状态保存在进程内；多 worker 部署时各进程独立计数（MVP 可接受）。
    """

    def __init__(self, max_failures: int, window_s: float) -> None:
        """初始化限流器

        Args:
            max_failures: 窗口内允许的最大失败次数，<=0 表示关闭限流
            window_s: 统计窗口秒数
        """
        self._max_failures = max_failures
        self._window_s = window_s
        self._failures: dict[str, deque[float]] = defaultdict(deque)
        self._lock = asyncio.Lock()

    async def ensure_allowed(self, key: str) -> None:
        """检查 key 是否已达失败上限；达到时抛 429 异常。"""
        if self._max_failures <= 0:
            return
        async with self._lock:
            self._prune(key)
            if len(self._failures[key]) >= self._max_failures:
                raise RateLimitExceededError()

    async def record_failure(self, key: str) -> None:
        """记录一次失败；限流关闭时不保留状态。"""
        if self._max_failures <= 0:
            return
        async with self._lock:
            self._prune(key)
            self._failures[key].append(time.monotonic())

    async def reset(self, key: str) -> None:
        """清空 key 的失败记录（操作成功后调用）。"""
        async with self._lock:
            self._failures.pop(key, None)

    def _prune(self, key: str) -> None:
        """移除窗口外的历史失败记录。"""
        cutoff = time.monotonic() - self._window_s
        bucket = self._failures[key]
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
