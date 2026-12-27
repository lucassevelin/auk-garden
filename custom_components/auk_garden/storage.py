"""Persistent plant storage for Auk Garden."""

from __future__ import annotations

from datetime import date
from typing import Any
from uuid import uuid4

from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store

from .const import STORAGE_KEY, STORAGE_VERSION


class PlantStore:
    """Store plant profiles and growing cycles in Home Assistant storage."""

    def __init__(self, hass: HomeAssistant) -> None:
        self._store = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self._plants: dict[str, dict[str, Any]] = {}

    async def async_load(self) -> None:
        """Load stored plants."""
        stored = await self._store.async_load()
        if isinstance(stored, dict):
            plants = stored.get("plants", [])
            if isinstance(plants, list):
                self._plants = {
                    plant["id"]: plant
                    for plant in plants
                    if isinstance(plant, dict) and plant.get("id")
                }

    @property
    def plants(self) -> list[dict[str, Any]]:
        """Return a copy of all plant records."""
        return [dict(plant) for plant in self._plants.values()]

    async def async_add(
        self,
        *,
        name: str,
        variety: str = "",
        position: str = "",
        planted_on: str | None = None,
        expected_harvest: str | None = None,
        photo: str = "",
        notes: str = "",
    ) -> dict[str, Any]:
        """Create a plant record."""
        _validate_date(planted_on, "planted_on")
        _validate_date(expected_harvest, "expected_harvest")

        plant_id = str(uuid4())
        plant = {
            "id": plant_id,
            "name": name.strip(),
            "variety": variety.strip(),
            "position": position.strip(),
            "planted_on": planted_on,
            "expected_harvest": expected_harvest,
            "photo": photo.strip(),
            "notes": notes.strip(),
        }
        self._plants[plant_id] = plant
        await self._async_save()
        return dict(plant)

    async def async_update(self, plant_id: str, **changes: Any) -> dict[str, Any]:
        """Update a plant record."""
        if plant_id not in self._plants:
            raise KeyError(plant_id)

        allowed = {
            "name", "variety", "position", "planted_on",
            "expected_harvest", "photo", "notes",
        }
        for key, value in changes.items():
            if key not in allowed:
                continue
            if key in {"planted_on", "expected_harvest"}:
                _validate_date(value, key)
            if isinstance(value, str) and key != "photo":
                value = value.strip()
            self._plants[plant_id][key] = value

        await self._async_save()
        return dict(self._plants[plant_id])

    async def async_remove(self, plant_id: str) -> None:
        """Remove a plant record."""
        if plant_id not in self._plants:
            raise KeyError(plant_id)
        del self._plants[plant_id]
        await self._async_save()

    async def _async_save(self) -> None:
        await self._store.async_save({"plants": self.plants})


def _validate_date(value: str | None, field: str) -> None:
    """Validate an optional ISO date."""
    if value in (None, ""):
        return
    try:
        date.fromisoformat(value)
    except (TypeError, ValueError) as err:
        raise ValueError(f"{field} must use YYYY-MM-DD format") from err
