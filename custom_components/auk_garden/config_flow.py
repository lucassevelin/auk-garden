"""Config flow for Auk Garden."""

from __future__ import annotations

from homeassistant import config_entries
from homeassistant.data_entry_flow import FlowResult

from .const import DOMAIN


class AukGardenConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """Set up Auk Garden."""

    VERSION = 1

    async def async_step_user(self, user_input=None) -> FlowResult:
        """Create the single Auk Garden instance."""
        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()
        return self.async_create_entry(title="Auk Garden", data={})
