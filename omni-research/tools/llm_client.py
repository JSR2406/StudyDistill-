import os
import time
from typing import List, Dict, Any, Optional
from openai import OpenAI
from dotenv import load_dotenv
from tools.file_utils import get_logger

load_dotenv()
logger = get_logger("LLMClient")

class LLMClient:
    def __init__(self, provider: Optional[str] = None):
        self.provider = provider or os.getenv("DEFAULT_PROVIDER", "openrouter")
        self._setup_clients()

    def _setup_clients(self):
        logger.info(f"Initializing {self.provider} client...")
        # OpenAI Setup
        if self.provider == "openai":
            self.client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))
        elif self.provider == "openrouter":
            self.client = OpenAI(
                base_url="https://openrouter.ai/api/v1",
                api_key=os.getenv("OPENROUTER_API_KEY")
            )
        elif self.provider == "gemini":
            import google.generativeai as genai
            genai.configure(api_key=os.getenv("GEMINI_API_KEY"))
            self.model = genai.GenerativeModel('gemini-1.5-pro')
        elif self.provider == "mistral":
            try:
                from mistralai.client import MistralClient
                self.client = MistralClient(api_key=os.getenv("MISTRAL_API_KEY"))
            except ImportError:
                from mistralai import Mistral
                self.client = Mistral(api_key=os.getenv("MISTRAL_API_KEY"))

    def generate(self, prompt: str, system_prompt: str = "You are a helpful research assistant.", model: Optional[str] = None) -> str:
        logger.info(f"Generating content with {self.provider}...")
        try:
            if self.provider == "openai" or self.provider == "openrouter":
                if self.provider == "openrouter":
                    selected_model = model or os.getenv("OPENROUTER_MODEL", "google/gemini-2.0-flash-001")
                else:
                    selected_model = model or os.getenv("DEFAULT_MODEL", "gpt-4o")
                
                response = self.client.chat.completions.create(
                    model=selected_model,
                    messages=[
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": prompt}
                    ]
                )
                return response.choices[0].message.content

            elif self.provider == "gemini":
                response = self.model.generate_content(f"{system_prompt}\n\n{prompt}")
                if not response.text:
                    raise ValueError("Gemini returned empty response")
                return response.text

            elif self.provider == "mistral":
                try:
                    from mistralai.models.chat_completion import ChatMessage
                    messages = [
                        ChatMessage(role="system", content=system_prompt),
                        ChatMessage(role="user", content=prompt)
                    ]
                    chat_response = self.client.chat(
                        model=model or "mistral-large-latest",
                        messages=messages,
                    )
                except ImportError:
                    from mistralai.models import UserMessage, SystemMessage
                    messages = [
                        SystemMessage(content=system_prompt),
                        UserMessage(content=prompt)
                    ]
                    chat_response = self.client.chat.complete(
                        model=model or "mistral-large-latest",
                        messages=messages,
                    )
                return chat_response.choices[0].message.content
        except Exception as e:
            logger.error(f"Error during {self.provider} generation: {e}")
            raise e

    def call_with_retry(self, prompt: str, system_prompt: str = "", retries: int = 3, delay: int = 2) -> str:
        for i in range(retries):
            try:
                return self.generate(prompt, system_prompt)
            except Exception as e:
                if i == retries - 1:
                    raise e
                time.sleep(delay * (i + 1))
