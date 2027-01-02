"""Typed, source-selective LangGraph orchestration; provider adapters remain explicit."""
from typing import Any, Callable
from typing_extensions import TypedDict
from langgraph.graph import StateGraph, START, END
from langchain_core.runnables import RunnableLambda
from langsmith import tracing_context
from .source_retrieval import retrieve_context

class State(TypedDict, total=False):
    topic: str
    source_context: str | None
    selected_context: str | None
    evidence_count: int
    research: str
    analysis: dict[str, Any]
    report: str
    status: str

def build_graph(researcher, analyzer, writer, progress: Callable[[str], None] = lambda _: None):
    def retrieve(state: State):
        source = state.get("source_context")
        if not source:
            return {"selected_context": None, "evidence_count": 0, "status": "model_synthesis_only"}
        evidence = retrieve_context(state["topic"], source)
        if not evidence:
            return {"selected_context": None, "evidence_count": 0, "status": "insufficient_evidence"}
        return {"selected_context": "\n\n".join(evidence), "evidence_count": len(evidence), "status": "source_selected"}
    def research(state: State):
        progress("Phase 1: Researching topic...")
        result = researcher.run(state["topic"], state.get("selected_context"))
        if not isinstance(result, str) or not result.strip():
            raise ValueError("Research output unavailable")
        return {"research": result}
    def analyze(state: State):
        progress("Phase 2: Analyzing insights...")
        return {"analysis": analyzer.run(state["research"])}
    def write(state: State):
        progress("Phase 3: Generating report...")
        result = writer.run(state["analysis"])
        if not isinstance(result, str) or not result.strip():
            raise ValueError("Report unavailable")
        return {"report": result}
    builder = StateGraph(State)
    for name, action in (("retrieve", retrieve), ("research", research), ("analyze", analyze), ("write", write)):
        builder.add_node(name, RunnableLambda(action))
    builder.add_edge(START, "retrieve")
    builder.add_conditional_edges("retrieve", lambda s: "stop" if s["status"]=="insufficient_evidence" else "continue",
                                  {"stop": END, "continue": "research"})
    builder.add_edge("research", "analyze")
    builder.add_edge("analyze", "write")
    builder.add_edge("write", END)
    return builder.compile()

def execute_graph(graph, topic, source_context=None):
    # Uploaded text and model responses are not sent to an external tracer.
    with tracing_context(enabled=False):
        state = graph.invoke({"topic": topic, "source_context": source_context})
    return {key: state[key] for key in ("topic", "status", "evidence_count", "research", "analysis", "report") if key in state}
