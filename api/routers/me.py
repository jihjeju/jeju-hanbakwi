"""로그인한 사람 자신: GET /me. 화면은 is_admin 으로 관리자 메뉴를 보일지 정합니다. — docs/api.md "GET /me" """

from fastapi import APIRouter, Depends

from auth import get_current_user, is_admin
from repo import get_repo
from schemas import Me, User
from services.admin import is_suspended

router = APIRouter(tags=["로그인"])


@router.get("/me", response_model=Me)
def me(user: User = Depends(get_current_user), repo=Depends(get_repo)):
    return {"id": user.id, "email": user.email, "is_admin": is_admin(user), "suspended": is_suspended(repo, user.id)}
