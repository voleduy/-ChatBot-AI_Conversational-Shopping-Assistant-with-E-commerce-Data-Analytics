
from flask import Blueprint, request, jsonify
import uuid
from utils.validators import validate_user_input, sanitize_input, extract_price_from_text
from services.product_service import search_products, detect_categories
from services.ai_service import chat_with_ai
from services.session_service import (
    save_message, log_search, get_session_history,
    list_user_sessions, delete_session,
)
from services.auth_service import get_user_from_request

chat_bp = Blueprint('chat', __name__)


@chat_bp.route('/message', methods=['POST'])
def send_message():
    data = request.get_json(silent=True) or {}
    raw_message = data.get('message', '').strip()
    session_id = data.get('session_id') or str(uuid.uuid4())

    user = get_user_from_request(request)
    user_id = user["id"] if user else None  # ObjectId-str hoặc None

    message = sanitize_input(raw_message)

    is_valid, error_msg = validate_user_input(message)
    if not is_valid:
        return jsonify({
            "success": True, "session_id": session_id,
            "reply": error_msg, "products": [], "intent": "blocked",
        })

    # Chỉ lưu message khi user đã đăng nhập (trang trial không lưu)
    if user_id:
        save_message(session_id, "user", message, user_id=user_id)

    categories = detect_categories(message)
    price_constraints = extract_price_from_text(message)

    search_results = []
    is_product_query = bool(categories) or bool(price_constraints.get('max'))

    if is_product_query:
        search_results = search_products(
            query=message,
            price_constraints=price_constraints,
            categories=categories if categories else None,
            limit=5,
        )
        log_search(
            session_id=session_id, query=message, user_id=user_id,
            categories=categories,
            price_max=price_constraints.get('max', 0),
            result_count=len(search_results),
        )

    ai_response = chat_with_ai(
        session_id=session_id,
        user_message=message,
        search_results=search_results if search_results else None,
    )

    if user_id:
        save_message(session_id, "assistant", ai_response["text"], user_id=user_id)

    ai_product_ids = [p["id"] for p in ai_response.get("products", [])]
    product_ids_order = ai_product_ids if ai_product_ids else [p["id"] for p in search_results]
    product_map = {p["id"]: p for p in search_results}
    ai_reason_map = {p["id"]: p.get("reason", "") for p in ai_response.get("products", [])}

    enriched = []
    for pid in product_ids_order:
        if pid in product_map:
            prod = product_map[pid].copy()
            prod["ai_reason"] = ai_reason_map.get(pid, "")
            enriched.append(prod)
    for p in search_results:
        if p["id"] not in [ep["id"] for ep in enriched]:
            prod = p.copy()
            prod["ai_reason"] = ""
            enriched.append(prod)

    return jsonify({
        "success": True, "session_id": session_id,
        "reply": ai_response["text"], "products": enriched[:5],
        "intent": {
            "categories": categories,
            "price_max": price_constraints.get("max"),
            "price_min": price_constraints.get("min"),
            "is_product_query": is_product_query,
        },
    })


@chat_bp.route('/history/<session_id>', methods=['GET'])
def get_history(session_id):
    user = get_user_from_request(request)
    if not user:
        # User chưa login -> không có lịch sử (trang trial)
        return jsonify({"success": True, "history": []})
    return jsonify({"success": True, "history": get_session_history(session_id)})


@chat_bp.route('/new-session', methods=['POST'])
def new_session():
    return jsonify({"success": True, "session_id": str(uuid.uuid4())})


@chat_bp.route('/sessions', methods=['GET'])
def list_sessions():
    user = get_user_from_request(request)
    if not user:
        return jsonify({"success": True, "sessions": []})
    return jsonify({"success": True, "sessions": list_user_sessions(user["id"])})


@chat_bp.route('/sessions/<session_id>', methods=['DELETE'])
def remove_session(session_id):
    user = get_user_from_request(request)
    if not user:
        return jsonify({"success": False, "error": "Chưa đăng nhập"}), 401
    ok = delete_session(session_id, user_id=user["id"])
    return jsonify({"success": ok})
