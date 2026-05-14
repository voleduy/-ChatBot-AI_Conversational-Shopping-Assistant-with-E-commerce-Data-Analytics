"""
Sau khi train_lora.py chạy xong, ta có:
  outputs/shopbot-lora/final/  (LoRA adapter ~30-100MB)

Script này:
  1. Merge adapter vào base model -> được full model (~6GB cho 3B fp16).
  2. Lưu model đã merge ở outputs/shopbot-merged/.
  3. In hướng dẫn convert sang GGUF Q4 để chạy local CPU.

CẦN GPU để chạy (load model fp16). Vẫn nên chạy trên Colab/Kaggle.

Chạy:
    python -m finetune.merge_and_export
"""
import os
from pathlib import Path

import torch
from transformers import AutoModelForCausalLM, AutoTokenizer
from peft import PeftModel

BASE_MODEL  = os.environ.get("BASE_MODEL",  "meta-llama/Llama-3.2-3B-Instruct")
ADAPTER_DIR = Path(os.environ.get("ADAPTER_DIR", "outputs/shopbot-lora/final"))
MERGED_DIR  = Path(os.environ.get("MERGED_DIR",  "outputs/shopbot-merged"))


def main():
    if not ADAPTER_DIR.exists():
        raise FileNotFoundError(
            f"Không tìm thấy adapter tại {ADAPTER_DIR}. Chạy train_lora.py trước."
        )

    MERGED_DIR.mkdir(parents=True, exist_ok=True)

    print(f"Tải base model {BASE_MODEL} (fp16)...")
    tokenizer = AutoTokenizer.from_pretrained(BASE_MODEL)
    base = AutoModelForCausalLM.from_pretrained(
        BASE_MODEL,
        torch_dtype=torch.float16,
        device_map="auto",
    )

    print(f"Gắn LoRA adapter từ {ADAPTER_DIR}...")
    model = PeftModel.from_pretrained(base, str(ADAPTER_DIR))

    print("Merge adapter + base...")
    model = model.merge_and_unload()

    print(f"Lưu model đã merge -> {MERGED_DIR}")
    model.save_pretrained(str(MERGED_DIR), safe_serialization=True)
    tokenizer.save_pretrained(str(MERGED_DIR))

    print("\n=== XONG MERGE ===")
    print(f"\nModel HF format đã merge: {MERGED_DIR}")
    print("\nĐể chạy local trên CPU bằng llama-cpp-python, chuyển sang GGUF:")
    print("""
    # Chạy 1 lần (clone llama.cpp để có script convert):
    git clone https://github.com/ggerganov/llama.cpp.git
    cd llama.cpp
    pip install -r requirements.txt

    # Convert HF -> GGUF F16 (~6GB cho 3B):
    python convert_hf_to_gguf.py ../outputs/shopbot-merged/ \\
        --outfile ../models/shopbot-3b-f16.gguf \\
        --outtype f16

    # Quantize F16 -> Q4_K_M (~2GB, chạy được trên CPU):
    make llama-quantize
    ./llama-quantize ../models/shopbot-3b-f16.gguf \\
                     ../models/shopbot-3b-q4_k_m.gguf Q4_K_M

    # Sau đó cập nhật .env:
    LLAMACPP_MODEL_PATH=models/shopbot-3b-q4_k_m.gguf
    """)


if __name__ == "__main__":
    main()
