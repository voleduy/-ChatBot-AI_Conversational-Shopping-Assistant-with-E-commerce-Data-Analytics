"""
Auth API:
  POST /api/auth/register   {email, password, full_name?}
  POST /api/auth/login      {email, password}
  GET  /api/auth/me         (Bearer token)
"""
from flask import Blueprint, request, jsonify
from services.auth_service import register_user, login_user, get_user_from_request

auth_bp = Blueprint("auth", __name__)


@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}
    result = register_user(
        email=data.get("email", ""),
        password=data.get("password", ""),
        full_name=data.get("full_name", "") or data.get("display_name", ""),
    )
    return jsonify(result), 200 if result.get("success") else 400


@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}
    result = login_user(
        email=data.get("email", "") or data.get("username", ""),  # alias legacy
        password=data.get("password", ""),
    )
    return jsonify(result), 200 if result.get("success") else 401


@auth_bp.route("/me", methods=["GET"])
def me():
    user = get_user_from_request(request)
    if not user:
        return jsonify({"success": False, "error": "Chưa đăng nhập"}), 401
    return jsonify({"success": True, "user": user})
