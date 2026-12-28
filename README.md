# Auk Garden

A local-first Home Assistant custom integration and dashboard card for managing plants grown with an Auk Mini 2.

## Prerequisites

This integration does not communicate with your Auk Mini 2 on its own, therefore the package [Auk Mini 2 Integration for Home Assistant](https://github.com/FI-153/Auk-Mini-2-Integration-for-Home-Assistant) is required.

## Goals

- Manage multiple plants and growing cycles.
- Store plant records locally in Home Assistant.
- Track planting dates, expected harvest dates, positions, varieties and notes.
- Provide a bundled dashboard card.
- Reuse the existing Auk Mini 2 integration for device telemetry and controls.

## Installation

1. Go to Settings → Marketplace → and "add from link"
2. Paste the link `https://github.com/lucassevelin/auk-garden`
3. Search for Auk Garden and download it. During installation you will select which Auk Mini 2 to connect to. Several Auk Mini 2s can be used.
4. Restart Home Assistant.
5. Add the card to your dashboard!

## Storage

Plant records are stored with Home Assistant's `Store` helper under `.storage`. They are not written into the integration's code directory and should survive integration updates.

## Entities

The integration currently creates no new entities, only states which are used to show information in the card.
