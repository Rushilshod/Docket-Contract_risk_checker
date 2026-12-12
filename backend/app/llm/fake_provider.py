"""Deterministic test provider; never calls an external service."""
from app.llm.provider import LLMProvider


class FakeProvider(LLMProvider):
    def __init__(self, response: str = "This finding matters for the affected party. Ask for a specific negotiated change."):
        self.response = response

    def generate_text(self, prompt: str, *, system_prompt: str | None = None) -> str | None:
        return self.response
