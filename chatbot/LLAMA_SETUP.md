# Tích hợp Llama vào ShopBot AI

Tài liệu này gồm 3 phần:

1. **Cài đặt** — chọn 1 trong 3 cách (Ollama / llama-cpp / Transformers).
2. **Cách model hoạt động** — giải thích kỹ thuật, không chỉ "copy lệnh".
3. **Về dataset & fine-tune** — câu trả lời thẳng thắn cho câu hỏi của bạn.

---

## Phần 1 — Cài đặt

> Ghi chú: Meta không phát hành "Llama 2.0". Có Llama 2 (cũ) và Llama 3.x (mới hơn, mạnh hơn). Hướng dẫn dùng **Llama 3.1 8B Instruct** — bản đã được fine-tune để đối thoại, hợp với chatbot.

### Cách A — Ollama (KHUYÊN DÙNG)

Ưu điểm: 1 lệnh cài, tự dùng GPU nếu có, không cần config CUDA.

**Bước 1. Cài Ollama**

- Windows / macOS: tải installer tại https://ollama.com/download
- Linux:
  ```bash
  curl -fsSL https://ollama.com/install.sh | sh
  ```

Sau khi cài, Ollama chạy ở `http://localhost:11434` (như một service).

**Bước 2. Pull model**

```bash
# Bản 8B quantize Q4 (~4.7GB RAM, hợp đa số máy)
ollama pull llama3.1:8b-instruct-q4_K_M

# Nếu máy yếu (<8GB RAM), dùng bản 3B nhỏ hơn:
ollama pull llama3.2:3b-instruct-q4_K_M

# Nếu có GPU mạnh (>=24GB VRAM) và muốn chất lượng cao hơn:
ollama pull llama3.1:8b-instruct-q8_0
```

**Bước 3. Test model**

```bash
ollama run llama3.1:8b-instruct-q4_K_M
>>> Xin chào, bạn có thể nói tiếng Việt không?
```

Gõ `/bye` để thoát.

**Bước 4. Cấu hình `.env`**

```env
AI_BACKEND=ollama
OLLAMA_URL=http://localhost:11434
OLLAMA_MODEL=llama3.1:8b-instruct-q4_K_M
```

**Bước 5. Chạy backend ShopBot**

```bash
cd backend
python app.py
```

Nếu thấy log `AI backend: Ollama @ http://localhost:11434` → OK.

### Cách B — llama-cpp-python (nhúng vào Python)

Phù hợp khi bạn không muốn chạy service Ollama riêng.

```bash
# CPU only
pip install llama-cpp-python

# Với GPU NVIDIA (cài CUDA toolkit trước)
CMAKE_ARGS="-DGGML_CUDA=on" pip install llama-cpp-python

# Apple Silicon (M1/M2/M3) — Metal GPU
CMAKE_ARGS="-DGGML_METAL=on" pip install llama-cpp-python
```

Tải file model `.gguf` từ Hugging Face:

```bash
mkdir -p models
# Bản 8B Q4_K_M ~4.9GB
wget -O models/llama-3.1-8b-instruct-q4_k_m.gguf \
  https://huggingface.co/bartowski/Meta-Llama-3.1-8B-Instruct-GGUF/resolve/main/Meta-Llama-3.1-8B-Instruct-Q4_K_M.gguf
```

`.env`:
```env
AI_BACKEND=llamacpp
LLAMACPP_MODEL_PATH=models/llama-3.1-8b-instruct-q4_k_m.gguf
LLAMACPP_N_CTX=4096
LLAMACPP_N_THREADS=8
```

### Cách C — Hugging Face Transformers (cần GPU mạnh)

Yêu cầu: GPU NVIDIA ≥ 16GB VRAM (cho 8B fp16) hoặc 8GB+ với 4-bit quantization (bitsandbytes).

```bash
pip install transformers torch accelerate bitsandbytes

# Đăng nhập HF (Llama có gated access — phải request trên trang model)
huggingface-cli login
```

`.env`:
```env
AI_BACKEND=transformers
HF_MODEL_NAME=meta-llama/Meta-Llama-3.1-8B-Instruct
HF_DEVICE=auto
```

---

## Phần 2 — Cách model hoạt động

Đây là phần quan trọng để bạn không xem AI như "hộp đen".

### 2.1. Llama là gì?

**Llama** là một **mô hình ngôn ngữ lớn** (LLM — Large Language Model) do Meta phát hành công khai. Nó là một mạng neural kiểu **Transformer (decoder-only)**, được huấn luyện để dự đoán **token tiếp theo** dựa trên các token trước đó.

- "Token" ≈ một mảnh chữ (thường nhỏ hơn 1 từ tiếng Anh, ~3-4 ký tự). Câu "Xin chào" có thể được tách thành ~3 token.
- Model nhận chuỗi token đầu vào, sinh ra **phân phối xác suất** trên hàng chục nghìn token có thể đứng kế tiếp, sau đó chọn (lấy mẫu) 1 token.
- Lặp lại cho đến khi gặp token kết thúc (`<|eot_id|>`).

Với Llama 3.1 8B: "8B" = ~8 tỷ tham số (trọng số) — tức 8 tỷ con số thực được học từ dữ liệu để tạo nên khả năng ngôn ngữ.

### 2.2. "Đọc hiểu câu hỏi phức tạp" thực chất là gì?

Model **không "hiểu"** theo nghĩa con người. Nó học được các **mẫu thống kê** trong văn bản training:

- Các câu hỏi tiếng Việt thường có cấu trúc gì?
- Sau "tôi muốn mua điện thoại dưới 5 triệu" thường có gì hợp lý theo sau?
- Khi context có một danh sách JSON sản phẩm, response thường là...?

Vì training trên hàng nghìn tỷ token, model phát triển khả năng **bắt chước rất giống "đọc hiểu"**. Nhưng đây là **bắt chước thống kê**, không phải lý luận. Hệ quả:

- Model đôi khi **bịa** (hallucinate) thông tin có vẻ hợp lý nhưng sai.
- Cách hỏi (prompt) ảnh hưởng rất lớn đến chất lượng câu trả lời.

### 2.3. Pipeline trong dự án của bạn

Khi user gõ "*Tìm điện thoại Samsung tầm 8 triệu*", luồng xử lý là:

```
[1] User input
    ↓
[2] validators.py → lọc nội dung không phù hợp
    ↓
[3] product_service.py → trích category="dien-thoai", price_max=8000000
                          → query MongoDB tìm 5 sản phẩm phù hợp
    ↓
[4] ai_service._build_context() → ghép thành prompt:
       """
       === SẢN PHẨM TÌM ĐƯỢC ===
       [SP001] Samsung Galaxy A54 5G ...
       [SP002] Samsung Galaxy M14 ...
       ...
       Câu hỏi của người dùng: Tìm điện thoại Samsung tầm 8 triệu
       """
    ↓
[5] Gửi đến Llama (Ollama HTTP / llama-cpp / HF) cùng SYSTEM_PROMPT
    ↓
[6] Llama sinh text trả lời + thẻ <PRODUCTS>[...]</PRODUCTS>
    ↓
[7] _parse_ai_response() tách JSON khỏi text
    ↓
[8] Trả về frontend: {reply, products}
```

Đây là kiến trúc **RAG** (Retrieval-Augmented Generation):

- **Retrieval**: lấy sản phẩm thật từ MongoDB (bước 3).
- **Augmented**: nhồi data vào prompt (bước 4).
- **Generation**: Llama sinh phản hồi dựa trên data thật đó (bước 5-6).

RAG giúp Llama **không bịa** sản phẩm — vì nó đang được "nhắc bài" bằng data thật.

### 2.4. Vai trò của System Prompt

Trong `ai_service.py`, biến `SYSTEM_PROMPT` định nghĩa **vai trò + ràng buộc + format đầu ra** của model. Đây là kỹ thuật **prompt engineering** — bạn không train lại model, mà "lập trình" bằng tiếng Việt thông qua hướng dẫn rõ ràng.

Ví dụ ràng buộc trong code:

```
- LUÔN trả lời bằng tiếng Việt.
- Chỉ thảo luận về mua sắm, sản phẩm.
- KHÔNG bịa thông tin.
- Khi gợi ý sản phẩm, kết thúc bằng <PRODUCTS>[...]</PRODUCTS>
```

Llama 3.1 Instruct được fine-tune để **tuân theo system prompt** rất tốt — nên đây là cách nhanh nhất, rẻ nhất, hiệu quả nhất để "dạy" model hành xử đúng cho dự án của bạn.

### 2.5. Các tham số sinh

Trong code có vài tham số quan trọng khi gọi model:

| Tham số          | Ý nghĩa                                                              | Giá trị dùng |
|------------------|----------------------------------------------------------------------|--------------|
| `temperature`    | Độ ngẫu nhiên. 0 = deterministic, 1 = sáng tạo. Tư vấn nên 0.6-0.8.  | 0.7          |
| `top_p`          | Sampling chỉ trong p% xác suất cao nhất. Cùng tác dụng giảm nhiễu.   | 0.9          |
| `repeat_penalty` | Phạt token đã xuất hiện → giảm lặp.                                  | 1.1          |
| `num_predict`    | Số token tối đa được sinh.                                           | 512          |

### 2.6. Quantization (Q4_K_M là gì?)

Llama gốc lưu trọng số ở `float16` (16 bit / số). 8B params × 2 byte = ~16GB.

**Quantization** = giảm bit/số để nén model:

| Mức      | Bits/param | Kích thước 8B | Chất lượng                    |
|----------|------------|----------------|--------------------------------|
| FP16     | 16         | ~16 GB         | Gốc                            |
| Q8_0     | 8          | ~8.5 GB        | Gần như không mất chất lượng   |
| Q4_K_M   | ~4.5       | ~4.9 GB        | Mất ~2-3%, chạy nhanh hơn      |
| Q2_K     | ~2.5       | ~3.0 GB        | Mất khá nhiều, không khuyến cáo |

`Q4_K_M` là **sweet spot** — đa số người dùng chọn.

---

## Phần 3 — Về dataset & fine-tune

Trong câu hỏi của bạn có ý "*sử dụng dataset gì*". Tôi muốn nói thẳng vì đây là phần dễ hiểu lầm:

### 3.1. Llama đã được train trên dataset gì?

Meta không công bố chi tiết, nhưng theo Llama 3 paper:

- **~15 nghìn tỷ token** trên Internet.
- Bao gồm: web text (Common Crawl), Wikipedia, sách, code (GitHub), tài liệu công khai.
- Đa ngôn ngữ — bao gồm tiếng Việt, dù phần lớn là tiếng Anh.
- Sau pre-training, có giai đoạn **instruction tuning** (SFT) + **RLHF** trên dataset hội thoại do Meta + cộng đồng tạo, để biến Base model thành Instruct model biết "trò chuyện".

→ **Bạn không cần làm lại bước này**. Khi bạn `ollama pull llama3.1:8b-instruct`, bạn nhận được model đã hoàn tất tất cả các bước trên.

### 3.2. Bạn CÓ CẦN fine-tune cho dự án này không?

**Câu trả lời ngắn: Không.**

Dự án ShopBot có 2 yêu cầu chính:
1. **Hiểu câu hỏi tiếng Việt phức tạp** → Llama 3.1 8B Instruct đã làm tốt sẵn.
2. **Trả lời theo format ShopBot** → Giải quyết bằng `SYSTEM_PROMPT` + RAG.

Fine-tune chỉ cần thiết khi:
- Bạn có **kiến thức rất chuyên biệt** model chưa biết (luật pháp một quốc gia, jargon nội bộ công ty).
- Bạn cần **format đầu ra cứng nhắc** mà prompt không kiểm soát nổi (rất hiếm với model 8B+).
- Bạn cần **giảm chi phí inference** bằng model nhỏ hơn (1B-3B) qua distillation.

Với e-commerce assistant, cả 3 trường hợp trên đều không áp dụng.

### 3.3. Nếu vẫn muốn fine-tune (cho mục đích học)

Đây là ý tưởng tổng quan, không khuyến nghị làm trong dự án thực tế của bạn:

**Dataset cần:** ~1,000-5,000 cặp (instruction, response) tiếng Việt liên quan mua sắm. Format JSONL:

```jsonl
{"instruction": "Tôi muốn mua điện thoại dưới 5 triệu cho bố", "input": "", "output": "Với ngân sách 5 triệu cho người lớn tuổi, tôi gợi ý..."}
{"instruction": "So sánh iPhone 15 và Samsung S24", "input": "", "output": "Hai dòng này có ưu điểm khác nhau..."}
```

**Nguồn dataset Việt có thể tham khảo:**
- `vilm/OpenOrca-Viet` (general Q&A)
- `bkai-foundation-models/vietnamese-llama2-instructions` (instruction Vietnamese)
- Tự crawl FAQ + review từ Shopee/Tiki/Lazada (cẩn thận điều khoản sử dụng).
- Tự sinh bằng Claude/GPT-4 rồi review thủ công (synthetic data).

**Kỹ thuật fine-tune phổ biến: LoRA / QLoRA**

Thay vì update toàn bộ 8B params (tốn ~80GB VRAM), LoRA chỉ train một số ma trận nhỏ "thêm vào" (adapter) — chỉ cần **~12-16GB VRAM**.

Pipeline:
1. Cài `peft`, `trl`, `bitsandbytes`, `transformers`, `accelerate`.
2. Load model 4-bit + LoRA adapter (rank 16-64).
3. Format dataset theo chat template của Llama 3.
4. Train 2-3 epoch, batch size nhỏ, LR ~2e-4.
5. Merge adapter vào model gốc, export sang GGUF cho Ollama.

Tham khảo: https://github.com/huggingface/peft hoặc Unsloth (faster LoRA).

**Cảnh báo:** Fine-tune sai dễ làm model **tệ đi** so với base — quên kiến thức cũ (catastrophic forgetting), hoặc overfit lặp lại pattern dataset. Luôn benchmark trước/sau.

### 3.4. Khuyến nghị thực tế cho bạn

Với mục tiêu "AI đọc hiểu câu hỏi phức tạp + phản hồi như người":

1. **Bắt đầu**: Ollama + Llama 3.1 8B Instruct + RAG (đã có sẵn trong code).
2. **Cải thiện prompt**: thêm few-shot examples vào `SYSTEM_PROMPT` cho các case khó.
3. **Mở rộng database**: thêm sản phẩm + mô tả chi tiết → RAG mạnh hơn.
4. **Đo lường**: tạo bộ ~30 câu hỏi test, ghi lại kết quả, so sánh khi đổi config.

Khi nào prompt + RAG thực sự không đáp ứng được, lúc đó mới cân nhắc fine-tune.

---

## Phụ lục: Câu lệnh nhanh

```bash
# Cài đặt từ đầu
pip install -r requirements.txt
curl -fsSL https://ollama.com/install.sh | sh   # Linux
ollama pull llama3.1:8b-instruct-q4_K_M

# Tạo .env
cat > .env <<EOF
MONGO_URI=mongodb://localhost:27017/ecommerce_chatbot
AI_BACKEND=ollama
OLLAMA_MODEL=llama3.1:8b-instruct-q4_K_M
SECRET_KEY=$(python -c "import secrets;print(secrets.token_hex(32))")
JWT_SECRET=$(python -c "import secrets;print(secrets.token_hex(32))")
EOF

# Chạy
cd backend && python app.py
```

Mở `http://localhost:5000`, đăng ký, chat thử "*Tìm laptop sinh viên dưới 15 triệu, ưu tiên pin lâu*" — bạn sẽ thấy Llama trả lời tự nhiên dựa trên sản phẩm thật trong database.
