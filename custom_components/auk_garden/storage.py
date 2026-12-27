"""Persistent plant storage for Auk Garden."""

from __future__ import annotations

from typing import Any
from uuid import uuid4
from copy import deepcopy
from datetime import date, datetime, timedelta

from homeassistant.util import dt as dt_util
from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store

from .const import STORAGE_KEY, STORAGE_VERSION

DEFAULT_CATALOGUE = [
    {
        "id": "basil-auk",
        "name": "Basil",
        "variety": "AUK",
        "days_to_first_sprouts": 7,
        "days_to_first_harvest": 5*7,
        "lifespan_days": 8*30,
        "custom": False,
    },
    {
        "id": "oregano-auk",
        "name": "Oregano",
        "variety": "AUK",
        "days_to_first_sprouts": 13,
        "days_to_first_harvest": 7*7,
        "lifespan_days": 8*30,
        "custom": False,
    },
    {
        "id": "parsley-auk",
        "name": "Parsley",
        "variety": "AUK",
        "days_to_first_sprouts": 14,
        "days_to_first_harvest": 5*7,
        "lifespan_days": 8*30,
        "custom": False,
    },
    {
        "id": "sage-auk",
        "name": "Sage",
        "variety": "AUK",
        "days_to_first_sprouts": 18,
        "days_to_first_harvest": 5*7,
        "lifespan_days": 8*30,
        "custom": False,
    },
    {
        "id": "coriander",
        "name": "Coriander",
        "variety": "Common",
        "days_to_first_sprouts": 7,
        "days_to_first_harvest": 35,
        "lifespan_days": 60,
        "custom": False,
    },
    {
        "id": "dill",
        "name": "Dill",
        "variety": "Common",
        "days_to_first_sprouts": 10,
        "days_to_first_harvest": 40,
        "lifespan_days": 90,
        "custom": False,
    },
    {
        "id": "chives",
        "name": "Chives",
        "variety": "Common",
        "days_to_first_sprouts": 14,
        "days_to_first_harvest": 60,
        "lifespan_days": 365,
        "custom": False,
    },
    {
        "id": "mint",
        "name": "Mint",
        "variety": "Common",
        "days_to_first_sprouts": 10,
        "days_to_first_harvest": 60,
        "lifespan_days": 365,
        "custom": False,
    },
]

class PlantStore:
    """Store plant profiles and growing cycles in Home Assistant storage."""

    def __init__(self, hass: HomeAssistant) -> None:
        self._store = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self._plants: dict[str, dict[str, Any]] = {}
        self._catalogue: dict[str, dict[str, Any]] = {}
        self._cycles: dict[str, dict[str, Any]] = {}
        self._pairs = {
            "1-2": {"id": "1-2", "linked": False},
            "3-4": {"id": "3-4", "linked": False},
        }
        self._containers = {
            str(container_id): {
                "id": container_id,
                "pair_id": "1-2" if container_id <= 2 else "3-4",
                "active_cycle_id": None,
            }
            for container_id in range(1, 5)
        }

    async def async_load(self) -> None:
        """Load stored plants and garden data."""
        stored = await self._store.async_load()

        if not isinstance(stored, dict):
            return

        # Preserve existing plant records for backward compatibility.
        plants = stored.get("plants", [])
        if isinstance(plants, list):
            self._plants = {
                plant["id"]: plant
                for plant in plants
                if isinstance(plant, dict) and plant.get("id")
            }

        catalogue = stored.get("catalogue", [])
        if isinstance(catalogue, list):
            self._catalogue = {
                plant["id"]: plant
                for plant in catalogue
                if isinstance(plant, dict) and plant.get("id")
            }

        cycles = stored.get("cycles", [])
        if isinstance(cycles, list):
            self._cycles = {
                cycle["id"]: cycle
                for cycle in cycles
                if isinstance(cycle, dict) and cycle.get("id")
            }

        containers = stored.get("containers")
        if isinstance(containers, list):
            self._containers = {
                str(container["id"]): container
                for container in containers
                if isinstance(container, dict)
                and container.get("id") in (1, 2, 3, 4)
            }

        pairs = stored.get("pairs")
        if isinstance(pairs, dict):
            for pair_id in ("1-2", "3-4"):
                pair = pairs.get(pair_id)
                if isinstance(pair, dict):
                    self._pairs[pair_id]["linked"] = bool(
                        pair.get("linked", False)
                    )

        if not self._catalogue:
            self._catalogue = {
                plant["id"]: dict(plant)
                for plant in DEFAULT_CATALOGUE
            }
            await self._async_save()

    async def async_add_definition(
        self,
        *,
        name: str,
        variety: str = "",
        days_to_first_sprouts: int,
        days_to_first_harvest: int,
        lifespan_days: int,
    ) -> dict[str, Any]:
        """Add a custom plant definition."""
        _validate_durations(
            days_to_first_sprouts,
            days_to_first_harvest,
            lifespan_days,
        )

        plant_id = str(uuid4())
        plant = {
            "id": plant_id,
            "name": name.strip(),
            "variety": variety.strip(),
            "days_to_first_sprouts": days_to_first_sprouts,
            "days_to_first_harvest": days_to_first_harvest,
            "lifespan_days": lifespan_days,
            "custom": True,
        }

        self._catalogue[plant_id] = plant
        await self._async_save()
        return deepcopy(plant)

    async def async_update_definition(
        self,
        plant_id: str,
        **changes: Any,
    ) -> dict[str, Any]:
        """Update a plant definition."""
        if plant_id not in self._catalogue:
            raise KeyError(plant_id)

        plant = self._catalogue[plant_id]
        if not plant.get("custom"):
            raise ValueError("Predefined plant definitions cannot be edited")

        allowed = {
            "name",
            "variety",
            "days_to_first_sprouts",
            "days_to_first_harvest",
            "lifespan_days",
        }

        updated = {**plant, **{
            key: value for key, value in changes.items() if key in allowed
        }}

        _validate_durations(
            updated["days_to_first_sprouts"],
            updated["days_to_first_harvest"],
            updated["lifespan_days"],
        )

        for key, value in changes.items():
            if key in allowed:
                plant[key] = value.strip() if isinstance(value, str) else value

        await self._async_save()
        return deepcopy(plant)

    async def async_set_pair_linked(
        self,
        pair_id: str,
        linked: bool,
    ) -> dict[str, Any]:
        """Link or unlink an empty container pair."""
        if pair_id not in self._pairs:
            raise KeyError(pair_id)

        container_ids = pair_id.split("-")
        if any(
            self._containers[cid]["active_cycle_id"] is not None
            for cid in container_ids
        ):
            raise ValueError(
                "Containers must be empty before changing their link status"
            )

        self._pairs[pair_id]["linked"] = linked
        await self._async_save()
        return deepcopy(self._pairs[pair_id])

    async def async_plant(
        self,
        *,
        container_id: int,
        plant_id: str,
        planted_on: str | None = None,
    ) -> dict[str, Any]:
        """Start a growing cycle in a container or linked pair."""
        container_key = str(container_id)

        if container_key not in self._containers:
            raise ValueError("Container ID must be between 1 and 4")

        if plant_id not in self._catalogue:
            raise KeyError(plant_id)

        container = self._containers[container_key]
        pair_id = container["pair_id"]
        pair = self._pairs[pair_id]

        target_ids = (
            pair_id.split("-") if pair["linked"] else [container_key]
        )

        if any(
            self._containers[cid]["active_cycle_id"] is not None
            for cid in target_ids
        ):
            raise ValueError("One or more selected containers are occupied")

        planted_at = _parse_planting_date(planted_on)
        definition = self._catalogue[plant_id]

        planted_date = planted_at.date()
        cycle_id = str(uuid4())

        cycle = {
            "id": cycle_id,
            "plant_id": plant_id,
            "plant_name": definition["name"],
            "variety": definition.get("variety", ""),
            "container_ids": [int(cid) for cid in target_ids],
            "planted_on": planted_at.isoformat(),
            "expected_first_sprouts": (
                planted_date
                + timedelta(days=definition["days_to_first_sprouts"])
            ).isoformat(),
            "expected_first_harvest": (
                planted_date
                + timedelta(days=definition["days_to_first_harvest"])
            ).isoformat(),
            "expected_end_of_life": (
                planted_date
                + timedelta(days=definition["lifespan_days"])
            ).isoformat(),
            "last_harvested": None,
            "harvest_history": [],
            "status": "growing",
            "completed_on": None,
        }

        self._cycles[cycle_id] = cycle

        for cid in target_ids:
            self._containers[cid]["active_cycle_id"] = cycle_id

        await self._async_save()
        return deepcopy(cycle)

    async def async_harvest(
        self,
        container_id: int,
        *,
        finish: bool = False,
        record_harvest: bool = True,
    ) -> dict[str, Any]:
        """Record a harvest or finish a growing cycle."""
        container_key = str(container_id)

        if container_key not in self._containers:
            raise ValueError("Container ID must be between 1 and 4")

        cycle_id = self._containers[container_key]["active_cycle_id"]
        if not cycle_id or cycle_id not in self._cycles:
            raise ValueError("Container has no active growing cycle")

        cycle = self._cycles[cycle_id]
        today = dt_util.now().date().isoformat()

        if record_harvest:
            cycle["harvest_history"].append(today)
            cycle["last_harvested"] = today

        if finish:
            cycle["status"] = "completed"
            cycle["completed_on"] = today

            for cid in cycle["container_ids"]:
                self._containers[str(cid)]["active_cycle_id"] = None

        await self._async_save()
        return deepcopy(cycle)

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

    @property
    def catalogue(self) -> list[dict[str, Any]]:
        """Return plant definitions."""
        return deepcopy(list(self._catalogue.values()))

    @property
    def containers(self) -> list[dict[str, Any]]:
        """Return all four containers."""
        return deepcopy(list(self._containers.values()))

    @property
    def pairs(self) -> list[dict[str, Any]]:
        """Return the two linkable container pairs."""
        return deepcopy(list(self._pairs.values()))

    @property
    def cycles(self) -> list[dict[str, Any]]:
        """Return active and archived growing cycles."""
        return deepcopy(list(self._cycles.values()))

    @property
    def pairs_dict(self) -> dict[str, dict[str, Any]]:
        """Return container pairs as a dictionary."""
        return deepcopy(self._pairs)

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
        """Persist all garden data."""
        await self._store.async_save({
            "schema_version": 2,
            "plants": self.plants,
            "catalogue": self.catalogue,
            "containers": self.containers,
            "pairs": self.pairs_dict,
            "cycles": self.cycles,
        })


def _validate_date(value: str | None, field: str) -> None:
    """Validate an optional ISO date."""
    if value in (None, ""):
        return
    try:
        date.fromisoformat(value)
    except (TypeError, ValueError) as err:
        raise ValueError(f"{field} must use YYYY-MM-DD format") from err

def _validate_durations(
    days_to_first_sprouts: int,
    days_to_first_harvest: int,
    lifespan_days: int,
) -> None:
    """Validate plant growth durations."""
    values = (
        days_to_first_sprouts,
        days_to_first_harvest,
        lifespan_days,
    )

    if any(
        isinstance(value, bool)
        or not isinstance(value, int)
        or value < 1
        for value in values
    ):
        raise ValueError("Growth durations must be positive whole numbers")

    if days_to_first_harvest < days_to_first_sprouts:
        raise ValueError(
            "First harvest cannot be earlier than first sprouts"
        )

    if lifespan_days < days_to_first_harvest:
        raise ValueError(
            "Lifespan cannot be shorter than time to first harvest"
        )


def _parse_planting_date(value: str | None) -> datetime:
    """Parse a planting date or use the current Home Assistant time."""
    if not value:
        return dt_util.now()
    
    try:
        planting_date = date.fromisoformat(value)
        local_now = dt_util.now()
        return datetime.combine(
            planting_date,
            datetime.min.time(),
            tzinfo=local_now.tzinfo,
        )
    except (TypeError, ValueError) as err:
        raise ValueError(
            "planted_on must be an ISO date or datetime"
        ) from err