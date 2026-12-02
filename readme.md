# ReCall · 知识点卡册

从学习资料提取知识点，按原文出题，把错题关联到已有知识卡，集中复习仍未掌握的概念。

## 启动当前网页版

安装 Node.js 22.12 或更高版本，在仓库根目录执行：

~~~sh
cd web
npm ci
npm run dev -- --ip 127.0.0.1 --port 8787
~~~

打开 http://127.0.0.1:8787 。手动制卡、翻卡和固定示例无需 API Key。真实 AI 模式使用访客自己的 OpenAI API Key。本机浏览器保存卡册，公网版使用页面内存。运行测试：在 web 目录执行 npm test。

[产品规则、AI 评分及部署说明](web/README.md)

## 历史版本（Python / Streamlit）

下文记录旧原型，仅供维护旧版时参考。

### AI Learning Evaluation Agent (RAG)

本机知识卡册与网页版共用前端。见 [本机启动及存储说明](web/README.md)。

The [Recall web implementation](web/README.md) documents the BM25 and evidence-based grading workflow. This top-level guide covers the earlier Python/Streamlit implementation.

An AI-powered learning assistant that helps users test their understanding of study materials through active recall.

Users upload study materials, the system automatically extracts knowledge points using LLM + RAG, generates quiz questions, evaluates answers, and produces a personalized learning report.

### Demo Workflow

1. Upload study material (PDF / TXT)
2. AI extracts structured knowledge points
3. System generates quiz questions
4. User answers questions through recall
5. AI evaluates answers and gives feedback
6. System generates a learning report and tracks progress

### Key Features

#### Knowledge Extraction
Parse PDF/TXT files
Use GPT to extract structured knowledge points
Save results into a local knowledge base

#### Knowledge-grounded Question Selection
Retrieve knowledge points
Generate quiz questions automatically
Focus on key concepts

#### Rule-based Answer Evaluation
Compare user answer with standard answer
Score answers (0-10)
Detect missing information
Provide feedback

#### Learning Report
Show average score
Display per-question score distribution
Highlight weak knowledge points
Show answer vs standard answer comparison

#### Study Progress Tracking
Save session results
Show historical progress chart

### Tech Stack
Python
Streamlit (Web UI)
OpenAI Responses API (configurable GPT model)
Knowledge-grounded question selection
Pandas (data analysis)

### Project Structure
app.py
modules/
    file_parser.py
    knowledge_builder.py
    question_generator.py
    answer_grader.py
    study_logger.py
data/
docs/

### How to Run

Install dependencies:
pip install -r requirements.txt

Create environment file:
cp .env.example .env

Add your API key:
OPENAI_API_KEY=your_api_key_here
OPENAI_MODEL=gpt-4.1-mini

Run the app:
streamlit run app.py

Open browser:
http://localhost:8501

### Example Use Cases
Students preparing for exams
Knowledge review after reading textbooks
Self-testing for professional certification
Active recall learning practice

### Future Improvements
Vector database for knowledge retrieval
Adaptive difficulty question generation
Multi-document knowledge base
Learning analytics dashboard
## Deployment and current implementation

Python 3.11+ recommended. On Streamlit Community Cloud, select this repository, branch and pp.py as the entrypoint, then add OPENAI_API_KEY and optional OPENAI_MODEL in Settings > Secrets. Never commit actual credentials. The app can open without credentials; extraction requires a valid API key, model access, and API credit.

The default model is gpt-4.1-mini and can be changed through configuration. Knowledge extraction uses the OpenAI Responses API. Questions currently use importance-based sampling and templates, not vector search or LLM question generation. Grading uses local character matching and a small synonym dictionary; it is a self-study heuristic, not a validated semantic assessment. Vector retrieval remains future work.

Uploaded material is sent to OpenAI for extraction with store=False. Knowledge and history are isolated in Streamlit session state; they are not durable across refreshes or server restarts. Upload text-based PDF or UTF-8 TXT, up to 80,000 extracted characters. Scanned PDF requires OCR first.

Troubleshooting: if the URL itself is unavailable, inspect the app status and deployment logs in Streamlit Cloud. An absent MISTRAL_API_KEY crashed the original app during import; the migration removes that startup dependency. Authentication, quota, model permission, and network errors still need verification with the configured account.

Run checks: python -m unittest discover -s tests -v. Tests mock the OpenAI response; they do not prove live API connectivity.
