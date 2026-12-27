"""Constants for Auk Garden."""

DOMAIN = "auk_garden"
CONF_AUK_DEVICE_ID = "auk_device_id"
PLATFORMS = ["sensor"]

STORAGE_VERSION = 1
STORAGE_KEY = f"{DOMAIN}.plants"

EVENT_PLANTS_UPDATED = f"{DOMAIN}_plants_updated"

SERVICE_ADD_PLANT = "add_plant"
SERVICE_UPDATE_PLANT = "update_plant"
SERVICE_REMOVE_PLANT = "remove_plant"

STATIC_URL = f"/{DOMAIN}"
CARD_FILENAME = "auk-garden-card.js"
CARD_URL = f"{STATIC_URL}/{CARD_FILENAME}"

SERVICE_ADD_DEFINITION = "add_plant_definition"
SERVICE_UPDATE_DEFINITION = "update_plant_definition"
SERVICE_SET_PAIR_LINKED = "set_pair_linked"
SERVICE_PLANT_CONTAINER = "plant_container"
SERVICE_HARVEST = "harvest"
SERVICE_FINISH_GROWING = "finish_growing"