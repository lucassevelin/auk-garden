"""Config flow for Auk Garden."""

from __future__ import annotations

from homeassistant import config_entries
from homeassistant.data_entry_flow import FlowResult
from homeassistant.helpers import device_registry as dr

import voluptuous as vol

from .const import DOMAIN, CONF_AUK_DEVICE_ID


class AukGardenConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """Set up Auk Garden."""

    VERSION = 1

    async def async_step_user(
        self, user_input: dict | None = None
    ) -> FlowResult:
        """Select an existing Auk Mini 2 device."""

        device_registry = dr.async_get(self.hass)

        auk_config_entries = {
            entry.entry_id
            for entry in self.hass.config_entries.async_entries("auk_mini2")
        }

        devices = {
            device.id: (
                device.name_by_user
                or device.name
                or device.model
                or "Auk Mini 2"
            )
            for device in device_registry.devices.values()
            if device.config_entries & auk_config_entries
        }

        if not devices:
            return self.async_abort(reason="no_devices")

        if user_input is not None:
            device_id = user_input[CONF_AUK_DEVICE_ID]

            if device_id not in devices:
                return self.async_show_form(
                    step_id="user",
                    data_schema=vol.Schema({
                        vol.Required(CONF_AUK_DEVICE_ID): vol.In(devices)
                    }),
                    errors={"base": "invalid_device"},
                )

            await self.async_set_unique_id(device_id)
            self._abort_if_unique_id_configured()

            return self.async_create_entry(
                title=devices[device_id],
                data={CONF_AUK_DEVICE_ID: device_id},
            )

        return self.async_show_form(
            step_id="user",
            data_schema=vol.Schema({
                vol.Required(CONF_AUK_DEVICE_ID): vol.In(devices)
            }),
        )
