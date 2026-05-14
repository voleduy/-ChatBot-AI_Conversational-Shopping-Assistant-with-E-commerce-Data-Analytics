"""
Tải model GGUF về thư mục models/ để llama-cpp-python sử dụng.

Cách dùng:
    python -m finetune.download_model              # tải mặc định (Llama 3.2 3B Q4)
    python -m finetune.download_model --model 8b   # đổi sang 8B (RAM cần ~8GB)

Yêu cầu: pip install huggingface-hub
"""
import argparse
import os
import sys
from pathlib import Path

try:
    from huggingface_hub import hf_hub_download
except ImportError:
    print("Thiếu huggingface-hub. Cài: pip install huggingface-hub", file=sys.stderr)
    sys.exit(1)

# Map alias → (repo_id, filename, local_name)
PRESETS = {
    "3b": (
        "bartowski/Llama-3.2-3B-Instruct-GGUF",
        "Llama-3.2-3B-Instruct-Q4_K_M.gguf",
        "llama-3.2-3b-instruct-q4_k_m.gguf",
    ),
    "1b": (
        "bartowski/Llama-3.2-1B-Instruct-GGUF",
        "Llama-3.2-1B-Instruct-Q4_K_M.gguf",
        "llama-3.2-1b-instruct-q4_k_m.gguf",
    ),
    "8b": (
        "bartowski/Meta-Llama-3.1-8B-Instruct-GGUF",
        "Meta-Llama-3.1-8B-Instruct-Q4_K_M.gguf",
        "llama-3.1-8b-instruct-q4_k_m.gguf",
    ),
}


def main():
    ap = argparse.ArgumentParser(description="Download GGUF model for llama-cpp")
    ap.add_argument("--model", choices=list(PRESETS.keys()), default="3b",
                    help="1b (~0.7GB) | 3b (~2GB, KHUYÊN DÙNG cho CPU) | 8b (~5GB)")
    ap.add_argument("--out-dir", default="models",
                    help="Thư mục lưu file (mặc định: models/)")
    args = ap.parse_args()

    repo_id, filename, local_name = PRESETS[args.model]
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    target = out_dir / local_name

    if target.exists():
        size_mb = target.stat().st_size / (1024 * 1024)
        print(f"File đã có: {target} ({size_mb:.0f} MB)")
        print("Xoá file đó nếu muốn tải lại.")
        return

    print(f"Đang tải {filename} từ {repo_id} ...")
    print(f"(File ~700MB-5GB tuỳ model, sẽ mất vài phút)")

    downloaded = hf_hub_download(
        repo_id=repo_id,
        filename=filename,
        local_dir=str(out_dir),
    )

    src = Path(downloaded)
    if src != target:
        src.rename(target)

    size_mb = target.stat().st_size / (1024 * 1024)
    print(f"\nXong! Lưu tại: {target} ({size_mb:.0f} MB)")
    print(f"\nCập nhật .env:")
    print(f"  LLAMACPP_MODEL_PATH={target}")


if __name__ == "__main__":
    main()
