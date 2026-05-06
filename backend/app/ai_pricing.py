"""
AI Model Pricing Configuration
================================
This file is the single source of truth for OpenAI model pricing used to
compute per-request cost estimates stored in ai_usage_log.

ADMIN NOTE
----------
Update these values whenever OpenAI changes pricing.
Prices are in USD per token. Check https://platform.openai.com/docs/pricing
for the latest rates before updating.

Future: these constants will be surfaced as editable rows in the admin panel
(stored in a config table); for now, updating this file and redeploying
is the change process.

Last verified: 2025-03-28
"""

from dataclasses import dataclass
from enum import Enum


class AIModel(str, Enum):
    """Enum of models currently used by the AI service."""
    GPT4O_MINI_TRANSCRIBE = "gpt-4o-mini-transcribe"
    GPT4O_MINI = "gpt-4o-mini"


@dataclass(frozen=True)
class ModelPricing:
    """Per-token prices in USD.

    For audio transcription models, only `input_usd_per_token` applies
    (audio tokens). For chat completion models, both input and output apply.
    """
    model: AIModel
    input_usd_per_token: float   # $/token for input  (audio tokens or prompt tokens)
    output_usd_per_token: float  # $/token for output (chat completion tokens)
    notes: str = ""


# ── Pricing table ─────────────────────────────────────────────────────────────
#
# gpt-4o-mini-transcribe
#   Audio input:  $3.00 / 1 000 000 audio tokens
#   ~1 audio token ≈ 0.1 s of audio  →  1 min ≈ 600 tokens ≈ $0.0018
#
# gpt-4o-mini
#   Text input:   $0.15  / 1 000 000 tokens
#   Text output:  $0.60  / 1 000 000 tokens
#
PRICING: dict[AIModel, ModelPricing] = {
    AIModel.GPT4O_MINI_TRANSCRIBE: ModelPricing(
        model=AIModel.GPT4O_MINI_TRANSCRIBE,
        input_usd_per_token=3.00 / 1_000_000,
        output_usd_per_token=0.0,               # no separate output charge for transcription
        notes="Audio input only. $3.00/1M audio tokens. ~1 token = 0.1 s.",
    ),
    AIModel.GPT4O_MINI: ModelPricing(
        model=AIModel.GPT4O_MINI,
        input_usd_per_token=0.15 / 1_000_000,
        output_usd_per_token=0.60 / 1_000_000,
        notes="Chat completion. $0.15/1M input, $0.60/1M output.",
    ),
}


def calculate_cost(model: AIModel, input_tokens: int, output_tokens: int) -> float:
    """Return estimated cost in USD for a single API call.

    Args:
        model: The AI model used.
        input_tokens: Number of input tokens (audio tokens for transcription,
                      prompt tokens for chat completion).
        output_tokens: Number of output tokens (0 for transcription).

    Returns:
        Estimated cost in USD, rounded to 8 decimal places.
    """
    pricing = PRICING.get(model)
    if pricing is None:
        return 0.0
    cost = (input_tokens * pricing.input_usd_per_token) + (output_tokens * pricing.output_usd_per_token)
    return round(cost, 8)
