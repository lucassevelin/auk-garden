"""Plant collection sensor."""

from __future__ import annotations

from homeassistant.components.sensor import SensorEntity
from homeassistant.core import callback

from .const import DOMAIN, EVENT_PLANTS_UPDATED


async def async_added_to_hass(self) -> None:
    """Subscribe to plant updates."""
    self.async_on_remove(
        self.hass.bus.async_listen(
            EVENT_PLANTS_UPDATED,
            self._handle_update
        )
    )


class AukGardenPlantsSensor(SensorEntity):
    """Expose the plant collection as a sensor with structured attributes."""

    _attr_has_entity_name = False
    _attr_name = "Auk Garden Plants"
    _attr_icon = "mdi:sprout"
    _attr_should_poll = False

    def __init__(self, hass, store) -> None:
        self._store = store
        self._attr_unique_id = "auk_garden_plants"

    @property
    def native_value(self) -> int:
        return len(self._store.plants)

    @property
    def extra_state_attributes(self):
        return {"plants": self._store.plants}

    async def async_added_to_hass(self) -> None:
        self.async_on_remove(
            self.hass.bus.async_listen(
                EVENT_PLANTS_UPDATED,
                self._handle_update,
            )
        )

    @callback
    def _handle_update(self, event) -> None:
        self.async_write_ha_state()
