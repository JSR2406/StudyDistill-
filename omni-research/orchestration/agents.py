from abc import ABC, abstractmethod
from typing import Any, Dict
from tools.llm_client import LLMClient

class BaseAgent(ABC):
    def __init__(self, llm_client: LLMClient):
        self.llm = llm_client

    @abstractmethod
    def run(self, input_data: Any) -> Any:
        pass

class ResearchAgent(BaseAgent):
    def run(self, topic: str, source_context: str = None) -> str:
        system_prompt = "You are an expert Research Agent. Your goal is to gather comprehensive, structured insights about a topic."
        context_section = ""
        if source_context:
            context_section = (
                "\n\nUse the following extracted source context as primary evidence. "
                "Do not invent details that are not supported by it, but you may use your knowledge "
                "to explain or connect the source details.\n\n"
                f"{source_context}"
            )
        prompt = (
            f"Conduct a detailed research on the following topic: {topic}. "
            "Provide a structured outline of key facts, history, current trends, and significant data points."
            f"{context_section}"
        )
        return self.llm.call_with_retry(prompt, system_prompt)

class AnalysisAgent(BaseAgent):
    def run(self, research_data: str) -> Dict[str, Any]:
        system_prompt = "You are an Analytical Specialist. Your goal is to extract key themes, insights, and critical conclusions in JSON format."
        prompt = (
            "Analyze the following research data and extract exactly 5 key themes and 5 critical insights.\n"
            "Return the result as a raw JSON object with the following keys: 'themes' (list of strings) and 'insights' (list of strings).\n"
            "Do not include any other text in your response.\n\n"
            f"Data: {research_data}"
        )
        response = self.llm.call_with_retry(prompt, system_prompt)
        try:
            # Basic cleanup in case of markdown blocks
            clean_response = response.strip().replace("```json", "").replace("```", "").strip()
            import json
            return json.loads(clean_response)
        except Exception:
            # Fallback if JSON parsing fails
            return {"themes": ["Analysis error"], "insights": [response]}

class WritingAgent(BaseAgent):
    def run(self, analysis_results: Dict[str, Any]) -> str:
        system_prompt = "You are a Professional Technical Writer. Your goal is to generate a polished, executive-level report."
        themes = "\n- ".join(analysis_results.get("themes", []))
        insights = "\n- ".join(analysis_results.get("insights", []))
        
        prompt = (
            "Based on the following analysis results, write a polished, professional report. "
            "Include an Executive Summary, Key Themes section, Critical Insights section, and a Conclusion.\n\n"
            "Key Themes:\n" + themes + "\n\n"
            "Critical Insights:\n" + insights
        )
        return self.llm.call_with_retry(prompt, system_prompt)
