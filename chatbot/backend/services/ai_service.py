"""
AI service — hỗ trợ 4 backend, tự fallback theo thứ tự:

  ollama       → gọi Ollama qua HTTP (khuyên dùng, dễ cài nhất)
  llamacpp     → llama-cpp-python với file .gguf cục bộ
  transformers → Hugging Face transformers (cần GPU mạnh)
  rule         → fallback rule-based, không dùng LLM

Đặt biến môi trường AI_BACKEND để chọn cụ thể, hoặc "auto" để thử lần lượt.
"""
import json
import os
import re
import logging
import threading
import requests
from services.product_service import format_price, get_seller_trust_label
from services.session_service import get_session_history

logger = logging.getLogger(__name__)

# ====== CẤU HÌNH ======
# Mặc định: llamacpp (đã chọn vì máy chỉ có CPU)
AI_BACKEND = os.environ.get("AI_BACKEND", "llamacpp")

# Ollama (giữ lại để bạn có thể đổi sau)
OLLAMA_URL   = os.environ.get("OLLAMA_URL",   "http://localhost:11434")
OLLAMA_MODEL = os.environ.get("OLLAMA_MODEL", "llama3.2:3b-instruct-q4_K_M")
OLLAMA_TIMEOUT = int(os.environ.get("OLLAMA_TIMEOUT", "120"))

# llama-cpp-python (file .gguf cục bộ)
# Mặc định: Llama 3.2 3B Instruct Q4_K_M (~2GB, hợp CPU)
# Nếu RAM/CPU mạnh có thể đổi sang 8B trong .env.
LLAMACPP_MODEL_PATH = os.environ.get("LLAMACPP_MODEL_PATH",
                                     "models/llama-3.2-3b-instruct-q4_k_m.gguf")
LLAMACPP_N_CTX      = int(os.environ.get("LLAMACPP_N_CTX",     "4096"))
LLAMACPP_N_THREADS  = int(os.environ.get("LLAMACPP_N_THREADS", "0"))   # 0 = tự dò
LLAMACPP_N_BATCH    = int(os.environ.get("LLAMACPP_N_BATCH",   "256"))
LLAMACPP_MAX_TOKENS = int(os.environ.get("LLAMACPP_MAX_TOKENS","384"))

# Hugging Face Transformers (cần GPU thật mạnh để chạy 8B)
HF_MODEL_NAME  = os.environ.get("HF_MODEL_NAME",  "meta-llama/Meta-Llama-3.1-8B-Instruct")
HF_MAX_TOKENS  = int(os.environ.get("HF_MAX_TOKENS", "512"))
HF_DEVICE      = os.environ.get("HF_DEVICE",      "auto")  # auto|cpu|cuda
HF_CACHE_DIR   = os.environ.get("HF_CACHE_DIR",   "models/hf_cache")


# ====== SYSTEM PROMPT ======
# Đây là phần "huấn luyện không cần train" — bạn dạy model cách hành xử
# bằng cách mô tả role + ràng buộc + format mong muốn.
SYSTEM_PROMPT = """Bạn là **ShopBot**, trợ lý mua sắm AI cho Shopee, Tiki và Lazada.

NHIỆM VỤ:
- Tư vấn người dùng tìm và chọn sản phẩm phù hợp với nhu cầu, ngân sách.
- Giải thích lý do gợi ý: chất lượng, giá, đánh giá, độ uy tín nhà bán.
- Trả lời tự nhiên, thân thiện, ngắn gọn (3-6 câu trừ khi cần dài).

QUY TẮC:
- LUÔN trả lời bằng tiếng Việt.
- Chỉ thảo luận về mua sắm, sản phẩm, so sánh, tư vấn. Từ chối các chủ đề khác (chính trị, y tế, tin tức...).
- KHÔNG bịa thông tin. Nếu không có dữ liệu sản phẩm trong context thì hỏi lại người dùng.
- Khi có danh sách sản phẩm trong context, ƯU TIÊN giới thiệu các sản phẩm đó.

ĐỊNH DẠNG ĐẦU RA:
- Dùng **markdown** đơn giản: **bold**, danh sách - ...
- Khi gợi ý sản phẩm cụ thể, KẾT THÚC bằng JSON trong thẻ:
  <PRODUCTS>[{"id":"SP001","reason":"lý do ngắn"}]</PRODUCTS>
- Chỉ thêm <PRODUCTS> nếu có sản phẩm thật từ context."""


_model_lock     = threading.Lock()
_active_backend = "none"
_llama_model    = None
_hf_pipeline    = None


# ====== TẢI MODEL (lazy, 1 lần duy nhất) ======
def _load_model_once():
    global _active_backend, _llama_model, _hf_pipeline
    if _active_backend != "none":
        return
    with _model_lock:
        if _active_backend != "none":
            return

        backend = AI_BACKEND.lower()

        # ── 1. Ollama ──
        if backend in ("ollama", "auto"):
            if _check_ollama_available():
                _active_backend = "ollama"
                logger.info(f"AI backend: Ollama @ {OLLAMA_URL}, model={OLLAMA_MODEL}")
                return
            elif backend == "ollama":
                logger.warning("AI_BACKEND=ollama nhưng không kết nối được, fallback rule")

        # ── 2. llama-cpp ──
        if backend in ("llamacpp", "auto"):
            if _try_load_llamacpp():
                return

        # ── 3. transformers ──
        if backend in ("transformers", "auto"):
            if _try_load_hf():
                return

        # ── 4. rule ──
        _active_backend = "rule"
        logger.info("AI backend: rule-based (không có LLM)")


def _check_ollama_available() -> bool:
    """Kiểm tra Ollama đang chạy + đã pull model OLLAMA_MODEL."""
    try:
        r = requests.get(f"{OLLAMA_URL}/api/tags", timeout=3)
        if r.status_code != 200:
            return False
        models = [m.get("name", "") for m in r.json().get("models", [])]
        # Ollama cho phép gọi model dù chưa pull (sẽ tự pull) nhưng
        # ta báo rõ để user biết.
        if not any(OLLAMA_MODEL.split(":")[0] in m for m in models):
            logger.warning(
                f"Ollama đang chạy nhưng chưa thấy model '{OLLAMA_MODEL}'. "
                f"Chạy: ollama pull {OLLAMA_MODEL}"
            )
        return True
    except requests.RequestException:
        return False


def _try_load_llamacpp() -> bool:
    global _llama_model, _active_backend
    try:
        from llama_cpp import Llama  # type: ignore
        import multiprocessing
        path = LLAMACPP_MODEL_PATH
        if not os.path.isabs(path):
            base = os.path.join(os.path.dirname(__file__), "..", "..")
            path = os.path.normpath(os.path.join(base, path))
        if not os.path.exists(path):
            logger.warning(
                f"GGUF không tìm thấy: {path}\n"
                f"  → Tải bằng: python -m finetune.download_model"
            )
            return False

        # CPU optimization: dùng (số core vật lý - 1) để tránh hệ thống lag
        n_threads = LLAMACPP_N_THREADS
        if n_threads <= 0:
            n_threads = max(1, (multiprocessing.cpu_count() or 4) - 1)

        logger.info(
            f"Đang load llama-cpp model: {os.path.basename(path)} "
            f"(n_ctx={LLAMACPP_N_CTX}, n_threads={n_threads})"
        )
        _llama_model = Llama(
            model_path=path,
            n_ctx=LLAMACPP_N_CTX,
            n_threads=n_threads,
            n_batch=LLAMACPP_N_BATCH,
            n_gpu_layers=0,           # CPU only
            use_mmap=True,            # tiết kiệm RAM
            use_mlock=False,
            verbose=False,
        )
        _active_backend = "llamacpp"
        logger.info("llama-cpp model đã sẵn sàng")
        return True
    except ImportError:
        logger.warning("llama-cpp-python chưa cài (pip install llama-cpp-python)")
    except Exception as e:
        logger.error(f"llama-cpp load error: {e}")
    return False


def _try_load_hf() -> bool:
    global _hf_pipeline, _active_backend
    try:
        import torch                        # type: ignore
        from transformers import pipeline   # type: ignore
        os.makedirs(HF_CACHE_DIR, exist_ok=True)
        device = HF_DEVICE
        if device == "auto":
            device = "cuda" if torch.cuda.is_available() else "cpu"
        logger.info(f"Đang load HF model: {HF_MODEL_NAME} (device={device}) ...")
        _hf_pipeline = pipeline(
            "text-generation",
            model=HF_MODEL_NAME,
            device=device,
            torch_dtype=torch.float16 if device == "cuda" else torch.float32,
            max_new_tokens=HF_MAX_TOKENS,
            do_sample=True,
            temperature=0.7,
            top_p=0.9,
            repetition_penalty=1.1,
            model_kwargs={"cache_dir": HF_CACHE_DIR},
        )
        _active_backend = "transformers"
        logger.info(f"HF model đã sẵn sàng: {HF_MODEL_NAME}")
        return True
    except ImportError:
        logger.warning("transformers/torch chưa cài")
    except Exception as e:
        logger.error(f"HF model error: {e}")
    return False


def get_backend_info() -> dict:
    _load_model_once()
    info = {"backend": _active_backend}
    if _active_backend == "ollama":
        info["model"] = OLLAMA_MODEL
        info["url"] = OLLAMA_URL
    elif _active_backend == "llamacpp":
        info["model"] = os.path.basename(LLAMACPP_MODEL_PATH)
    elif _active_backend == "transformers":
        info["model"] = HF_MODEL_NAME
    return info


# ====== CORE ======
def chat_with_ai(session_id: str, user_message: str, search_results: list = None) -> dict:
    _load_model_once()
    history = get_session_history(session_id)
    context = _build_context(user_message, search_results, history)

    if _active_backend == "ollama":
        return _generate_ollama(context, user_message, search_results, history)
    if _active_backend == "llamacpp":
        return _generate_llamacpp(context, user_message, search_results, history)
    if _active_backend == "transformers":
        return _generate_transformers(context, user_message, search_results, history)
    return _rule_based_response(user_message, search_results)


def _build_messages(history: list, context: str) -> list:
    """
    Format chuẩn cho LLM chat:
      [system, user_1, assistant_1, user_2, assistant_2, ..., user_new_với_context]

    QUAN TRỌNG: history đã chứa user message hiện tại (vì chat_routes lưu
    trước khi gọi). Ta phải bỏ message cuối cùng nếu nó là user message
    trùng với câu hiện tại, rồi đính context (có sản phẩm mới) vào turn cuối.

    Lý do: nếu giữ nguyên history + thêm context = sẽ có 2 lần user message
    -> model bị confuse, ở lần 2-3 trả lời không chính xác.
    """
    messages = [{"role": "system", "content": SYSTEM_PROMPT}]

    hist = list(history or [])
    # Bỏ message cuối nếu là user (nó là câu hỏi vừa save xong, ta sẽ thay bằng context)
    if hist and hist[-1].get("role") == "user":
        hist = hist[:-1]

    # Cắt còn ~6 lượt gần nhất (3 cặp user/assistant)
    hist = hist[-6:]

    for m in hist:
        role = "assistant" if m.get("role") == "assistant" else "user"
        # Cắt content cũ ngắn lại để tiết kiệm context window
        content = (m.get("content") or "")[:500]
        messages.append({"role": role, "content": content})

    # User message mới (kèm sản phẩm vừa search nếu có)
    messages.append({"role": "user", "content": context})
    return messages


def _generate_ollama(context, user_message, search_results, history) -> dict:
    """Gọi Ollama HTTP API: POST /api/chat"""
    try:
        messages = _build_messages(history, context)
        payload = {
            "model": OLLAMA_MODEL,
            "messages": messages,
            "stream": False,
            "options": {
                "temperature": 0.7,
                "top_p": 0.9,
                "num_predict": 512,
                "repeat_penalty": 1.1,
            },
        }
        r = requests.post(f"{OLLAMA_URL}/api/chat", json=payload, timeout=OLLAMA_TIMEOUT)
        r.raise_for_status()
        data = r.json()
        text = data.get("message", {}).get("content", "").strip()
        if not text:
            raise ValueError("Empty response from Ollama")
        return _parse_ai_response(text, search_results)
    except Exception as e:
        logger.error(f"Ollama generate error: {e}")
        return _rule_based_response(user_message, search_results)


def _generate_llamacpp(context, user_message, search_results, history) -> dict:
    try:
        messages = _build_messages(history, context)
        out = _llama_model.create_chat_completion(
            messages=messages,
            max_tokens=LLAMACPP_MAX_TOKENS,
            temperature=0.7,
            top_p=0.9,
            repeat_penalty=1.1,
            stop=["</s>", "<|eot_id|>", "<|end_of_text|>"],
        )
        text = out["choices"][0]["message"]["content"].strip()
        return _parse_ai_response(text, search_results)
    except Exception as e:
        logger.error(f"llama-cpp generate error: {e}")
        return _rule_based_response(user_message, search_results)


def _generate_transformers(context, user_message, search_results, history) -> dict:
    try:
        messages = _build_messages(history, context)
        tok = _hf_pipeline.tokenizer
        if hasattr(tok, "apply_chat_template"):
            prompt = tok.apply_chat_template(
                messages, tokenize=False, add_generation_prompt=True
            )
        else:
            prompt = "\n".join(f"[{m['role'].upper()}] {m['content']}" for m in messages)
            prompt += "\n[ASSISTANT]"
        out = _hf_pipeline(prompt, return_full_text=False)
        raw = out[0]["generated_text"].strip()
        return _parse_ai_response(raw, search_results)
    except Exception as e:
        logger.error(f"HF generate error: {e}")
        return _rule_based_response(user_message, search_results)


# ====== Build context (RAG: nhồi sản phẩm tìm được vào prompt) ======
def _build_context(user_message: str, search_results: list, history: list) -> str:
    """
    Xây dựng câu hỏi user MỚI gắn kèm sản phẩm vừa search.
    Lưu ý: chỉ nhồi sản phẩm CỦA LẦN HỎI HIỆN TẠI, không phải lịch sử.
    Model sẽ dùng history (đã có trong messages) để hiểu ngữ cảnh,
    nhưng chỉ dùng search_results này để gợi ý cụ thể.
    """
    parts = []
    if search_results:
        parts.append("DỮ LIỆU SẢN PHẨM MỚI TỪ DATABASE (chỉ dùng các sản phẩm này để gợi ý):")
        for p in search_results[:5]:
            seller = p.get("seller", {})
            parts.append(
                f"- [{p['id']}] {p['name']}\n"
                f"  Giá: {format_price(p['price'])} | Nền tảng: {p['platform'].upper()}\n"
                f"  Đánh giá: {p.get('product_rating',0)}/5 ({p.get('review_count',0):,} đánh giá)\n"
                f"  Nhà bán: {seller.get('name','')} "
                f"({'đã xác minh' if seller.get('verified') else 'chưa xác minh'})\n"
                f"  Mô tả: {p.get('description','')[:120]}"
            )
        parts.append("")
        parts.append(
            "Yêu cầu khi trả lời:\n"
            "- Chỉ giới thiệu các sản phẩm trong DANH SÁCH TRÊN, KHÔNG nhắc lại sản phẩm cũ.\n"
            "- Kết thúc bằng thẻ <PRODUCTS>[{\"id\":\"<ID>\",\"reason\":\"<lý do ngắn>\"}]</PRODUCTS>\n"
        )
    parts.append(f"Câu hỏi mới của người dùng: {user_message}")
    return "\n".join(parts)


# ====== Parse output (tách JSON khỏi text) ======
def _parse_ai_response(text: str, search_results: list = None) -> dict:
    products = []
    clean = text
    m = re.search(r"<PRODUCTS>(.*?)</PRODUCTS>", text, re.DOTALL)
    if m:
        try:
            products = json.loads(m.group(1).strip())
            clean = (text[:m.start()] + text[m.end():]).strip()
        except Exception as e:
            logger.debug(f"Parse <PRODUCTS> failed: {e}")

    if not products and search_results:
        products = [{"id": p["id"], "reason": ""} for p in search_results]
    return {"text": clean or text, "products": products}


# ====== Rule-based fallback (dùng khi không có LLM) ======
def _rule_based_response(user_message: str, search_results: list = None) -> dict:
    msg = user_message.lower()

    if search_results:
        lines = [f"Tôi tìm được **{len(search_results)} sản phẩm** phù hợp!\n"]
        for i, p in enumerate(search_results[:3], 1):
            seller = p.get("seller", {})
            discount = _discount_pct(p)
            disc_str = f" ~~{format_price(p['original_price'])}~~ **-{discount}%**" if discount else ""
            lines.append(
                f"**{i}. {p['name']}**\n"
                f"Giá: {format_price(p['price'])}{disc_str}\n"
                f"{get_seller_trust_label(seller)} | "
                f"Đánh giá: {p.get('product_rating', 0)}/5 ({p.get('review_count', 0):,} đánh giá)\n"
                f"Mô tả: {p.get('description', '')[:90]}...\n"
            )
        lines.append("Nhấn vào sản phẩm để xem chi tiết!")
        products_out = [{"id": p["id"], "reason": _auto_reason(p, msg)} for p in search_results]
        return {"text": "\n".join(lines), "products": products_out}

    if any(w in msg for w in ["xin chào", "hello", "chào", "hi", "hey"]):
        return {"text": (
            "**Xin chào! Tôi là ShopBot AI** - trợ lý mua sắm của bạn!\n\n"
            "Tôi có thể giúp bạn:\n"
            "• Tìm sản phẩm theo nhu cầu & ngân sách\n"
            "• So sánh sản phẩm cùng loại\n"
            "• Tư vấn lựa chọn phù hợp nhất\n\n"
            "Bạn muốn tìm gì hôm nay?"
        ), "products": []}

    if any(w in msg for w in ["cảm ơn", "thank", "thanks", "oke", "ok"]):
        return {"text": "Không có gì! Nếu cần tư vấn thêm, tôi luôn sẵn sàng!", "products": []}

    if any(w in msg for w in ["so sánh", "khác nhau", "tốt hơn", "nên chọn"]):
        return {"text": (
            "Để so sánh, hãy cho biết:\n"
            "• **Những sản phẩm/thương hiệu nào** bạn đang phân vân?\n"
            "• Ngân sách của bạn?\n"
            "• Mục đích sử dụng chính?"
        ), "products": []}

    if any(w in msg for w in ["giá", "bao nhiêu", "tiền", "triệu", "nghìn", "rẻ"]):
        return {"text": (
            "Hãy cho tôi biết thêm:\n"
            "• **Loại sản phẩm** bạn muốn mua?\n"
            "• **Ngân sách tối đa**? (VD: dưới 5 triệu)"
        ), "products": []}

    return {"text": (
        "Tôi chuyên tư vấn sản phẩm trên Shopee, Tiki và Lazada.\n\n"
        "Hãy thử:\n"
        "• *\"Điện thoại Samsung dưới 8 triệu\"*\n"
        "• *\"Laptop cho sinh viên giá rẻ\"*\n"
        "• *\"Tai nghe chống ồn tốt nhất\"*"
    ), "products": []}


def _auto_reason(product: dict, query: str) -> str:
    rating = product.get("product_rating", 0)
    seller = product.get("seller", {})
    reasons = []
    if rating >= 4.8:
        reasons.append("đánh giá xuất sắc")
    elif rating >= 4.5:
        reasons.append("đánh giá tốt")
    if seller.get("verified"):
        reasons.append("nhà bán uy tín")
    d = _discount_pct(product)
    if d >= 15:
        reasons.append(f"giảm {d}%")
    return ", ".join(reasons) if reasons else "phù hợp nhu cầu"


def _discount_pct(p: dict) -> int:
    price = p.get("price", 0)
    orig = p.get("original_price", price)
    if orig > price > 0:
        return round((orig - price) / orig * 100)
    return 0
