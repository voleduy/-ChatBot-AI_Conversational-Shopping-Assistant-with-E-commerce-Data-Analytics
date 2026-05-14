"""
Click tracking — lưu mỗi lần user click vào sản phẩm trong chat.
Collection: clicklogs (dùng chung với admin)
Schema: {user_id: ObjectId, product_id: str, product_snapshot: {}, session_id: str, timestamp: Date}
"""
from datetime import datetime, timedelta
from collections import Counter
from bson import ObjectId
from database.mongo_client import get_db
import logging

logger = logging.getLogger(__name__)

_memory_clicks = []


def _to_object_id(uid):
    if uid is None:
        return None
    if isinstance(uid, ObjectId):
        return uid
    try:
        return ObjectId(str(uid))
    except Exception:
        return None


def log_click(user_id, product: dict, session_id: str = ""):
    """Ghi 1 lần click sản phẩm."""
    uid_obj = _to_object_id(user_id)
    if not product or not product.get("id"):
        return False

    entry = {
        "user_id": uid_obj,
        "product_id": str(product.get("id")),
        "session_id": session_id or "",
        # Snapshot tối thiểu để hiển thị trong stats (không cần JOIN)
        "product_snapshot": {
            "name": product.get("name", "")[:200],
            "price": product.get("price", 0),
            "platform": product.get("platform", ""),
            "image": product.get("image", ""),
            "url": product.get("url", ""),
            "category": product.get("category", ""),
        },
        "timestamp": datetime.utcnow(),
    }

    db = get_db()
    if db is not None:
        try:
            db.clicklogs.insert_one(entry)
            return True
        except Exception as e:
            logger.error(f"Click log error: {e}")

    _memory_clicks.append(entry)
    return True


def list_user_clicks(user_id, limit: int = 50, dedupe: bool = True) -> list:
    """Danh sách click gần đây của user. Mặc định dedupe theo product_id (giữ lần gần nhất)."""
    uid_obj = _to_object_id(user_id)
    if not uid_obj:
        return []

    db = get_db()
    clicks = []
    if db is not None:
        try:
            cur = db.clicklogs.find({"user_id": uid_obj}).sort("timestamp", -1).limit(limit * 3)
            clicks = list(cur)
        except Exception as e:
            logger.error(f"List clicks error: {e}")
    else:
        clicks = [c for c in _memory_clicks if str(c.get("user_id")) == str(uid_obj)]
        clicks.sort(key=lambda x: x["timestamp"], reverse=True)

    if dedupe:
        seen = set()
        unique = []
        for c in clicks:
            pid = c.get("product_id")
            if pid in seen:
                continue
            seen.add(pid)
            unique.append(c)
        clicks = unique

    return [_serialize(c) for c in clicks[:limit]]


def get_user_stats(user_id) -> dict:
    """Thống kê tổng quan cho 1 user."""
    uid_obj = _to_object_id(user_id)
    if not uid_obj:
        return {}

    db = get_db()
    now = datetime.utcnow()
    last_7d = now - timedelta(days=7)
    last_30d = now - timedelta(days=30)

    if db is not None:
        try:
            total_clicks = db.clicklogs.count_documents({"user_id": uid_obj})
            clicks_7d = db.clicklogs.count_documents(
                {"user_id": uid_obj, "timestamp": {"$gte": last_7d}}
            )
            unique_products = len(
                db.clicklogs.distinct("product_id", {"user_id": uid_obj})
            )
            # Platform breakdown
            plat_agg = list(db.clicklogs.aggregate([
                {"$match": {"user_id": uid_obj}},
                {"$group": {"_id": "$product_snapshot.platform", "count": {"$sum": 1}}},
                {"$sort": {"count": -1}},
            ]))
            # Category breakdown
            cat_agg = list(db.clicklogs.aggregate([
                {"$match": {"user_id": uid_obj}},
                {"$group": {"_id": "$product_snapshot.category", "count": {"$sum": 1}}},
                {"$sort": {"count": -1}},
                {"$limit": 6},
            ]))
            # Tổng số tin nhắn
            conv_agg = list(db.conversations.aggregate([
                {"$match": {"user_id": uid_obj}},
                {"$project": {"msg_count": {"$size": {"$ifNull": ["$messages", []]}}}},
                {"$group": {"_id": None, "total_msgs": {"$sum": "$msg_count"},
                            "total_sessions": {"$sum": 1}}},
            ]))
            conv_stats = conv_agg[0] if conv_agg else {"total_msgs": 0, "total_sessions": 0}
            return {
                "total_clicks": total_clicks,
                "clicks_7d": clicks_7d,
                "unique_products": unique_products,
                "total_messages": conv_stats.get("total_msgs", 0),
                "total_sessions": conv_stats.get("total_sessions", 0),
                "by_platform": [{"name": x["_id"] or "Khác", "count": x["count"]} for x in plat_agg],
                "by_category": [{"name": x["_id"] or "Khác", "count": x["count"]} for x in cat_agg],
            }
        except Exception as e:
            logger.error(f"User stats error: {e}")

    # memory fallback
    my_clicks = [c for c in _memory_clicks if str(c.get("user_id")) == str(uid_obj)]
    plat = Counter(c["product_snapshot"].get("platform", "") for c in my_clicks)
    cat = Counter(c["product_snapshot"].get("category", "") for c in my_clicks)
    return {
        "total_clicks": len(my_clicks),
        "clicks_7d": sum(1 for c in my_clicks if c["timestamp"] >= last_7d),
        "unique_products": len({c["product_id"] for c in my_clicks}),
        "total_messages": 0,
        "total_sessions": 0,
        "by_platform": [{"name": k or "Khác", "count": v} for k, v in plat.most_common()],
        "by_category": [{"name": k or "Khác", "count": v} for k, v in cat.most_common(6)],
    }


def _serialize(click: dict) -> dict:
    """Convert ObjectId & datetime sang JSON-safe."""
    return {
        "product_id": click.get("product_id"),
        "session_id": click.get("session_id", ""),
        "product": click.get("product_snapshot", {}),
        "timestamp": click["timestamp"].isoformat() if isinstance(click.get("timestamp"), datetime) else click.get("timestamp"),
    }
