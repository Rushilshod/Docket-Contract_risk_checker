"""Gemini provider adapter for the Docket LLM provider interface."""
from app.llm.provider import LLMProvider
from app.llm.gemini_client import generate_text


class GeminiProvider(LLMProvider):
    def generate_text(self, prompt: str, *, system_prompt: str | None = None) -> str | None:
        return generate_text(prompt, system_prompt=system_prompt)
