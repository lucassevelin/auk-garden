# Auk Garden

A local-first Home Assistant custom integration and dashboard card for managing plants grown with an Auk Mini 2.

## Goals

- Manage multiple plants and growing cycles.
- Store plant records locally in Home Assistant.
- Track planting dates, expected harvest dates, positions, varieties, notes and photos.
- Provide a bundled dashboard card.
- Reuse the existing Auk Mini 2 integration for device telemetry and controls.

## Architecture

```text
custom_components/auk_garden/
├── __init__.py
├── config_flow.py
├── const.py
├── manifest.json
├── sensor.py
├── services.yaml
├── storage.py
├── translations/
│   └── en.json
└── www/
    └── auk-garden-card.js
```

Plant records are stored with Home Assistant's `Store` helper under `.storage`. They are not written into the integration's code directory and should survive integration updates.

## Development installation

1. Go to Settings → Marketplace → and "add from link"
2. Paste the link `https://github.com/lucassevelin/auk-garden`
3. Searcg for Auk Garden and download it.
4. Restart Home Assistant.
5. Add a manual dashboard card:

```yaml
type: custom:auk-garden-card
title: Auk Garden
plants_entity: sensor.auk_garden_plants
light_entity: light.auk_mini_2
growth_mode_entity: select.auk_mini_2_growth_mode
light_mode_entity: select.auk_mini_2_light_mode
```

The integration serves and loads its bundled card automatically. No separate Lovelace resource or Mushroom dependency is required.

## Entities

The first version creates:

- `sensor.auk_garden_plants`

Its `plants` attribute contains the structured plant records.

## Services

- `auk_garden.add_plant`
- `auk_garden.update_plant`
- `auk_garden.remove_plant`

See `services.yaml` for the service fields.

## Important limitations in this scaffold

- Device entity IDs in the card are configurable, but are not yet selected through an onboarding flow.
- The integration does not communicate with the Auk hardware itself.
- Plant progress is a date-based estimate, not biological growth measurement.
- Photo fields accept a URL or Home Assistant local path; there is no photo upload manager yet.
- A plant currently represents one active growing record. Growing-cycle history, archived cycles and multiple-position validation are planned.
- The initial card is deliberately dependency-free and does not require Mushroom.
