# AI Learning Evaluation Agent (RAG)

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
Use LLM to extract structured knowledge points
Save results into a local knowledge base

#### RAG-based Question Generation
Retrieve knowledge points
Generate quiz questions automatically
Focus on key concepts

#### AI Answer Evaluation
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
LLM API (Mistral / OpenAI compatible)
RAG-based question generation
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
MISTRAL_API_KEY=your_api_key_here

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