"""测试辅助函数。"""
from sqlalchemy.ext.asyncio import AsyncSession

from app.schemas.auth import RegisterRequest, Token
from app.services.auth_service import AuthService


async def create_user(
    db: AsyncSession,
    username: str,
    password: str = "pass123",
) -> Token:
    """注册一个无团队用户并返回 Token，供测试快速构造当前用户。"""
    return await AuthService.register(
        RegisterRequest(username=username, password=password), db
    )
