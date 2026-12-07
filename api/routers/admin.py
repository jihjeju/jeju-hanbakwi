"""관리자 주소: 사용자 정지·해제, 오름 추가·수정·숨김. ADMIN_EMAILS 에 적힌 사람만. — docs/api.md "관리자 주소"

받아 넘기고 돌려주기만 합니다. 규칙은 services/admin.py, DB 질의는 repo.py 에 있습니다.
지우는 주소는 없습니다(사용자는 정지, 오름은 숨김 — 되돌릴 수 있게).
"""

from fastapi import APIRouter, Depends, HTTPException, Query

from auth import get_admin_user
from repo import get_repo
from schemas import AdminOreum, AdminOreumIn, AdminOreumList, AdminUser, AdminUserList, SuspendIn, User
from services import admin
from services.admin import AdminError
from services.paging import CursorError

# 이 묶음의 모든 주소에 관리자 문지기를 붙입니다(하나라도 빠뜨리지 않게).
router = APIRouter(prefix="/admin", tags=["관리자"], dependencies=[Depends(get_admin_user)])


def _fail(error: ValueError):
    status = error.status if isinstance(error, AdminError) else 422
    raise HTTPException(status_code=status, detail=str(error))


@router.get("/users", response_model=AdminUserList)
def list_users(
    q: str = Query(default="", max_length=50, description="이메일 일부"),
    cursor: str | None = Query(default=None, max_length=20, description="앞 응답의 next_cursor"),
    size: int = Query(default=20, ge=1, le=50),
    repo=Depends(get_repo),
):
    try:
        return admin.list_users(repo, q=q.strip(), cursor=cursor, size=size)
    except CursorError as e:
        _fail(e)


@router.patch("/users/{user_id}", response_model=AdminUser)
def set_suspended(user_id: str, body: SuspendIn, me: User = Depends(get_admin_user), repo=Depends(get_repo)):
    try:
        return admin.set_suspended(repo, me.id, user_id, body.suspended)
    except AdminError as e:
        _fail(e)


@router.get("/oreums", response_model=AdminOreumList)
def list_oreums(
    q: str = Query(default="", max_length=30, description="이름 일부"),
    hidden: bool | None = Query(default=None, description="true 면 숨긴 곳만, false 면 보이는 곳만"),
    cursor: str | None = Query(default=None, max_length=20, description="앞 응답의 next_cursor"),
    size: int = Query(default=20, ge=1, le=50),
    repo=Depends(get_repo),
):
    try:
        return admin.list_oreums(repo, q=q.strip(), hidden=hidden, cursor=cursor, size=size)
    except CursorError as e:
        _fail(e)


@router.post("/oreums", response_model=AdminOreum, status_code=201)
def create_oreum(body: AdminOreumIn, repo=Depends(get_repo)):
    try:
        return admin.create_oreum(repo, body.model_dump(exclude_unset=True))
    except AdminError as e:
        _fail(e)


@router.patch("/oreums/{oreum_id}", response_model=AdminOreum)
def update_oreum(oreum_id: int, body: AdminOreumIn, repo=Depends(get_repo)):
    try:
        return admin.update_oreum(repo, oreum_id, body.model_dump(exclude_unset=True))
    except AdminError as e:
        _fail(e)
