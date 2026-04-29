"""JWT email/password auth for Nexus Trade."""
from __future__ import annotations

import os
from datetime import datetime, timedelta, timezone
from typing import Optional

import bcrypt
import jwt
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, EmailStr, Field

JWT_ALGORITHM = "HS256"
ACCESS_TTL_MIN = 60 * 24  # 1 day for trading session convenience
REFRESH_TTL_DAYS = 7
LOCKOUT_THRESHOLD = 5
LOCKOUT_MINUTES = 15


def _secret() -> str:
    return os.environ["JWT_SECRET"]


def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "type": "access",
        "exp": datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TTL_MIN),
    }
    return jwt.encode(payload, _secret(), algorithm=JWT_ALGORITHM)


def create_refresh_token(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "type": "refresh",
        "exp": datetime.now(timezone.utc) + timedelta(days=REFRESH_TTL_DAYS),
    }
    return jwt.encode(payload, _secret(), algorithm=JWT_ALGORITHM)


def set_auth_cookies(response: Response, access: str, refresh: str) -> None:
    response.set_cookie(
        "access_token",
        access,
        httponly=True,
        secure=True,
        samesite="none",
        max_age=ACCESS_TTL_MIN * 60,
        path="/",
    )
    response.set_cookie(
        "refresh_token",
        refresh,
        httponly=True,
        secure=True,
        samesite="none",
        max_age=REFRESH_TTL_DAYS * 86400,
        path="/",
    )


def clear_auth_cookies(response: Response) -> None:
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/")


def _serialize_user(u: dict) -> dict:
    return {
        "id": str(u["_id"]),
        "email": u["email"],
        "name": u.get("name", ""),
        "role": u.get("role", "user"),
        "created_at": u.get("created_at"),
    }


# ---------- Pydantic models ----------
class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    name: Optional[str] = ""


class LoginIn(BaseModel):
    email: EmailStr
    password: str


# ---------- Router factory ----------
def build_router(db) -> APIRouter:
    router = APIRouter(prefix="/auth", tags=["auth"])

    async def get_current_user(request: Request) -> dict:
        token = request.cookies.get("access_token")
        if not token:
            auth_h = request.headers.get("Authorization", "")
            if auth_h.startswith("Bearer "):
                token = auth_h[7:]
        if not token:
            raise HTTPException(401, "Not authenticated")
        try:
            payload = jwt.decode(token, _secret(), algorithms=[JWT_ALGORITHM])
            if payload.get("type") != "access":
                raise HTTPException(401, "Invalid token type")
            user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
            if not user:
                raise HTTPException(401, "User not found")
            return user
        except jwt.ExpiredSignatureError:
            raise HTTPException(401, "Token expired")
        except jwt.InvalidTokenError:
            raise HTTPException(401, "Invalid token")

    router.get_current_user = get_current_user  # type: ignore[attr-defined]

    async def _check_lockout(identifier: str) -> None:
        cutoff = datetime.now(timezone.utc) - timedelta(minutes=LOCKOUT_MINUTES)
        attempt = await db.login_attempts.find_one({"identifier": identifier})
        if attempt and attempt.get("count", 0) >= LOCKOUT_THRESHOLD:
            last = attempt.get("last_attempt")
            if isinstance(last, str):
                last = datetime.fromisoformat(last)
            if last and last > cutoff:
                raise HTTPException(429, "Too many failed attempts. Try again later.")

    async def _record_failure(identifier: str) -> None:
        await db.login_attempts.update_one(
            {"identifier": identifier},
            {
                "$inc": {"count": 1},
                "$set": {"last_attempt": datetime.now(timezone.utc).isoformat()},
            },
            upsert=True,
        )

    async def _clear_attempts(identifier: str) -> None:
        await db.login_attempts.delete_one({"identifier": identifier})

    @router.post("/register")
    async def register(payload: RegisterIn, response: Response):
        email = payload.email.lower().strip()
        existing = await db.users.find_one({"email": email})
        if existing:
            raise HTTPException(400, "Email already registered")
        doc = {
            "email": email,
            "password_hash": hash_password(payload.password),
            "name": (payload.name or "").strip() or email.split("@")[0],
            "role": "user",
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        res = await db.users.insert_one(doc)
        uid = str(res.inserted_id)
        access = create_access_token(uid, email)
        refresh = create_refresh_token(uid)
        set_auth_cookies(response, access, refresh)
        doc["_id"] = res.inserted_id
        return _serialize_user(doc)

    @router.post("/login")
    async def login(payload: LoginIn, request: Request, response: Response):
        email = payload.email.lower().strip()
        ip = request.client.host if request.client else "unknown"
        identifier = f"{ip}:{email}"
        await _check_lockout(identifier)
        user = await db.users.find_one({"email": email})
        if not user or not verify_password(payload.password, user["password_hash"]):
            await _record_failure(identifier)
            raise HTTPException(401, "Invalid email or password")
        await _clear_attempts(identifier)
        uid = str(user["_id"])
        access = create_access_token(uid, email)
        refresh = create_refresh_token(uid)
        set_auth_cookies(response, access, refresh)
        return _serialize_user(user)

    @router.post("/logout")
    async def logout(response: Response, _user: dict = Depends(get_current_user)):
        clear_auth_cookies(response)
        return {"ok": True}

    @router.get("/me")
    async def me(user: dict = Depends(get_current_user)):
        return _serialize_user(user)

    @router.post("/refresh")
    async def refresh(request: Request, response: Response):
        token = request.cookies.get("refresh_token")
        if not token:
            raise HTTPException(401, "No refresh token")
        try:
            payload = jwt.decode(token, _secret(), algorithms=[JWT_ALGORITHM])
            if payload.get("type") != "refresh":
                raise HTTPException(401, "Invalid token type")
            uid = payload["sub"]
            user = await db.users.find_one({"_id": ObjectId(uid)})
            if not user:
                raise HTTPException(401, "User not found")
            access = create_access_token(uid, user["email"])
            response.set_cookie(
                "access_token",
                access,
                httponly=True,
                secure=True,
                samesite="none",
                max_age=ACCESS_TTL_MIN * 60,
                path="/",
            )
            return _serialize_user(user)
        except jwt.ExpiredSignatureError:
            raise HTTPException(401, "Refresh expired")
        except jwt.InvalidTokenError:
            raise HTTPException(401, "Invalid refresh")

    return router


async def seed_admin(db) -> None:
    email = os.environ.get("ADMIN_EMAIL", "admin@nexus.trade").lower()
    password = os.environ.get("ADMIN_PASSWORD", "admin123")
    existing = await db.users.find_one({"email": email})
    if existing is None:
        await db.users.insert_one(
            {
                "email": email,
                "password_hash": hash_password(password),
                "name": "Admin",
                "role": "admin",
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
        )
    elif not verify_password(password, existing["password_hash"]):
        await db.users.update_one(
            {"email": email},
            {"$set": {"password_hash": hash_password(password)}},
        )


async def ensure_indexes(db) -> None:
    await db.users.create_index("email", unique=True)
    await db.login_attempts.create_index("identifier")
    await db.signals.create_index([("symbol", 1), ("ts", -1)])
    await db.journal.create_index([("user_id", 1), ("created_at", -1)])
