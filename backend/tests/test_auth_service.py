"""认证服务测试"""
import pytest

from app.services.auth_service import AuthService
from app.schemas.auth import (
    LoginRequest, TeamCreate, TeamInvitationCreate, TeamJoin,
)
from tests.helpers import create_user
from app.core.exceptions import (
    AlreadyInTeamError,
    CannotLeaveTeamError,
    InvalidCredentialsError,
    InvalidInviteCodeError,
    PermissionDeniedError,
)


pytestmark = pytest.mark.asyncio


async def test_register_creates_user(db):
    """新用户注册后返回 Token"""
    token = await create_user(db, "alice", "secret")
    assert token.access_token


async def test_login_same_user_twice(db):
    """相同用户名第二次登录使用正确密码成功"""
    await create_user(db, "bob", "pass123")
    token = await AuthService.login(LoginRequest(username="bob", password="pass123"), db)
    assert token.access_token


async def test_login_wrong_password_raises(db):
    """密码错误应抛出 InvalidCredentialsError"""
    await create_user(db, "carol", "right123")
    with pytest.raises(InvalidCredentialsError):
        await AuthService.login(LoginRequest(username="carol", password="wrong123"), db)


async def test_create_team_and_get_invite_code(db):
    """创建团队应返回邀请码，长度 6"""
    token = await create_user(db, "owner1")

    from app.core.security import decode_token
    payload = decode_token(token.access_token)
    user_id = payload["user_id"]

    result = await AuthService.create_team(user_id, TeamCreate(name="测试团队"), db)
    assert len(result.invite_code) == 6
    assert result.name == "测试团队"


async def test_join_team_with_valid_invite_code(db):
    """通过有效邀请码加入团队"""
    # 创建 owner
    t1 = await create_user(db, "owner2")
    from app.core.security import decode_token
    owner_id = decode_token(t1.access_token)["user_id"]
    team_result = await AuthService.create_team(owner_id, TeamCreate(name="T2"), db)

    # 新用户加入
    t2 = await create_user(db, "member1")
    member_id = decode_token(t2.access_token)["user_id"]
    token = await AuthService.join_team(member_id, TeamJoin(invite_code=team_result.invite_code), db)
    payload = decode_token(token.access_token)
    assert payload["team_id"] == team_result.team_id
    assert payload["role"] == "member"


async def test_join_team_invalid_code_raises(db):
    """邀请码无效应抛出异常"""
    t = await create_user(db, "nobody")
    from app.core.security import decode_token
    uid = decode_token(t.access_token)["user_id"]
    with pytest.raises(InvalidInviteCodeError):
        await AuthService.join_team(uid, TeamJoin(invite_code="BADCOD"), db)


async def test_already_in_team_raises(db):
    """已在团队中再次创建团队应抛出异常"""
    t = await create_user(db, "dupuser")
    from app.core.security import decode_token
    uid = decode_token(t.access_token)["user_id"]
    await AuthService.create_team(uid, TeamCreate(name="First"), db)
    with pytest.raises(AlreadyInTeamError):
        await AuthService.create_team(uid, TeamCreate(name="Second"), db)


async def test_member_can_leave_and_join_another_team(db):
    """成员退出原团队后才能加入新团队。"""
    from app.core.security import decode_token

    owner_token = await create_user(db, "leave_owner")
    owner_id = decode_token(owner_token.access_token)["user_id"]
    first_team = await AuthService.create_team(owner_id, TeamCreate(name="First"), db)

    member_token = await create_user(db, "leave_member")
    member_id = decode_token(member_token.access_token)["user_id"]
    await AuthService.join_team(member_id, TeamJoin(invite_code=first_team.invite_code), db)

    left_token = await AuthService.leave_team(member_id, db)
    assert decode_token(left_token.access_token)["team_id"] is None

    second_owner = await create_user(db, "second_owner")
    second_owner_id = decode_token(second_owner.access_token)["user_id"]
    second_team = await AuthService.create_team(second_owner_id, TeamCreate(name="Second"), db)
    joined = await AuthService.join_team(member_id, TeamJoin(invite_code=second_team.invite_code), db)
    assert decode_token(joined.access_token)["team_id"] == second_team.team_id


async def test_owner_leaves_and_transfers_role(db):
    """管理员退出时将管理员角色交给团队成员。"""
    from app.core.security import decode_token

    owner_token = await create_user(db, "transfer_owner")
    owner_id = decode_token(owner_token.access_token)["user_id"]
    team = await AuthService.create_team(owner_id, TeamCreate(name="Transfer"), db)
    member_token = await create_user(db, "transfer_member")
    member_id = decode_token(member_token.access_token)["user_id"]
    await AuthService.join_team(member_id, TeamJoin(invite_code=team.invite_code), db)

    left = await AuthService.leave_team(owner_id, db)
    assert decode_token(left.access_token)["team_id"] is None
    current_member = await AuthService.get_current_user(member_id, db)
    assert current_member.role == "owner"


async def test_owner_without_replacement_cannot_leave(db):
    """没有接管成员时管理员不能退出，避免团队失去管理员。"""
    from app.core.security import decode_token

    token = await create_user(db, "sole_owner")
    owner_id = decode_token(token.access_token)["user_id"]
    await AuthService.create_team(owner_id, TeamCreate(name="Sole"), db)
    with pytest.raises(CannotLeaveTeamError):
        await AuthService.leave_team(owner_id, db)


async def test_owner_lists_team_members(db):
    """管理员能看到本团队全体成员，且管理员排在最前。"""
    from app.core.security import decode_token

    owner_token = await create_user(db, "list_owner")
    owner_id = decode_token(owner_token.access_token)["user_id"]
    team = await AuthService.create_team(owner_id, TeamCreate(name="ListTeam"), db)
    member_token = await create_user(db, "list_member")
    member_id = decode_token(member_token.access_token)["user_id"]
    await AuthService.join_team(member_id, TeamJoin(invite_code=team.invite_code), db)

    members = await AuthService.list_team_members(owner_id, db)
    assert [item.username for item in members] == ["list_owner", "list_member"]
    assert [item.role for item in members] == ["owner", "member"]
    assert members[0].user_id == owner_id


async def test_member_cannot_list_team_members(db):
    """普通成员无权查看团队成员名单。"""
    from app.core.security import decode_token

    owner_token = await create_user(db, "deny_owner")
    owner_id = decode_token(owner_token.access_token)["user_id"]
    team = await AuthService.create_team(owner_id, TeamCreate(name="DenyTeam"), db)
    member_token = await create_user(db, "deny_member")
    member_id = decode_token(member_token.access_token)["user_id"]
    await AuthService.join_team(member_id, TeamJoin(invite_code=team.invite_code), db)

    with pytest.raises(PermissionDeniedError):
        await AuthService.list_team_members(member_id, db)


async def test_list_team_members_without_team_raises(db):
    """未加入团队的账号不能查看成员名单。"""
    from app.core.security import decode_token

    token = await create_user(db, "no_team_user")
    user_id = decode_token(token.access_token)["user_id"]
    with pytest.raises(PermissionDeniedError):
        await AuthService.list_team_members(user_id, db)


async def test_member_can_accept_invitation_again_after_leaving(db):
    """退出团队后再次被邀请，接受时不应被历史已接受记录阻塞。"""
    from app.core.security import decode_token

    owner_token = await create_user(db, "rejoin_owner")
    owner_id = decode_token(owner_token.access_token)["user_id"]
    team = await AuthService.create_team(owner_id, TeamCreate(name="Rejoin"), db)
    member_token = await create_user(db, "rejoin_member")
    member_id = decode_token(member_token.access_token)["user_id"]

    first = await AuthService.send_invitation(
        owner_id, TeamInvitationCreate(username="rejoin_member"), db
    )
    await AuthService.respond_invitation(member_id, first.invitation_id, True, db)
    await AuthService.leave_team(member_id, db)

    second = await AuthService.send_invitation(
        owner_id, TeamInvitationCreate(username="rejoin_member"), db
    )
    token = await AuthService.respond_invitation(member_id, second.invitation_id, True, db)
    assert decode_token(token.access_token)["team_id"] == team.team_id


async def test_member_can_reject_invitation_twice(db):
    """同一成员多次拒绝邀请时应能正常处理，不触发唯一约束冲突。"""
    from app.core.security import decode_token

    owner_token = await create_user(db, "reject_owner")
    owner_id = decode_token(owner_token.access_token)["user_id"]
    await AuthService.create_team(owner_id, TeamCreate(name="Reject"), db)
    member_token = await create_user(db, "reject_member")
    member_id = decode_token(member_token.access_token)["user_id"]

    first = await AuthService.send_invitation(
        owner_id, TeamInvitationCreate(username="reject_member"), db
    )
    await AuthService.respond_invitation(member_id, first.invitation_id, False, db)

    second = await AuthService.send_invitation(
        owner_id, TeamInvitationCreate(username="reject_member"), db
    )
    assert await AuthService.respond_invitation(
        member_id, second.invitation_id, False, db
    ) is None
