"""
API user-stats (chỉ cho user đã đăng nhập):
  POST /api/user-stats/click          - log 1 click
  GET  /api/user-stats/clicks         - list các sản phẩm đã click
  GET  /api/user-stats/overview       - tổng quan dashboard cá nhân
"""
from flask import Blueprint, request, jsonify
from services.auth_service import get_user_from_request
from services.click_service import log_click, list_user_clicks, get_user_stats

stats_bp = Blueprint("user_stats", __name__)


def _require_user(req):
    user = get_user_from_request(req)
    if not user:
        return None, (jsonify({"success": False, "error": "Chưa đăng nhập"}), 401)
    if user.get("role") == "admin":
        # admin nên dùng /admin dashboard, không cần endpoint user-stats này
        # nhưng vẫn cho phép xem nếu họ muốn
        pass
    return user, None


@stats_bp.route("/click", methods=["POST"])
def post_click():
    user, err = _require_user(request)
    if err:
        return err
    data = request.get_json(silent=True) or {}
    product = data.get("product") or {}
    session_id = data.get("session_id", "")
    if not product.get("id"):
        return jsonify({"success": False, "error": "Thiếu product.id"}), 400
    ok = log_click(user["id"], product, session_id)
    return jsonify({"success": ok})


@stats_bp.route("/clicks", methods=["GET"])
def get_clicks():
    user, err = _require_user(request)
    if err:
        return err
    limit = min(int(request.args.get("limit", "30")), 100)
    dedupe = request.args.get("dedupe", "true").lower() != "false"
    return jsonify({
        "success": True,
        "clicks": list_user_clicks(user["id"], limit=limit, dedupe=dedupe),
    })


@stats_bp.route("/overview", methods=["GET"])
def overview():
    user, err = _require_user(request)
    if err:
        return err
    return jsonify({
        "success": True,
        "user": {"display_name": user.get("display_name"), "email": user.get("email")},
        "stats": get_user_stats(user["id"]),
    })
