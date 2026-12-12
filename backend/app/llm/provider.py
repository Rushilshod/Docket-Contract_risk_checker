"""Small provider interface for LLM-backed report text. Scoring remains deterministic."""
from abc import ABC, abstractmethod


class LLMProvider(ABC):
    @abstractmethod
    def generate_text(self, prompt: str, *, system_prompt: str | None = None) -> str | None:
        raise NotImplementedError
