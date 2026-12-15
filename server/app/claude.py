"""Shared Claude call: structured output, server-side fallback and readable errors."""

from __future__ import annotations

import logging
from typing import Any, TypeVar

import anthropic
from pydantic import BaseModel

log = logging.getLogger("daylight.claude")

T = TypeVar("T", bound=BaseModel)


class GenerationError(Exception):
    """A Claude call failed in a way the client can retry later."""


class Rejected(Exception):
    """The response can't be used (refusal, cut off, unparseable). Worth one retry."""


def make_client() -> anthropic.Anthropic:
    # The SDK reads ANTHROPIC_API_KEY. A short timeout keeps the extension responsive;
    # the SDK retries transient failures itself.
    return anthropic.Anthropic(timeout=60.0, max_retries=2)


def parse(client: Any, *, model: str, system: str, user: str, output_format: type[T], effort: str, max_tokens: int) -> T:
    """One structured-output call. Raises GenerationError (give up) or Rejected (retry)."""
    try:
        message = client.beta.messages.parse(
            model=model,
            max_tokens=max_tokens,
            output_config={"effort": effort},
            system=system,
            messages=[{"role": "user", "content": user}],
            output_format=output_format,
            # Retry on another model server-side if this one declines for policy reasons.
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
        )
    except anthropic.AuthenticationError as exc:
        log.error("Anthropic rejected the API key (request_id=%s)", getattr(exc, "request_id", None))
        raise GenerationError("The server's Anthropic API key is invalid.") from exc
    except anthropic.RateLimitError as exc:
        raise GenerationError("The AI provider is rate limiting requests. Try again later.") from exc
    except anthropic.BadRequestError as exc:
        log.error("Bad request to Anthropic: %s", exc.message)
        raise GenerationError("The AI request was rejected.") from exc
    except anthropic.APIStatusError as exc:
        log.warning("Anthropic API error %s: %s", exc.status_code, exc.message)
        raise GenerationError("The AI provider had an error. Try again later.") from exc
    except anthropic.APIConnectionError as exc:
        raise GenerationError("Could not reach the AI provider. Try again later.") from exc

    if message.stop_reason == "refusal":
        log.warning("Declined (category=%s)", getattr(message.stop_details, "category", None))
        raise Rejected("the model declined")
    if message.stop_reason == "max_tokens":
        raise Rejected("the response was cut off")
    parsed = message.parsed_output
    if parsed is None:
        raise Rejected("the response could not be parsed")
    return parsed
