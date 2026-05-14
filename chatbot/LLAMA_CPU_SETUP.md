# Llama trên CPU + Fine-tune QLoRA cho ShopBot

Bạn đã chọn:
- Máy: chỉ có CPU
- Cách chạy: `llama-cpp-python` (nhúng vào Python)
- Mục đích: fine-tune để học tập

Tài liệu này gồm 4 phần:

1. **Setup chạy local trên CPU** (làm trước, để có app chạy được).
2. **Cách model hoạt động** (giải thích).
3. **Fine-tune QLoRA** (chạy trên Colab/Kaggle, không phải máy bạn).
4. **Đưa model fine-tune về máy bạn** để chạy CPU.

---

## Phần 1 — Setup chạy local trên CPU

### 1.1. Chọn model phù hợp

Tôi đã đổi mặc định từ **Llama 3.1 8B** sang **Llama 3.2 3B Instruct** vì:

| Model           | Kích thước Q4 | RAM cần | Tốc độ CPU 8 cores | Chất lượng tiếng Việt |
|-----------------|---------------|---------|--------------------|----------------------|
| Llama 3.2 1B    | ~0.7 GB       | 2 GB    | ~25 tok/s          | Khá, đôi khi sai     |
| **Llama 3.2 3B**| **~2 GB**     | **4 GB**| **~12 tok/s**      | **Tốt**              |
| Llama 3.1 8B    | ~5 GB         | 8 GB    | ~3-5 tok/s         | Rất tốt              |

3B là sweet spot cho CPU: chất lượng đủ tốt, tốc độ đủ nhanh để chat realtime.

### 1.2. Cài đặt

```bash
# 1. Cài deps (đã có trong requirements.txt)
pip install -r requirements.txt

# 2. Tải model GGUF về thư mục models/
python -m finetune.download_model           # mặc định 3B
# python -m finetune.download_model --model 1b   # nếu máy yếu (RAM <8GB)
```

Nếu lệnh `pip install llama-cpp-python` chậm hoặc lỗi build:

```bash
# Windows: cài Visual Studio Build Tools trước, rồi:
pip install llama-cpp-python --upgrade --force-reinstall --no-cache-dir

# macOS:
pip install llama-cpp-python

# Ubuntu/Debian (cần build-essential + cmake):
sudo apt install build-essential cmake
pip install llama-cpp-python
```

Build có AVX2/AVX512 (tăng tốc CPU 30-50%):

```bash
# Linux/macOS
CMAKE_ARGS="-DGGML_NATIVE=on" pip install llama-cpp-python --force-reinstall --no-cache-dir
```

### 1.3. Cấu hình `.env`

```env
AI_BACKEND=llamacpp
LLAMACPP_MODEL_PATH=models/llama-3.2-3b-instruct-q4_k_m.gguf
LLAMACPP_N_CTX=4096
LLAMACPP_N_THREADS=0           # 0 = tự dò = (cpu_count - 1)
LLAMACPP_N_BATCH=256
LLAMACPP_MAX_TOKENS=384
```

### 1.4. Chạy

```bash
cd backend && python app.py
```

Lần đầu load model mất ~10-30 giây (phụ thuộc tốc độ ổ cứng). Sau đó mỗi câu trả lời mất ~5-15 giây trên CPU 8 cores.

---

## Phần 2 — Cách model hoạt động

### 2.1. Llama là gì?

Llama là một **mô hình ngôn ngữ lớn** (LLM), kiến trúc **Transformer decoder-only**, train để dự đoán **token tiếp theo** dựa trên các token trước đó.

- Token ≈ một mảnh chữ. Câu "Xin chào" có thể tách thành 3 token.
- Model nhận chuỗi token, sinh ra **phân phối xác suất** trên ~128.000 token có thể tiếp theo, rồi lấy mẫu (sample) ra 1.
- Lặp lại đến khi gặp token kết thúc `<|eot_id|>`.

Llama 3.2 3B có **3.21 tỷ tham số** (trọng số = các con số thực được học từ dữ liệu).

### 2.2. "Hiểu câu hỏi phức tạp" thực chất là gì?

Model **không hiểu** theo nghĩa con người. Nó học **mẫu thống kê** từ ~9 nghìn tỷ token Internet (Common Crawl, Wikipedia, sách, code...).

Nhờ training nhiều, model phát triển khả năng:
- Nhận ra cấu trúc câu hỏi.
- Liên kết khái niệm có cùng ngữ cảnh.
- Sinh văn bản trông rất "có lý".

Nhưng đây là **bắt chước thống kê**, không phải lý luận. Hệ quả:
- Model **bịa** (hallucinate) thông tin có vẻ đúng nhưng sai sự thật.
- Cách hỏi (prompt) ảnh hưởng rất lớn đến chất lượng đáp.

### 2.3. Pipeline trong ShopBot (RAG)

```
User: "Điện thoại Samsung tầm 8 triệu"
  ↓
[1] product_service: tìm trong MongoDB → ra 5 sản phẩm thật.
  ↓
[2] ai_service._build_context: nhồi sản phẩm + câu hỏi vào prompt.
  ↓
[3] llama-cpp-python: model sinh response dựa trên prompt.
  ↓
[4] Parse <PRODUCTS> JSON từ response.
  ↓
[5] Trả về frontend: {reply, products}
```

Đây là **RAG** (Retrieval-Augmented Generation): không yêu cầu model "nhớ" sản phẩm — mà đưa data thật vào prompt để model dùng. RAG là lý do **không cần fine-tune** vẫn có chatbot tốt.

### 2.4. System Prompt = "lập trình bằng tiếng Việt"

Trong `ai_service.py`, biến `SYSTEM_PROMPT` định nghĩa role + ràng buộc + format. Llama 3.2 Instruct được train để **tuân theo system prompt rất tốt** — đây là cách rẻ, nhanh, hiệu quả nhất.

### 2.5. Quantization Q4_K_M

Trọng số gốc lưu ở `float16` (16 bit/số). 3B params × 2 byte = ~6GB.

Quantization = giảm bit để nén:

| Mức      | Bits/param | Kích thước 3B | Mất chất lượng |
|----------|------------|---------------|----------------|
| F16      | 16         | 6 GB          | 0%             |
| Q8_0     | 8          | 3.2 GB        | <1%            |
| **Q4_K_M**| **~4.5** | **2 GB**      | **2-3%**       |
| Q2_K     | ~2.5       | 1.4 GB        | 10-15%         |

Q4_K_M là sweet spot cho CPU.

### 2.6. Tham số sinh

| Tham số          | Ý nghĩa                            | Giá trị code |
|------------------|------------------------------------|--------------|
| `temperature`    | 0 = deterministic, 1 = sáng tạo    | 0.7          |
| `top_p`          | Sampling chỉ trong p% cao nhất     | 0.9          |
| `repeat_penalty` | Phạt token đã xuất hiện            | 1.1          |
| `n_ctx`          | Số token tối đa giữ trong context  | 4096         |

---

## Phần 3 — Fine-tune QLoRA

### 3.1. CẢNH BÁO QUAN TRỌNG

**Fine-tune Llama trên CPU là KHÔNG khả thi**:

- Train 3B model đầy đủ cần ~40GB VRAM (chỉ A100 trở lên).
- QLoRA giảm xuống ~6-8GB VRAM, nhưng vẫn cần **GPU**.
- CPU sẽ mất hàng tuần cho 1 epoch — không thực tế.

**Giải pháp**: dùng **Google Colab Free** (T4 GPU 16GB miễn phí) hoặc **Kaggle** (P100/T4 miễn phí, 30 giờ/tuần).

Quy trình:
1. Train trên Colab/Kaggle (~30-60 phút).
2. Tải LoRA adapter về máy bạn (~30-100MB).
3. Merge với base model + convert GGUF (1 lần, trên Colab).
4. Tải file GGUF về máy bạn → chạy trên CPU.

### 3.2. QLoRA là gì?

**LoRA** (Low-Rank Adaptation): thay vì update toàn bộ trọng số (~3B số cho 3B model), LoRA **đóng băng model gốc** và chỉ thêm **các adapter ma trận nhỏ** vào các lớp attention. Sau đó chỉ train adapter.

- Số params phải train: chỉ ~1% (vài chục triệu thay vì 3 tỷ).
- VRAM giảm 80-90%.
- Output: file adapter ~30-100MB (có thể merge ngược vào model gốc).

**QLoRA** = LoRA + load base model ở **4-bit** (nén thêm). Cho phép train 3B model trên 6-8GB VRAM (T4 Colab dư sức).

### 3.3. Dataset trong dự án

Tôi đã tạo sẵn dataset mẫu tiếng Việt cho ShopBot:

- `finetune/data/shopbot_train.jsonl` — 20 mẫu train.
- `finetune/data/shopbot_eval.jsonl` — 5 mẫu eval.

Format: JSONL, mỗi dòng là 1 cặp `{instruction, output}`:

```json
{"instruction": "Laptop sinh viên dưới 15 triệu, học IT", "output": "Với nhu cầu code..."}
```

Dataset này nhỏ (chỉ để học) — fine-tune thật cần **vài nghìn mẫu** trở lên. Một số nguồn dataset Việt lớn hơn để mở rộng:

- `vilm/OpenOrca-Viet` — Q&A đa lĩnh vực.
- `bkai-foundation-models/vietnamese-llama2-instructions` — instructions Việt.
- Tự crawl FAQ + review từ Shopee/Tiki/Lazada (đọc ToS trước).
- Synthetic data: dùng Claude/GPT-4 sinh, người duyệt thủ công.

Trong dataset của tôi cũng có:
- Câu hỏi mua sắm bình thường (10+ mẫu chất lượng).
- Câu **ngoài chủ đề** (chính trị, hack, tâm lý) → dạy model **từ chối**.
- Câu **cảm ơn / chào** → dạy phản hồi tự nhiên.

→ Đây là cách dạy model tính cách + ranh giới.

### 3.4. Chạy fine-tune trên Google Colab

Bước 1: Mở https://colab.research.google.com → New Notebook.

Bước 2: Đổi runtime: `Runtime → Change runtime type → T4 GPU`.

Bước 3: Upload dự án (zip lên hoặc clone từ Git):

```python
# Cell 1: setup
!git clone https://github.com/USERNAME/Chatbot-Real.git
%cd Chatbot-Real
!pip install -r finetune/requirements-finetune.txt
```

Bước 4: Login Hugging Face để tải Llama (cần request access trên trang model trước):

```python
# Cell 2: HF auth (Llama là gated model)
from huggingface_hub import login
login(token="hf_xxxxx")  # Lấy token tại huggingface.co/settings/tokens
```

Bước 5: Chạy train:

```python
# Cell 3: train
!python -m finetune.train_lora
```

Đợi ~30-50 phút. Output ở `outputs/shopbot-lora/final/`.

Bước 6: Merge + export:

```python
# Cell 4: merge
!python -m finetune.merge_and_export
```

Bước 7: Convert sang GGUF (chạy 1 lần, theo hướng dẫn in ra ở cell 4).

Bước 8: Tải file `shopbot-3b-q4_k_m.gguf` về máy bạn.

### 3.5. Hyperparameter giải thích

```python
TrainingArguments(
    num_train_epochs=3,                # Lặp dataset 3 lần
    per_device_train_batch_size=2,     # Mỗi step xử lý 2 mẫu
    gradient_accumulation_steps=4,     # Gộp 4 step = batch hiệu quả 8
    learning_rate=2e-4,                # LoRA dùng LR cao hơn full FT
    lr_scheduler_type="cosine",        # LR giảm theo cos
    warmup_ratio=0.1,                  # 10% step đầu warm up LR
    optim="paged_adamw_8bit",          # optimizer 8-bit để tiết kiệm VRAM
    bf16=True,                         # bfloat16 (T4 hỗ trợ)
)

LoraConfig(
    r=16,                              # rank adapter (cao = học nhiều, dễ overfit)
    lora_alpha=32,                     # scaling = alpha/r
    target_modules=[                   # Các ma trận attention được thêm adapter
        "q_proj", "k_proj", "v_proj", "o_proj",
        "gate_proj", "up_proj", "down_proj",
    ],
    lora_dropout=0.05,
)
```

### 3.6. Kỳ vọng thực tế

Với dataset chỉ 20 mẫu:
- Model **không học được kiến thức mới** đáng kể.
- Có thể học **giọng văn / phong cách trả lời** (style transfer).
- Có thể overfit (model chỉ trả lời tốt cho các câu giống dataset).

Để đạt cải thiện thực sự, cần ≥ 1.000 mẫu chất lượng cao. Dataset nhỏ này chỉ phục vụ **mục đích học**: bạn thấy được pipeline đầy đủ, hiểu hyperparameter, biết model đầu ra trông như thế nào.

---

## Phần 4 — Đưa model fine-tune về máy chạy CPU

Sau khi có file `shopbot-3b-q4_k_m.gguf` (từ Colab):

```bash
# Đặt file vào thư mục models/
cp ~/Downloads/shopbot-3b-q4_k_m.gguf models/

# Cập nhật .env
LLAMACPP_MODEL_PATH=models/shopbot-3b-q4_k_m.gguf

# Chạy
cd backend && python app.py
```

So sánh trước/sau fine-tune bằng:

```bash
python -m finetune.compare_models
```

Script in response của 2 model (base + tuned) trên cùng câu hỏi để bạn đánh giá thủ công.

---

## Cheat sheet

```bash
# Local CPU
pip install -r requirements.txt
python -m finetune.download_model
cp .env.example .env  # rồi sửa
cd backend && python app.py

# Colab GPU (cho fine-tune)
!pip install -r finetune/requirements-finetune.txt
!python -m finetune.train_lora
!python -m finetune.merge_and_export
# Convert GGUF (xem hướng dẫn in ra trên cell merge)
```

## Đọc thêm

- LoRA paper: https://arxiv.org/abs/2106.09685
- QLoRA paper: https://arxiv.org/abs/2305.14314
- Llama 3 model card: https://huggingface.co/meta-llama/Llama-3.2-3B-Instruct
- llama.cpp: https://github.com/ggerganov/llama.cpp
- Unsloth (fine-tune nhanh hơn 2x): https://github.com/unslothai/unsloth
