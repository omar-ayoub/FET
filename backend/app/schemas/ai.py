from typing import Literal
from pydantic import BaseModel, Field, field_validator


class TranscribeResponse(BaseModel):
    transcription: str


class ExtractRequest(BaseModel):
    transcription: str = Field(..., min_length=1)

    @field_validator("transcription")
    @classmethod
    def validate_transcription(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("transcription must be a non-empty string")
        return v


class ExtractionResult(BaseModel):
    amount: float = Field(..., gt=0)
    vendor: str = Field(..., min_length=1)
    category: Literal[
        "Food & Beverage",
        "Transport",
        "Supplies",
        "Venue",
        "Equipment",
        "Printing",
        "Staff",
        "Other",
    ]
    project: str | None = None
    notes: str | None = None


class ProcessResponse(BaseModel):
    transcription: str
    expense: ExtractionResult | None = None
    extraction_error: str | None = None
