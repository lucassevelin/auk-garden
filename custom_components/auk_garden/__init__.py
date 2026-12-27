"""Auk Garden integration."""

from __future__ import annotations

from pathlib import Path
import voluptuous as vol

from homeassistant.config_entries import ConfigEntry, ConfigEntryState

from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.typing import ConfigType
from homeassistant.components.frontend import add_extra_js_url, remove_extra_js_url
from homeassistant.components.http import StaticPathConfig

from .const import (
    CARD_FILENAME,
    CARD_URL,
    DOMAIN,
    EVENT_PLANTS_UPDATED,
    PLATFORMS,
    SERVICE_ADD_PLANT,
    SERVICE_REMOVE_PLANT,
    SERVICE_UPDATE_PLANT,
    STATIC_URL,
    INTEGRATION_VERSION,
)
from .storage import PlantStore

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

ADD_SCHEMA = vol.Schema({
    vol.Required("name"): cv.string,
    vol.Optional("variety", default=""): cv.string,
    vol.Optional("position", default=""): cv.string,
    vol.Optional("planted_on"): vol.Any(None, cv.string),
    vol.Optional("expected_harvest"): vol.Any(None, cv.string),
    vol.Optional("photo", default=""): cv.string,
    vol.Optional("notes", default=""): cv.string,
})

UPDATE_SCHEMA = vol.Schema({
    vol.Required("plant_id"): cv.string,
    vol.Optional("name"): cv.string,
    vol.Optional("variety"): cv.string,
    vol.Optional("position"): cv.string,
    vol.Optional("planted_on"): vol.Any(None, cv.string),
    vol.Optional("expected_harvest"): vol.Any(None, cv.string),
    vol.Optional("photo"): cv.string,
    vol.Optional("notes"): cv.string,
})

REMOVE_SCHEMA = vol.Schema({vol.Required("plant_id"): cv.string})


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Set up static frontend files."""
    www_dir = Path(__file__).parent / "www"
    await hass.http.async_register_static_paths(
        [StaticPathConfig(STATIC_URL, str(www_dir), False)]
    )
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Set up Auk Garden from a config entry."""
    store = PlantStore(hass)
    await store.async_load()
    hass.data.setdefault(DOMAIN, {})[entry.entry_id] = store

    async def notify_updated() -> None:
        hass.bus.async_fire(EVENT_PLANTS_UPDATED)

    async def add_plant(call: ServiceCall) -> None:
        await store.async_add(**call.data)
        await notify_updated()

    async def update_plant(call: ServiceCall) -> None:
        data = dict(call.data)
        plant_id = data.pop("plant_id")
        await store.async_update(plant_id, **data)
        await notify_updated()

    async def remove_plant(call: ServiceCall) -> None:
        await store.async_remove(call.data["plant_id"])
        await notify_updated()

    hass.services.async_register(
        DOMAIN, SERVICE_ADD_PLANT, add_plant, schema=ADD_SCHEMA
    )
    hass.services.async_register(
        DOMAIN, SERVICE_UPDATE_PLANT, update_plant, schema=UPDATE_SCHEMA
    )
    hass.services.async_register(
        DOMAIN, SERVICE_REMOVE_PLANT, remove_plant, schema=REMOVE_SCHEMA
    )

    add_extra_js_url(hass, f"{CARD_URL}?v={entry.version or '0.1.0'}")
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Unload Auk Garden."""
    unload_ok = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if not unload_ok:
        return False

    hass.services.async_remove(DOMAIN, SERVICE_ADD_PLANT)
    hass.services.async_remove(DOMAIN, SERVICE_UPDATE_PLANT)
    hass.services.async_remove(DOMAIN, SERVICE_REMOVE_PLANT)

    hass.data.get(DOMAIN, {}).pop(entry.entry_id, None)

    if not any(
        other.state is ConfigEntryState.LOADED
        for other in hass.config_entries.async_entries(DOMAIN)
        if other.entry_id != entry.entry_id
    ):
        remove_extra_js_url(hass, f"{CARD_URL}?v={entry.version or '0.1.0'}")

    return True
