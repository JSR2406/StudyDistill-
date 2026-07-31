# 🔍 OmniResearch AI

A modular, multi-agent research assistant that automates the generation of structured reports from complex research topics.

## 🧠 Core Features
- **Modular Multi-Agent Architecture**: Uses specialized agents for Research, Analysis, and Writing.
- **LLM-Agnostic**: Supports OpenAI, Gemini, and Mistral out of the box.
- **Rich CLI**: Real-time progress tracking with a premium CLI interface.
- **Multi-Format Export**: Generates reports in PDF, DOCX, and JSON.
- **Pipeline Orchestration**: Robust management of agent transitions with error handling.

## ⚙️ Tech Stack
- **Language**: Python
- **Orchestration**: Custom Agent Pipeline
- **CLI**: Rich, Click
- **LLMs**: OpenAI (via openai-python), Gemini (via google-generativeai), Mistral (via mistralai)
- **Document Generation**: ReportLab (PDF), python-docx (DOCX)

## 🚀 Getting Started

### 1. Configure Environment
Copy `.env.example` to `.env` and add your API keys:
```bash
cp .env.example .env
```

### 2. Run Research
Use the included `run.bat` (Windows) or execute directly:
```bash
# Windows
run.bat "Impact of Quantum Computing on Cybersecurity"

# Manual
python main.py "Current Trends in Renewable Energy" --provider gemini
```

## 📂 Project Structure
- `main.py`: Entry point and CLI logic.
- `orchestration/`: Agent definitions and pipeline logic.
- `tools/`: LLM clients, PDF/DOCX generation, and file utilities.
- `output/`: Generated reports and raw research data.

---
Built with ❤️ by OmniResearch AI
