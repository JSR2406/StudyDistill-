import unittest
from unittest.mock import MagicMock, patch
from orchestration.pipeline import ResearchPipeline
from orchestration.agents import ResearchAgent, AnalysisAgent, WritingAgent
from tools.llm_client import LLMClient
import os
import shutil

class TestResearchAssistant(unittest.TestCase):
    def setUp(self):
        self.test_output_dir = "test_output"
        if os.path.exists(self.test_output_dir):
            shutil.rmtree(self.test_output_dir)
        os.makedirs(self.test_output_dir)

    def tearDown(self):
        if os.path.exists(self.test_output_dir):
            shutil.rmtree(self.test_output_dir)

    @patch('orchestration.pipeline.LLMClient')
    def test_pipeline_execution(self, MockLLM):
        # Setup mock responses
        mock_llm = MockLLM.return_value
        mock_llm.call_with_retry.side_effect = [
            "Mock Research Data",  # Research phase
            '{"themes": ["Theme 1", "Theme 2"], "insights": ["Insight 1", "Insight 2"]}', # Analysis phase (JSON)
            "Mock Polished Report" # Writing phase
        ]
        
        pipeline = ResearchPipeline(provider="openai")
        results = pipeline.execute("Quantum Computing", "SOURCE: Example\n\nSOURCE CONTENT:\nQubit context")
        
        self.assertEqual(results['topic'], "Quantum Computing")
        self.assertEqual(results['research'], "Mock Research Data")
        self.assertIsInstance(results['analysis'], dict)
        self.assertEqual(results['analysis']['themes'][0], "Theme 1")
        self.assertEqual(results['report'], "Mock Polished Report")
        research_prompt = mock_llm.call_with_retry.call_args_list[0].args[0]
        self.assertIn("Qubit context", research_prompt)

    def test_pdf_generation(self):
        from tools.pdf_gen import generate_pdf
        path = generate_pdf("Test Topic", "This is a test report content.", "test.pdf", self.test_output_dir)
        self.assertTrue(os.path.exists(path))

    def test_docx_generation(self):
        from tools.docx_gen import generate_docx
        path = generate_docx("Test Topic", "This is a test report content.", "test.docx", self.test_output_dir)
        self.assertTrue(os.path.exists(path))

    def test_json_export(self):
        from tools.file_utils import save_json
        data = {"test": "data"}
        path = save_json(data, "test.json", self.test_output_dir)
        self.assertTrue(os.path.exists(path))

if __name__ == '__main__':
    unittest.main()
