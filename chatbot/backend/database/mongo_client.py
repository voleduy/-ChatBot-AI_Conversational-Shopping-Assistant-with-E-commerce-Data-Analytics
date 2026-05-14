"""
Kết nối MongoDB chung với admin dashboard.
DB: shopbota
Collections dùng chung:
  user, conversations, products, categories, searchlogs, clicklogs
"""
from pymongo import MongoClient, ASCENDING, DESCENDING, TEXT
from pymongo.errors import ConnectionFailure, OperationFailure
import logging

logger = logging.getLogger(__name__)

_client = None
_db = None


def init_db(app):
    global _client, _db
    uri = app.config['MONGO_URI']
    try:
        _client = MongoClient(uri, serverSelectionTimeoutMS=5000)
        _client.admin.command('ping')
        _db = _client.get_default_database()
        logger.info(f"MongoDB connected: db={_db.name}")
        _create_indexes()
    except ConnectionFailure as e:
        logger.warning(
            "MongoDB unavailable -> using in-memory fallback. Error: %s", e
        )
        _db = None
    except Exception as e:
        logger.warning("MongoDB init error -> in-memory fallback: %s", e)
        _db = None


def _create_indexes():
    if _db is None:
        return
    try:
        # user (đồng bộ với admin schema)
        _db.user.create_index([("email", ASCENDING)], unique=True)
        _db.user.create_index([("role", ASCENDING)])
        _db.user.create_index([("status", ASCENDING)])

        # conversations
        _db.conversations.create_index([("session_id", ASCENDING)], unique=True)
        _db.conversations.create_index([("user_id", ASCENDING), ("last_active", DESCENDING)])

        # products (text search trên name, description)
        try:
            _db.products.create_index(
                [("name", TEXT), ("description", TEXT)],
                name="products_text_idx",
                default_language="none",
            )
        except OperationFailure:
            pass  # index có thể đã tạo bởi admin với config khác
        _db.products.create_index([("category", ASCENDING)])
        _db.products.create_index([("is_active", ASCENDING)])
        _db.products.create_index([("approval_status", ASCENDING)])

        # searchlogs
        _db.searchlogs.create_index([("timestamp", DESCENDING)])
        _db.searchlogs.create_index([("user_id", ASCENDING)])
        _db.searchlogs.create_index([("keyword", ASCENDING)])

        # clicklogs (mới)
        _db.clicklogs.create_index([("user_id", ASCENDING), ("timestamp", DESCENDING)])
        _db.clicklogs.create_index([("product_id", ASCENDING)])

        logger.info("MongoDB indexes ready")
    except Exception as e:
        logger.error(f"Index creation error: {e}")


def get_db():
    return _db


def is_connected():
    return _db is not None
