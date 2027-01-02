from typing import Dict, Any
from orchestration.agents import ResearchAgent, AnalysisAgent, WritingAgent
from orchestration.research_graph import build_graph, execute_graph
from tools.llm_client import LLMClient
from rich.console import Console

class ResearchPipeline:
    def __init__(self, provider: str = "openai"):
        self.llm = LLMClient(provider=provider)
        self.researcher = ResearchAgent(self.llm)
        self.analyzer = AnalysisAgent(self.llm)
        self.writer = WritingAgent(self.llm)
        self.graph = build_graph(self.researcher, self.analyzer, self.writer, Console().print)

    def execute(self, topic: str, source_context: str = None) -> Dict[str, Any]:
        return execute_graph(self.graph, topic, source_context)
