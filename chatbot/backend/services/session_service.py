"""
Session service — dùng CHUNG schema:
  collection: conversations
  fields: user_id (ObjectId), session_id, title, messages, last_active, created_at
"""
from datetime import datetime
from bson import ObjectId
from database.mongo_client import get_db
import logging

logger = logging.getLogger(__name__)

_memory_sessions = {}
_memory_logs = []


def _to_object_id(uid):
    """Chấp nhận str hoặc ObjectId, trả về ObjectId hoặc None."""
    if uid is None:
        return None
    if isinstance(uid, ObjectId):
        return uid
    try:
        return ObjectId(str(uid))
    except Exception:
        return None


def get_session_history(session_id: str) -> list:
    db = get_db()
    if db is not None:
        try:
            doc = db.conversations.find_one({"session_id": session_id})
            if doc:
                return doc.get("messages", [])
        except Exception as e:
            logger.error(f"Session fetch error: {e}")
    return _memory_sessions.get(session_id, {}).get("messages", [])


def save_message(session_id: str, role: str, content: str, user_id=None):
    """Lưu message. user_id có thể là str hoặc ObjectId."""
    msg = {"role": role, "content": content, "timestamp": datetime.utcnow()}
    db = get_db()
    uid_obj = _to_object_id(user_id)

    if db is not None:
        try:
            update_set = {"last_active": datetime.utcnow()}
            update_insert = {"created_at": datetime.utcnow()}
            existing = db.conversations.find_one(
                {"session_id": session_id}, {"user_id": 1, "title": 1}
            )

            # Lần đầu lưu cho user đã login -> set user_id
            if uid_obj and (not existing or not existing.get("user_id")):
                update_set["user_id"] = uid_obj

            # Set title từ tin nhắn user đầu tiên
            if role == "user" and (not existing or not existing.get("title")):
                update_set["title"] = (
                    (content[:60] + "…") if len(content) > 60 else content
                )

            update = {
                "$push": {"messages": msg},
                "$set": update_set,
                "$setOnInsert": update_insert,
            }
            db.conversations.update_one(
                {"session_id": session_id}, update, upsert=True
            )
            return
        except Exception as e:
            logger.error(f"Save message error: {e}")

    # in-memory
    if session_id not in _memory_sessions:
        _memory_sessions[session_id] = {
            "messages": [], "preferences": {}, "user_id": uid_obj,
            "created_at": datetime.utcnow(), "title": None,
        }
    if uid_obj and not _memory_sessions[session_id].get("user_id"):
        _memory_sessions[session_id]["user_id"] = uid_obj
    if role == "user" and not _memory_sessions[session_id].get("title"):
        _memory_sessions[session_id]["title"] = (
            content[:60] + "…" if len(content) > 60 else content
        )
    msg_copy = dict(msg)
    msg_copy["timestamp"] = msg_copy["timestamp"].isoformat()
    _memory_sessions[session_id]["messages"].append(msg_copy)
    _memory_sessions[session_id]["last_active"] = datetime.utcnow()


def list_user_sessions(user_id, limit: int = 50) -> list:
    """List sessions của user, mới nhất trước."""
    uid_obj = _to_object_id(user_id)
    if not uid_obj:
        return []

    db = get_db()
    if db is not None:
        try:
            cur = (
                db.conversations.find({"user_id": uid_obj})
                .sort("last_active", -1)
                .limit(limit)
            )
            return [
                {
                    "session_id": d.get("session_id"),
                    "title": d.get("title") or "Cuộc trò chuyện",
                    "last_active": _iso(d.get("last_active")),
                    "message_count": len(d.get("messages", [])),
                }
                for d in cur
            ]
        except Exception as e:
            logger.error(f"List sessions error: {e}")

    items = []
    for sid, s in _memory_sessions.items():
        if str(s.get("user_id")) == str(uid_obj) and s.get("messages"):
            items.append({
                "session_id": sid,
                "title": s.get("title") or "Cuộc trò chuyện",
                "last_active": _iso(s.get("last_active")),
                "message_count": len(s.get("messages", [])),
            })
    items.sort(key=lambda x: x["last_active"] or "", reverse=True)
    return items[:limit]


def delete_session(session_id: str, user_id=None) -> bool:
    uid_obj = _to_object_id(user_id)
    db = get_db()
    if db is not None:
        try:
            q = {"session_id": session_id}
            if uid_obj:
                q["user_id"] = uid_obj
            return db.conversations.delete_one(q).deleted_count > 0
        except Exception as e:
            logger.error(f"Delete session error: {e}")
            return False
    s = _memory_sessions.get(session_id)
    if s and (not uid_obj or str(s.get("user_id")) == str(uid_obj)):
        _memory_sessions.pop(session_id, None)
        return True
    return False


def _iso(v):
    if isinstance(v, datetime):
        return v.isoformat()
    return v


# ---------- preferences (giữ tương thích) ----------
def get_user_preferences(session_id: str) -> dict:
    db = get_db()
    if db is not None:
        try:
            doc = db.conversations.find_one({"session_id": session_id})
            if doc:
                return doc.get("preferences", {})
        except Exception:
            pass
    return _memory_sessions.get(session_id, {}).get("preferences", {})


def update_user_preferences(session_id: str, preferences: dict):
    db = get_db()
    if db is not None:
        try:
            db.conversations.update_one(
                {"session_id": session_id},
                {"$set": {"preferences": preferences}},
                upsert=True,
            )
            return
        except Exception as e:
            logger.error(f"Update prefs error: {e}")
    if session_id not in _memory_sessions:
        _memory_sessions[session_id] = {"messages": [], "preferences": {}}
    _memory_sessions[session_id]["preferences"].update(preferences)


# ---------- search_logs (dùng CHUNG với admin schema) ----------
def log_search(session_id: str, query: str, user_id=None, categories: list = None,
               price_max: int = 0, result_count: int = 0):
    """Schema admin: {user_id, keyword, timestamp}. Mở rộng thêm metadata."""
    uid_obj = _to_object_id(user_id)
    entry = {
        "user_id": uid_obj,
        "keyword": (query or "").strip().lower()[:200],
        "session_id": session_id,
        "categories": categories or [],
        "price_max": price_max,
        "result_count": result_count,
        "timestamp": datetime.utcnow(),
    }
    db = get_db()
    if db is not None:
        try:
            db.searchlogs.insert_one(entry)  # admin dùng default collection 'searchlogs'
            return
        except Exception as e:
            logger.error(f"Search log error: {e}")
    _memory_logs.append(entry)


def get_analytics_data() -> dict:
    """Đơn giản hoá: dùng cho trang thống kê chatbot (legacy)."""
    db = get_db()
    try:
        if db is not None:
            total = db.searchlogs.count_documents({})
            top_kw = list(db.searchlogs.aggregate([
                {"$group": {"_id": "$keyword", "count": {"$sum": 1}}},
                {"$sort": {"count": -1}},
                {"$limit": 10},
            ]))
            return {
                "total_searches": total,
                "top_keywords": top_kw,
                "source": "mongodb",
            }
    except Exception as e:
        logger.error(f"Analytics error: {e}")

    from collections import Counter
    kws = Counter()
    for log in _memory_logs:
        kws[log.get("keyword", "")] += 1
    return {
        "total_searches": len(_memory_logs),
        "top_keywords": [{"_id": k, "count": v} for k, v in kws.most_common(10)],
        "source": "memory",
    }
