"""Plant collection sensor."""

from __future__ import annotations

from homeassistant.components.sensor import SensorEntity
from homeassistant.core import callback
from homeassistant.config_entries import ConfigEntry

from .const import DOMAIN, EVENT_PLANTS_UPDATED
from .const import CONF_AUK_DEVICE_ID
from .device_entities import (
    async_get_auk_entities,
    async_get_auk_entity_candidates,
)


async def async_added_to_hass(self) -> None:
    """Subscribe to plant updates."""
    self.async_on_remove(
        self.hass.bus.async_listen(
            EVENT_PLANTS_UPDATED,
            self._handle_update
        )
    )

class AukGardenPlantsSensor(SensorEntity):
    """Expose plants and Auk Mini 2 entity information."""

    _attr_has_entity_name = False
    _attr_name = "Auk Garden Plants"
    _attr_icon = "mdi:sprout"
    _attr_should_poll = False

    def __init__(self, store, device_id: str) -> None:
        self._store = store
        self._device_id = device_id
        self._attr_unique_id = "auk_garden_plants"

    @property
    def native_value(self) -> int:
        return len(self._store.plants)

    @property
    def extra_state_attributes(self):
        """Expose plants and entity discovery information."""
        return {
            "plants": self._store.plants,
            "device_id": self._device_id,
            "entity_mapping": async_get_auk_entities(
                self.hass,
                self._device_id,
            ),
            "entity_candidates": async_get_auk_entity_candidates(
                self.hass,
                self._device_id,
            ),
            "plant_catalogue": self._store.catalogue,
            "containers": self._store.containers,
            "container_pairs": self._store.pairs,
            "growing_cycles": self._store.cycles,
        }

    async def async_added_to_hass(self) -> None:
        """Subscribe to plant updates."""
        self.async_on_remove(
            self.hass.bus.async_listen(
                EVENT_PLANTS_UPDATED,
                self._handle_update,
            )
        )

    @callback
    def _handle_update(self, event) -> None:
        """Update sensor state after plant changes."""
        self.async_write_ha_state()


async def async_setup_entry(
    hass,
    entry: ConfigEntry,
    async_add_entities,
) -> None:
    """Set up the Auk Garden plants sensor."""
    store = hass.data[DOMAIN][entry.entry_id]
    device_id = entry.data[CONF_AUK_DEVICE_ID]

    async_add_entities([
        AukGardenPlantsSensor(store, device_id)
    ])
