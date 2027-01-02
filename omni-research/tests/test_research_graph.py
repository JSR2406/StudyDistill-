"""Actual LangGraph and LangChain runnable execution with offline fake specialists."""
import unittest
from orchestration.research_graph import build_graph, execute_graph
from orchestration.source_retrieval import retrieve_context

class FakeStage:
    def __init__(self, output, fail=False):
        self.output=output;self.calls=[];self.fail=fail
    def run(self,*args):
        self.calls.append(args)
        if self.fail: raise ValueError("invalid response")
        return self.output

class GraphContracts(unittest.TestCase):
    def setUp(self):
        self.research=FakeStage("research")
        self.analysis=FakeStage({"themes":["t"]*5,"insights":["i"]*5})
        self.writer=FakeStage("report")
        self.graph=build_graph(self.research,self.analysis,self.writer)

    def test_source_selective_real_graph(self):
        state=execute_graph(self.graph,"solar capacity","[PDF page 1]\nMarine wildlife.\n[PDF page 2]\nSolar capacity 4 MW.")
        self.assertEqual(state["status"],"source_selected")
        self.assertEqual(state["evidence_count"],1)
        self.assertEqual(state["report"],"report")
        self.assertIn("PDF page 2",self.research.calls[0][1])
        self.assertNotIn("Marine wildlife",self.research.calls[0][1])
        self.assertNotIn("source_context",state)
        self.assertEqual(len(self.writer.calls),1)

    def test_no_evidence_stops_before_provider(self):
        state=execute_graph(self.graph,"solar capacity","[PDF page 1]\nMarine wildlife.")
        self.assertEqual(state["status"],"insufficient_evidence")
        self.assertNotIn("report",state)
        self.assertEqual(self.research.calls,[])

    def test_unsourced_mode_is_explicit(self):
        state=execute_graph(self.graph,"solar capacity")
        self.assertEqual(state["status"],"model_synthesis_only")
        self.assertIsNone(self.research.calls[0][1])

    def test_bad_analysis_stops_writer(self):
        graph=build_graph(self.research,FakeStage(None,fail=True),self.writer)
        with self.assertRaises(ValueError): execute_graph(graph,"solar capacity")
        self.assertEqual(self.writer.calls,[])

    def test_labeled_lexical_cases(self):
        src="[PDF page 1]\nMarine wildlife.\n[PDF page 2]\nSolar capacity 4 MW.\n[PDF page 3]\nWind turbine rotor blades."
        for q,expected in (("solar capacity","PDF page 2"),("wind rotor","PDF page 3"),("marine wildlife","PDF page 1")):
            with self.subTest(q=q):
                self.assertTrue(retrieve_context(q,src)[0].startswith("["+expected))
        self.assertEqual(retrieve_context("unrelated archaeology",src),[])
        self.assertEqual(len(retrieve_context("summarize this document",src)),3)

if __name__=="__main__":
    unittest.main()
