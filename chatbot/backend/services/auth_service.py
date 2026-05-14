"""
Auth service — dùng CHUNG schema với admin dashboard (Node.js):
  collection: user
  fields: email, password (bcrypt), role, status, profile.full_name, created_at
  JWT payload: {id: ObjectId, role}
"""
import bcrypt
import jwt
import os
import re
import logging
from datetime import datetime, timedelta
from bson import ObjectId
from bson.errors import InvalidId
from database.mongo_client import get_db

logger = logging.getLogger(__name__)

# JWT_SECRET PHẢI KHỚP với admin .env
JWT_SECRET = os.environ.get("JWT_SECRET", "your_super_secret_jwt_key_change_in_production")
JWT_ALG = "HS256"
JWT_EXPIRE_DAYS = 7

# Bcrypt rounds — admin dùng 12 (mặc định), giữ 12 để hash tương thích
BCRYPT_ROUNDS = int(os.environ.get("BCRYPT_ROUNDS", "12"))

# Fallback in-memory khi không có MongoDB (dev only)
_memory_users = {}  # key = email


# ---------- helpers ----------
def _hash_password(password: str) -> str:
    return bcrypt.hashpw(
        password.encode("utf-8"), bcrypt.gensalt(rounds=BCRYPT_ROUNDS)
    ).decode("utf-8")


def _check_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


_EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


def _validate_email(email: str):
    if not email or not _EMAIL_RE.match(email):
        return False, "Email không hợp lệ"
    if len(email) > 100:
        return False, "Email quá dài"
    return True, ""


def _validate_password(password: str):
    # Admin yêu cầu min 8 — đồng bộ
    if not password or len(password) < 8:
        return False, "Mật khẩu phải từ 8 ký tự trở lên"
    if len(password) > 100:
        return False, "Mật khẩu quá dài"
    return True, ""


def _public_user(user: dict) -> dict:
    """User dạng public (không password)."""
    if not user:
        return None
    uid = user.get("_id") or user.get("id")
    if isinstance(uid, ObjectId):
        uid = str(uid)
    profile = user.get("profile") or {}
    return {
        "id": uid,
        "email": user.get("email"),
        "role": user.get("role", "user"),
        "status": user.get("status", "active"),
        "display_name": profile.get("full_name") or (user.get("email", "").split("@")[0]),
        "profile": profile,
    }


# ---------- core ----------
def register_user(email: str, password: str, full_name: str = ""):
    email = (email or "").strip().lower()
    full_name = (full_name or "").strip()

    ok, err = _validate_email(email)
    if not ok:
        return {"success": False, "error": err}
    ok, err = _validate_password(password)
    if not ok:
        return {"success": False, "error": err}

    db = get_db()
    user_doc = {
        "email": email,
        "password": _hash_password(password),
        "profile": {"full_name": full_name or email.split("@")[0], "avatar": "", "phone": ""},
        "role": "user",  # mặc định role user, admin được tạo qua seed
        "status": "active",
        "wishlist": [],
        "created_at": datetime.utcnow(),
    }

    if db is not None:
        try:
            if db.user.find_one({"email": email}):
                return {"success": False, "error": "Email đã được sử dụng"}
            result = db.user.insert_one(user_doc)
            user_doc["_id"] = result.inserted_id
        except Exception as e:
            logger.error(f"Register DB error: {e}")
            return {"success": False, "error": "Lỗi máy chủ, vui lòng thử lại"}
    else:
        if email in _memory_users:
            return {"success": False, "error": "Email đã được sử dụng"}
        # Fake ObjectId cho memory
        user_doc["_id"] = ObjectId()
        _memory_users[email] = user_doc

    return {
        "success": True,
        "token": generate_token(user_doc),
        "user": _public_user(user_doc),
    }


def login_user(email: str, password: str):
    email = (email or "").strip().lower()
    if not email or not password:
        return {"success": False, "error": "Vui lòng nhập email và mật khẩu"}

    user = _find_user_by_email(email)
    if not user:
        return {"success": False, "error": "Email hoặc mật khẩu không đúng"}

    if user.get("status") == "banned":
        return {"success": False, "error": "Tài khoản đã bị khoá"}

    if not _check_password(password, user.get("password", "")):
        return {"success": False, "error": "Email hoặc mật khẩu không đúng"}

    return {
        "success": True,
        "token": generate_token(user),
        "user": _public_user(user),
    }


def _find_user_by_email(email: str):
    db = get_db()
    if db is not None:
        try:
            return db.user.find_one({"email": email})
        except Exception as e:
            logger.error(f"Find user by email error: {e}")
    return _memory_users.get(email)


def find_user_by_id(user_id):
    db = get_db()
    if db is not None:
        try:
            if isinstance(user_id, str):
                user_id = ObjectId(user_id)
            return db.user.find_one({"_id": user_id})
        except (InvalidId, Exception) as e:
            logger.error(f"Find user by id error: {e}")
            return None
    # memory fallback
    for u in _memory_users.values():
        if str(u.get("_id")) == str(user_id):
            return u
    return None


# ---------- JWT ----------
def generate_token(user: dict) -> str:
    """JWT payload TƯƠNG THÍCH với admin: {id, role, exp}"""
    user_id = user.get("_id") or user.get("id")
    payload = {
        "id": str(user_id),
        "role": user.get("role", "user"),
        "exp": datetime.utcnow() + timedelta(days=JWT_EXPIRE_DAYS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)


def verify_token(token: str):
    if not token:
        return None
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
    except jwt.ExpiredSignatureError:
        return None
    except jwt.InvalidTokenError:
        return None


def get_user_from_request(request):
    """Lấy user public dict từ header Authorization. Trả None nếu lỗi."""
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        return None
    payload = verify_token(auth[7:].strip())
    if not payload:
        return None
    user = find_user_by_id(payload.get("id"))
    if not user:
        return None
    if user.get("status") == "banned":
        return None
    return _public_user(user)
