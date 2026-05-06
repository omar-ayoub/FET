from pydantic import BaseModel


class UsageSummaryItem(BaseModel):
    employee_id: int | None
    employee_name: str | None = None
    model: str
    call_count: int
    total_input_tokens: int
    total_output_tokens: int
    total_tokens: int
    total_cost_usd: float


class UsageSummaryResponse(BaseModel):
    summary: list[UsageSummaryItem]


class UsageByOperationItem(BaseModel):
    operation: str
    call_count: int
    total_input_tokens: int
    total_output_tokens: int
    total_tokens: int
    total_cost_usd: float


class UsageByOperationResponse(BaseModel):
    operations: list[UsageByOperationItem]


class UsageTimeseriesPoint(BaseModel):
    period: str
    call_count: int
    total_tokens: int
    total_cost_usd: float


class UsageTimeseriesResponse(BaseModel):
    granularity: str
    data: list[UsageTimeseriesPoint]


class UsageTotalsResponse(BaseModel):
    total_calls: int
    total_input_tokens: int
    total_output_tokens: int
    total_tokens: int
    total_cost_usd: float
