import datetime as dt
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.config import ConfigError, Settings, load_settings
from app.generator import ClaudeTaskGenerator, GenerationError, to_response
from app.main import create_app
from app.models import GeneratedTask

TOKEN = "t" * 40
AUTH = {"Authorization": f"Bearer {TOKEN}"}
GOOD = GeneratedTask(
    title="Name three recommenders",
    category="college",
    action="Write down three professors or mentors who could write you a strong letter.",
    estimated_minutes=10,
    reason="Recommenders need weeks of notice.",
)


class FakeGenerator:
    def __init__(self, fail: bool = False):
        self.fail = fail
        self.calls: list[dt.date] = []

    def generate(self, date):
        self.calls.append(date)
        if self.fail:
            raise GenerationError("Could not reach the AI provider. Try again later.")
        return to_response(GOOD, date)


def make_client(generator=None, **overrides) -> TestClient:
    settings = Settings(api_token=TOKEN, **overrides)
    return TestClient(create_app(settings, generator or FakeGenerator()))


# ---------- auth
def test_healthz_needs_no_auth():
    assert make_client().get("/healthz").json() == {"status": "ok"}


@pytest.mark.parametrize("headers", [{}, {"Authorization": "Bearer wrong"}, {"Authorization": TOKEN}])
def test_rejects_missing_or_wrong_token(headers):
    gen = FakeGenerator()
    response = make_client(gen).post("/v1/tasks/daily", json={"date": "2026-12-11"}, headers=headers)
    assert response.status_code == 401
    assert gen.calls == []  # never reaches the paid call


def test_auth_check():
    client = make_client()
    assert client.get("/v1/auth/check", headers=AUTH).status_code == 204
    assert client.get("/v1/auth/check").status_code == 401


def test_repeated_auth_failures_are_rate_limited():
    client = make_client(auth_failures_per_minute=3)
    codes = [client.get("/v1/auth/check", headers={"Authorization": "Bearer nope"}).status_code for _ in range(5)]
    assert codes == [401, 401, 401, 429, 429]


def test_docs_disabled_by_default():
    assert make_client().get("/docs").status_code == 404
    assert make_client().get("/openapi.json").status_code == 404


# ---------- generation
def test_generates_task_with_camel_case_fields():
    gen = FakeGenerator()
    response = make_client(gen).post("/v1/tasks/daily", json={"date": "2026-12-11"}, headers=AUTH)
    assert response.status_code == 200
    body = response.json()
    assert set(body) == {"id", "title", "category", "action", "estimatedMinutes", "reason", "createdDate"}
    assert body["createdDate"] == "2026-12-11" and body["estimatedMinutes"] == 10
    assert gen.calls == [dt.date(2026, 12, 11)]


@pytest.mark.parametrize("payload", [{}, {"date": "tomorrow"}, {"date": "2026-12-11", "extra": "x"}])
def test_rejects_bad_body(payload):
    assert make_client().post("/v1/tasks/daily", json=payload, headers=AUTH).status_code == 422


def test_hourly_limit_returns_429_with_retry_after():
    client = make_client(generations_per_hour=2)
    codes = [client.post("/v1/tasks/daily", json={"date": "2026-12-11"}, headers=AUTH).status_code for _ in range(3)]
    assert codes == [200, 200, 429]
    limited = client.post("/v1/tasks/daily", json={"date": "2026-12-11"}, headers=AUTH)
    assert int(limited.headers["Retry-After"]) > 0


def test_daily_cap():
    client = make_client(generations_per_hour=100, generations_per_day=3)
    codes = [client.post("/v1/tasks/daily", json={"date": "2026-12-11"}, headers=AUTH).status_code for _ in range(4)]
    assert codes == [200, 200, 200, 429]


def test_generation_failure_is_502_with_message():
    response = make_client(FakeGenerator(fail=True)).post("/v1/tasks/daily", json={"date": "2026-12-11"}, headers=AUTH)
    assert response.status_code == 502
    assert "Try again later" in response.json()["detail"]


def test_cors_only_for_configured_origins():
    client = make_client(allowed_origins=["http://localhost:5173"])
    preflight = {"Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "authorization,content-type"}
    ok = client.options("/v1/tasks/daily", headers={"Origin": "http://localhost:5173", **preflight})
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:5173"
    other = client.options("/v1/tasks/daily", headers={"Origin": "https://evil.example", **preflight})
    assert "access-control-allow-origin" not in other.headers


# ---------- business rules
@pytest.mark.parametrize(
    "change",
    [
        {"estimated_minutes": 30},
        {"estimated_minutes": 2},
        {"action": "Apply at https://jobs.example.com today please"},
        {"title": ""},
    ],
)
def test_to_response_enforces_rules(change):
    with pytest.raises(ValidationError):
        to_response(GOOD.model_copy(update=change), dt.date(2026, 12, 11))


# ---------- Claude generator (fake SDK client; no network)
class FakeAnthropic:
    def __init__(self, responses):
        self.responses = list(responses)
        self.kwargs = []
        self.beta = SimpleNamespace(messages=SimpleNamespace(parse=self._parse))

    def _parse(self, **kwargs):
        self.kwargs.append(kwargs)
        return self.responses.pop(0)


def msg(parsed=None, stop_reason="end_turn"):
    return SimpleNamespace(parsed_output=parsed, stop_reason=stop_reason, stop_details=None)


def test_claude_generator_request_shape():
    fake = FakeAnthropic([msg(GOOD)])
    task = ClaudeTaskGenerator("claude-opus-5-5", client=fake).generate(dt.date(2026, 12, 11))
    assert task.title == GOOD.title
    sent = fake.kwargs[0]
    assert sent["model"] == "claude-opus-5-5"
    assert sent["output_format"] is GeneratedTask
    assert sent["fallbacks"] == "default" and sent["betas"] == ["server-side-fallback-2026-07-01"]
    assert "December 11, 2026" in sent["messages"][0]["content"]


def test_claude_generator_retries_after_refusal_or_rule_break():
    bad = GOOD.model_copy(update={"estimated_minutes": 45})
    fake = FakeAnthropic([msg(stop_reason="refusal"), msg(GOOD)])
    assert ClaudeTaskGenerator("m", client=fake).generate(dt.date(2026, 12, 11)).estimated_minutes == 10
    fake = FakeAnthropic([msg(bad), msg(GOOD)])
    assert ClaudeTaskGenerator("m", client=fake).generate(dt.date(2026, 12, 11)).estimated_minutes == 10


def test_claude_generator_gives_up_after_two_bad_attempts():
    fake = FakeAnthropic([msg(stop_reason="max_tokens"), msg(None)])
    with pytest.raises(GenerationError, match="could not be parsed"):
        ClaudeTaskGenerator("m", client=fake).generate(dt.date(2026, 12, 11))


# ---------- configuration fails closed
def test_config_requires_strong_token_and_api_key(monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-test")
    monkeypatch.setenv("DAYLIGHT_API_TOKEN", "short")
    with pytest.raises(ConfigError, match="DAYLIGHT_API_TOKEN"):
        load_settings()
    monkeypatch.setenv("DAYLIGHT_API_TOKEN", TOKEN)
    monkeypatch.delenv("ANTHROPIC_API_KEY")
    with pytest.raises(ConfigError, match="ANTHROPIC_API_KEY"):
        load_settings()
    monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-test")
    monkeypatch.setenv("ALLOWED_ORIGINS", "http://localhost:5173, ")
    assert load_settings().allowed_origins == ["http://localhost:5173"]
