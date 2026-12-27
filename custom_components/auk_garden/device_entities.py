"""Resolve Auk Mini 2 entities belonging to a selected device."""

from __future__ import annotations

import re

from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er


def _normalise(value: str | None) -> str:
    """Normalise an entity name for matching."""
    if not value:
        return ""
    return re.sub(r"[^a-z0-9]", "", value.lower())


# Semantic key: (entity domain, possible name fragments)
ENTITY_MATCHERS = {
    "light": ("light", ("aukmini2",)),
    "light_mode": ("select", ("lightintensity",)),
    "growth_mode": ("select", ("growthmode",)),
    "light_cycle_start": ("time", ("lightcyclestart",)),
    "light_cycle_finish": ("time", ("lightcyclefinish",)),
    "light_cycle_progress": ("sensor", ("lightcycleprogress",)),
    "next_light_on": ("sensor", ("nextlighton",)),
    "next_light_off": ("sensor", ("nextlightoff",)),
    "clock_drift": ("sensor", ("clockdrift",)),
    "sync_clock": ("button", ("syncclock",)),
}



def async_get_auk_entity_candidates(
    hass: HomeAssistant,
    device_id: str,
) -> dict[str, list[str]]:
    """Return selectable entity IDs for each Auk Mini 2 function."""
    registry = er.async_get(hass)
    entries = er.async_entries_for_device(registry, device_id)

    result: dict[str, list[str]] = {}

    for key, (domain, _aliases) in ENTITY_MATCHERS.items():
        result[key] = sorted(
            entry.entity_id
            for entry in entries
            if entry.domain == domain
            and entry.disabled_by is None
        )

    return result


def async_get_auk_entities(
    hass: HomeAssistant,
    device_id: str,
) -> dict[str, str]:
    """Return automatically detected, unambiguous entity mappings."""
    registry = er.async_get(hass)
    entries = er.async_entries_for_device(registry, device_id)

    candidates = async_get_auk_entity_candidates(hass, device_id)
    result: dict[str, str] = {}

    for key, (domain, aliases) in ENTITY_MATCHERS.items():
        matches = []

        for entry in entries:
            if entry.entity_id not in candidates[key]:
                continue

            candidates_to_match = (
                _normalise(entry.original_name),
                _normalise(entry.entity_id),
            )

            if any(
                alias in candidate
                for candidate in candidates_to_match
                for alias in aliases
            ):
                matches.append(entry.entity_id)

        # Only accept unambiguous matches.
        if len(matches) == 1:
            result[key] = matches[0]

    # The main light may not have a recognisable original name.
    lights = candidates.get("light", [])
    if "light" not in result and len(lights) == 1:
        result["light"] = lights[0]

    return result
