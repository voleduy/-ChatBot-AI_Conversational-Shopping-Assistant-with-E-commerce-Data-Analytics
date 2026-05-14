"""
Fine-tune Llama 3.2 3B Instruct bằng QLoRA cho ShopBot.

CẢNH BÁO:
- Script này CẦN GPU. Trên CPU sẽ mất hàng tuần (không khả thi).
- Khuyên chạy trên Google Colab Free (T4 GPU 16GB) hoặc Kaggle.
- Sau khi train xong, output là LoRA adapter (~30-100MB),
  cần merge với base model rồi convert sang GGUF để chạy local CPU.

Cách chạy (trên Colab/Kaggle):
    pip install -r finetune/requirements-finetune.txt
    python -m finetune.train_lora

Cấu hình mặc định: ~30-50 phút trên T4 GPU với dataset 20 mẫu.
Kết quả: adapter lưu trong outputs/shopbot-lora/
"""
import json
import os
from pathlib import Path

import torch
from datasets import Dataset
from transformers import (
    AutoModelForCausalLM,
    AutoTokenizer,
    BitsAndBytesConfig,
    TrainingArguments,
)
from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training
from trl import SFTTrainer

# ====================== CẤU HÌNH ======================
BASE_MODEL = os.environ.get("BASE_MODEL", "meta-llama/Llama-3.2-3B-Instruct")
DATA_DIR   = Path(os.environ.get("DATA_DIR", "finetune/data"))
OUTPUT_DIR = Path(os.environ.get("OUTPUT_DIR", "outputs/shopbot-lora"))

# System prompt nhồi vào mọi mẫu - phải khớp với SYSTEM_PROMPT trong ai_service.py
SYSTEM_PROMPT = (
    "Bạn là ShopBot, trợ lý mua sắm AI cho Shopee, Tiki và Lazada. "
    "Tư vấn người dùng tìm và chọn sản phẩm phù hợp với nhu cầu, ngân sách. "
    "Trả lời tự nhiên, thân thiện, ngắn gọn, bằng tiếng Việt. "
    "Chỉ thảo luận về mua sắm. Từ chối các chủ đề khác."
)


# ====================== LOAD DATA ======================
def load_jsonl(path: Path):
    items = []
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line:
                items.append(json.loads(line))
    return items


def format_for_llama3(example):
    """
    Format theo Llama 3 chat template:
        <|begin_of_text|><|start_header_id|>system<|end_header_id|>
        ...
        <|eot_id|><|start_header_id|>user<|end_header_id|>
        ...
        <|eot_id|><|start_header_id|>assistant<|end_header_id|>
        ...
        <|eot_id|>
    """
    return {
        "messages": [
            {"role": "system",    "content": SYSTEM_PROMPT},
            {"role": "user",      "content": example["instruction"]},
            {"role": "assistant", "content": example["output"]},
        ]
    }


def build_dataset(tokenizer):
    train = [format_for_llama3(x) for x in load_jsonl(DATA_DIR / "shopbot_train.jsonl")]
    eval_ = [format_for_llama3(x) for x in load_jsonl(DATA_DIR / "shopbot_eval.jsonl")]

    # Áp chat template để biến messages → text
    def apply_template(batch):
        return {
            "text": [
                tokenizer.apply_chat_template(msgs, tokenize=False, add_generation_prompt=False)
                for msgs in batch["messages"]
            ]
        }

    train_ds = Dataset.from_list(train).map(apply_template, batched=True, remove_columns=["messages"])
    eval_ds  = Dataset.from_list(eval_ ).map(apply_template, batched=True, remove_columns=["messages"])

    print(f"Train size: {len(train_ds)} | Eval size: {len(eval_ds)}")
    print("Sample text:\n", train_ds[0]["text"][:400], "...\n")
    return train_ds, eval_ds


# ====================== LOAD MODEL ======================
def load_base_model():
    """Load model 4-bit để fit GPU 16GB (T4 Colab Free)."""
    bnb_config = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_quant_type="nf4",          # NormalFloat 4-bit (chất lượng tốt nhất)
        bnb_4bit_compute_dtype=torch.bfloat16,
        bnb_4bit_use_double_quant=True,     # tiết kiệm thêm RAM
    )

    print(f"Đang tải base model: {BASE_MODEL}")
    tokenizer = AutoTokenizer.from_pretrained(BASE_MODEL)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token
    tokenizer.padding_side = "right"

    model = AutoModelForCausalLM.from_pretrained(
        BASE_MODEL,
        quantization_config=bnb_config,
        device_map="auto",
        torch_dtype=torch.bfloat16,
    )
    model = prepare_model_for_kbit_training(model)
    model.config.use_cache = False
    return model, tokenizer


# ====================== LoRA CONFIG ======================
def attach_lora(model):
    """
    LoRA = Low-Rank Adaptation: chỉ train ma trận adapter nhỏ thêm vào,
    không động vào trọng số gốc. Tiết kiệm 95%+ VRAM.

    - r=16: rank của adapter (8-64 là phổ biến). Cao hơn = học nhiều hơn nhưng dễ overfit.
    - alpha=32: scaling = alpha/r. Quy ước thường alpha = 2*r.
    - target_modules: các ma trận attention được thêm adapter.
    """
    lora_config = LoraConfig(
        r=16,
        lora_alpha=32,
        target_modules=["q_proj", "k_proj", "v_proj", "o_proj",
                        "gate_proj", "up_proj", "down_proj"],
        lora_dropout=0.05,
        bias="none",
        task_type="CAUSAL_LM",
    )
    model = get_peft_model(model, lora_config)
    model.print_trainable_parameters()  # In ra số params được train (chỉ ~0.5-1%)
    return model


# ====================== TRAIN ======================
def main():
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    model, tokenizer = load_base_model()
    model = attach_lora(model)
    train_ds, eval_ds = build_dataset(tokenizer)

    training_args = TrainingArguments(
        output_dir=str(OUTPUT_DIR),
        num_train_epochs=3,                # Dataset nhỏ → 3 epoch là đủ
        per_device_train_batch_size=2,     # T4 16GB chịu được 2 với 3B Q4
        gradient_accumulation_steps=4,     # batch hiệu quả = 2*4 = 8
        gradient_checkpointing=True,       # đổi VRAM lấy tốc độ
        learning_rate=2e-4,                # LoRA dùng LR cao hơn full fine-tune
        lr_scheduler_type="cosine",
        warmup_ratio=0.1,
        optim="paged_adamw_8bit",          # optimizer 8-bit để tiết kiệm VRAM
        bf16=True,                         # dùng bfloat16 (T4 hỗ trợ)
        logging_steps=5,
        eval_strategy="epoch",
        save_strategy="epoch",
        save_total_limit=2,
        report_to="none",                  # tắt wandb
        seed=42,
    )

    trainer = SFTTrainer(
        model=model,
        args=training_args,
        train_dataset=train_ds,
        eval_dataset=eval_ds,
        tokenizer=tokenizer,
        dataset_text_field="text",
        max_seq_length=1024,
        packing=False,                     # tắt vì dataset nhỏ
    )

    print("\n=== BẮT ĐẦU TRAIN ===")
    trainer.train()

    print("\n=== LƯU LoRA ADAPTER ===")
    trainer.save_model(str(OUTPUT_DIR / "final"))
    tokenizer.save_pretrained(str(OUTPUT_DIR / "final"))
    print(f"Adapter đã lưu tại: {OUTPUT_DIR / 'final'}")
    print("\nBước tiếp theo: chạy finetune/merge_and_export.py để merge + convert sang GGUF.")


if __name__ == "__main__":
    main()
