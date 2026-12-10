# SDD — 认证权限服务（auth_service）

> **依据**：system-design.md §2.2.10，tech-stack.md §8，PRD §3.2，PRD §FR-10
> **代码位置**：`backend/app/services/auth_service.py`

---

## 1. 功能描述

实现明确的登录/注册逻辑：登录只校验已有账号；注册按账号类型区分管理员和采购员。管理员注册时创建团队，采购员注册后保持无团队状态，等待管理员邀请并明确同意。
生成 / 校验 JWT Token（载荷含 `user_id / team_id / role / exp`）。
支持团队创建（创建者即主管 owner）、管理员按用户名邀请采购员、采购员接受/拒绝邀请；保留邀请码加入接口用于兼容旧客户端。
支持成员退出团队；管理员退出时必须有成员接管权限。
支持团队管理员查看本团队已加入的成员名单（侧栏可折叠面板使用）。
支持成员退出团队后再次被邀请并接受；再次接受/拒绝时会把同状态历史记录标记为
`revoked`，避免 `(team_id, invitee_id, status)` 唯一约束冲突。
密码使用 bcrypt 哈希存储，不存明文；注册密码至少 6 位，登录保留历史短密码兼容。
登录密码与邀请码连续失败会按滑动窗口限流（默认 10 次 / 300 秒，可通过
`AUTH_MAX_FAILURES`、`AUTH_FAILURE_WINDOW_S` 调整，0 表示关闭），超限返回 429。

---

## 2. 接口签名

```python
from app.schemas.auth import (
    LoginRequest, RegisterRequest, Token, UserInfo,
    TeamCreate, TeamCreateResult, TeamJoin
)

class AuthService:

    @staticmethod
    async def login(
        data: LoginRequest,       # 包含 username / password
        db: AsyncSession,         # 数据库会话
    ) -> Token:
        """校验已有账号密码并返回 Token；失败次数过多返回 429。"""

    @staticmethod
    async def register(
        data: RegisterRequest,    # 包含 username / password / account_type / team_name
        db: AsyncSession,
    ) -> Token | TeamCreateToken:
        """创建新账号；管理员可按需创建团队并返回邀请码。"""

    @staticmethod
    async def create_team(
        creator_id: int,          # 创建者用户 ID
        data: TeamCreate,         # 包含 name
        db: AsyncSession,
    ) -> TeamCreateResult:
        """创建团队，创建者自动成为 owner；生成并返回邀请码。"""

    @staticmethod
    async def join_team(
        user_id: int,             # 加入者用户 ID
        data: TeamJoin,           # 包含 invite_code
        db: AsyncSession,
    ) -> Token:
        """校验邀请码，将用户加入团队（角色 member）；返回新 Token。"""

    @staticmethod
    async def get_current_user(
        user_id: int,             # 从 JWT 解析出的用户 ID
        db: AsyncSession,
    ) -> UserInfo:
        """查询当前用户信息（含 team_id / role）。"""

    @staticmethod
    async def list_team_members(
        user_id: int,             # 当前用户 ID（仅团队管理员可调用）
        db: AsyncSession,
    ) -> list[TeamMemberOut]:
        """管理员查看本团队已加入成员；管理员排在最前，其余按入队顺序。"""
```

### Pydantic 模型（`backend/app/schemas/auth.py`）

```python
class LoginRequest(BaseModel):
    username: str    # 用户名，1-50 个字符（登录兼容历史短用户名）
    password: str    # 明文密码（传输层走 HTTPS），登录兼容历史短密码，最多 72 字节

class RegisterRequest(LoginRequest):
    account_type: str = "admin"      # admin / purchaser；旧客户端未传时兼容管理员流程
    team_name: str | None = None      # 管理员注册时创建的团队名称
    # username 额外校验：至少 2 位；password 额外校验：至少 6 位

class Token(BaseModel):
    access_token: str   # JWT 字符串
    token_type: str = "bearer"

class UserInfo(BaseModel):
    user_id: int
    username: str
    display_name: str
    team_id: int | None    # 未加入团队时为 None
    team_name: str | None  # 当前团队名称
    role: str | None       # "owner" / "member" / None

class TeamCreate(BaseModel):
    name: str              # 团队名称

class TeamCreateResult(BaseModel):
    team_id: int
    name: str
    invite_code: str       # 6 位随机字母数字邀请码

class TeamJoin(BaseModel):
    invite_code: str       # 邀请码

class TeamInvitationCreate(BaseModel):
    username: str           # 已注册采购员用户名

class TeamMemberOut(BaseModel):
    user_id: int
    username: str
    display_name: str
    role: str               # owner / member

class TeamInvitationOut(BaseModel):
    invitation_id: int
    team_id: int
    team_name: str
    inviter_username: str
    invitee_username: str
    status: str              # pending / accepted / rejected / revoked
```

---

## 3. 外部依赖

| 依赖 | 用途 |
|:---- |:---- |
| `python-jose[cryptography]` | JWT 生成与校验 |
| `bcrypt` | 密码哈希与校验 |
| `app.core.config.settings` | `JWT_SECRET / JWT_ALGORITHM / JWT_EXPIRE_MINUTES` |
| `app.models.user.User` | ORM：用户表 |
| `app.models.team.Team` | ORM：团队表 |
| `app.models.team_member.TeamMember` | ORM：团队成员关联表 |
| `app.core.exceptions` | 抛出业务异常 |

---

## 4. 异常处理

| 异常类 | 触发条件 | HTTP 状态码 |
|:------- |:-------- |:----------- |
| `InvalidCredentialsError` | 密码不匹配 | 401 |
| `RateLimitExceededError` | 登录或邀请码失败次数超过窗口上限 | 429 |
| `TokenExpiredError` | JWT exp 已过期 | 401 |
| `InvalidTokenError` | JWT 签名无效或格式错误 | 401 |
| `InvalidInviteCodeError` | 邀请码不存在或已失效 | 400 |
| `AlreadyInTeamError` | 用户已属于某个团队（MVP 一对一限制） | 409 |
| `TeamNameRequiredError` | 显式管理员注册未填写团队名称 | 422 |
| `UserNotFoundError` | 管理员邀请的用户名不存在 | 404 |
| `InvitationAlreadyExistsError` | 已存在待处理邀请 | 409 |
| `InvitationNotFoundError` | 邀请不存在或已处理 | 404 |
| `CannotLeaveTeamError` | 管理员退出时没有可接管成员 | 409 |
| `PermissionDeniedError` | 非团队管理员查看成员名单，或账号尚未加入团队 | 403 |

MVP 约束：一个用户只能属于一个团队；退出当前团队后才允许加入其他团队。
