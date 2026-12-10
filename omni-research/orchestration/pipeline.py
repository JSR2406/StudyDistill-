from typing import Dict, Any
from orchestration.agents import ResearchAgent, AnalysisAgent, WritingAgent
from tools.llm_client import LLMClient
from rich.progress import Progress, SpinnerColumn, TextColumn

class ResearchPipeline:
    def __init__(self, provider: str = "openai"):
        self.llm = LLMClient(provider=provider)
        self.researcher = ResearchAgent(self.llm)
        self.analyzer = AnalysisAgent(self.llm)
        self.writer = WritingAgent(self.llm)

    def execute(self, topic: str, source_context: str = None) -> Dict[str, Any]:
        results = {"topic": topic}
        
        with Progress(
            SpinnerColumn(),
            TextColumn("[progress.description]{task.description}"),
            transient=True,
        ) as progress:
            
            # Step 1: Research
            progress.add_task(description="[cyan]Phase 1: Researching topic...[/cyan]", total=None)
            research_data = self.researcher.run(topic, source_context)
            results["research"] = research_data
            
            # Step 2: Analysis
            progress.add_task(description="[magenta]Phase 2: Analyzing insights...[/magenta]", total=None)
            analysis_data = self.analyzer.run(research_data)
            results["analysis"] = analysis_data
            
            # Step 3: Writing
            progress.add_task(description="[green]Phase 3: Generating polished report...[/green]", total=None)
            report = self.writer.run(analysis_data)
            results["report"] = report

        return results
