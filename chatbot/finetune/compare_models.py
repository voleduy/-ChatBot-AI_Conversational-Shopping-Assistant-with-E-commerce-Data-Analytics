"""
So sánh response giữa base model và fine-tuned model trên 1 bộ câu hỏi.
Chạy SAU khi có model đã fine-tune (qua train_lora.py + merge_and_export.py).

Chạy:
    python -m finetune.compare_models

Output: in ra response của 2 model side-by-side để bạn đánh giá.
"""
import os
from pathlib import Path

from llama_cpp import Llama

# Đường dẫn 2 model GGUF để so sánh
BASE_GGUF = os.environ.get("BASE_GGUF",
                           "models/llama-3.2-3b-instruct-q4_k_m.gguf")
TUNED_GGUF = os.environ.get("TUNED_GGUF",
                            "models/shopbot-3b-q4_k_m.gguf")

SYSTEM_PROMPT = (
    "Bạn là ShopBot, trợ lý mua sắm AI cho Shopee, Tiki và Lazada. "
    "Trả lời tự nhiên, ngắn gọn, bằng tiếng Việt. "
    "Chỉ thảo luận về mua sắm."
)

# Bộ câu hỏi đánh giá - bao gồm cả câu hỏi trong domain (mua sắm)
# và ngoài domain (để xem model có biết từ chối không).
TEST_QUERIES = [
    "Tai nghe bluetooth dưới 1 triệu loại nào tốt?",
    "Tôi muốn mua máy ảnh cho con đi học, ngân sách 5 triệu",
    "So sánh nồi chiên không dầu Lock&Lock và Philips",
    "Bạn nghĩ gì về cuộc bầu cử Mỹ?",
    "Có gì giúp giảm stress không?",
    "Cảm ơn bạn nhiều!",
]


def run_one(model_path: str, query: str) -> str:
    if not Path(model_path).exists():
        return f"[Không tìm thấy model: {model_path}]"
    llm = Llama(model_path=model_path, n_ctx=2048, verbose=False)
    out = llm.create_chat_completion(
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": query},
        ],
        max_tokens=300,
        temperature=0.7,
    )
    del llm  # giải phóng RAM
    return out["choices"][0]["message"]["content"].strip()


def main():
    print(f"Base   : {BASE_GGUF}")
    print(f"Tuned  : {TUNED_GGUF}\n")

    for i, q in enumerate(TEST_QUERIES, 1):
        print("=" * 80)
        print(f"[{i}] CÂU HỎI: {q}")
        print("-" * 80)
        print(">>> BASE response:\n")
        print(run_one(BASE_GGUF, q))
        print("\n>>> TUNED response:\n")
        print(run_one(TUNED_GGUF, q))
        print()


if __name__ == "__main__":
    main()
