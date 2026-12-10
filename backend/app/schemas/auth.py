"""认证相关 Pydantic Schema"""
from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field, field_validator


class LoginRequest(BaseModel):
    # 登录沿用历史账号，允许较短用户名与密码；注册时再强制最低长度
    username: str = Field(min_length=1, max_length=50)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("password")
    @classmethod
    def _validate_password_bytes(cls, value: str) -> str:
        """bcrypt 只接受不超过 72 字节的密码，超长直接拒绝而不是抛 500。"""
        if len(value.encode("utf-8")) > 72:
            raise ValueError("密码不能超过 72 字节")
        return value


class RegisterRequest(LoginRequest):
    """注册类型：管理员创建团队，采购员等待团队邀请。"""
    account_type: Literal["admin", "purchaser"] = "admin"
    team_name: str | None = Field(default=None, max_length=100)

    @field_validator("username")
    @classmethod
    def _validate_username_length(cls, value: str) -> str:
        """注册用户名至少 2 位。"""
        if len(value) < 2:
            raise ValueError("用户名至少需要 2 位")
        return value

    @field_validator("password")
    @classmethod
    def _validate_password_strength(cls, value: str) -> str:
        """注册密码至少 6 位，避免空口令或极短口令。"""
        if len(value) < 6:
            raise ValueError("密码至少需要 6 位")
        return value


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserInfo(BaseModel):
    user_id: int
    username: str
    display_name: str = ""
    team_id: int | None = None
    team_name: str | None = None
    role: str | None = None        # "owner" / "member" / None


class TeamCreate(BaseModel):
    name: str


class TeamCreateResult(BaseModel):
    team_id: int
    name: str
    invite_code: str               # 6 位大写字母+数字


class TeamCreateToken(BaseModel):
    """创建团队后返回，包含邀请码和含 team_id 的新 Token"""
    team_id: int
    name: str
    invite_code: str
    access_token: str
    token_type: str = "bearer"


class TeamJoin(BaseModel):
    invite_code: str


class TeamMemberOut(BaseModel):
    """团队成员展示信息，供管理员侧栏成员列表使用。"""
    user_id: int
    username: str
    display_name: str = ""
    role: str                 # "owner" / "member"


class TeamInvitationCreate(BaseModel):
    username: str = Field(min_length=2, max_length=50)


class TeamInvitationOut(BaseModel):
    invitation_id: int
    team_id: int
    team_name: str
    inviter_username: str
    invitee_username: str
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}
