/* Auk Garden custom card */

import {
  escapeHtml,
  displayState,
  getTimeValue,
  renderStatusSelect,
} from "./modules/helpers.js";

import {
  renderGrowingContent,
  bindGrowingEvents,
} from "./modules/plant-manager.js";

import {
  renderLightControls,
  bindLightControlEvents,
} from "./modules/lighting.js";

const ENTITY_FIELDS = {
  light: "Grow light",
  light_mode: "Light mode",
  growth_mode: "Growth mode",
  light_cycle_start: "Light cycle start",
  light_cycle_finish: "Light cycle finish",
  light_cycle_progress: "Light cycle progress",
  next_light_on: "Next light on",
  next_light_off: "Next light off",
  clock_drift: "Clock drift",
  sync_clock: "Sync clock",
};

const CARD_STYLES_URL = new URL("./styles/card.css", import.meta.url).href;

const EDITOR_STYLES_URL = new URL("./styles/editor.css", import.meta.url).href;

class AukGardenCard extends HTMLElement {
  static getConfigElement() {
    return document.createElement("auk-garden-card-editor");
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = {};
    this._hass = undefined;
    this._lastRenderSignature = null;

    this._pendingRender = false;

    this.shadowRoot.addEventListener("focusout", (event) => {
      const next = event.relatedTarget;

      // Keep editing if focus moves to another input inside the card.
      if (
        next &&
        this.shadowRoot.contains(next) &&
        next.matches("input, select, textarea")
      ) {
        return;
      }

      if (this._pendingRender) {
        this._pendingRender = false;
        this._render();
      }
    });
  }

  setConfig(config) {
    this._config = {
      title: "Auk Garden",
      plants_entity: "sensor.auk_garden_plants",
      ...config,
    };

    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  getCardSize() {
    return 6;
  }

  _callService(service, data) {
    this._hass.callService("auk_garden", service, data);
  }

  _render() {
    if (!this.shadowRoot || !this._hass) return;

    const states = this._hass.states;
    const plantsState = states[this._config.plants_entity];
    const attributes = plantsState?.attributes ?? {};
    const plants = attributes.plants ?? [];
    const catalogue = attributes.plant_catalogue ?? [];
    const containers = attributes.containers ?? [];
    const pairs = attributes.container_pairs ?? [];
    const cycles = attributes.growing_cycles ?? [];
    const mapping = attributes.entity_mapping ?? {};

    const getEntity = (key, legacyDefault) => {
      const entityId =
        this._config[`${key}_entity`] ?? mapping[key] ?? legacyDefault;

      return states[entityId];
    };

    const light = getEntity("light", "light.auk_mini_2");
    const growth = getEntity("growth_mode", "select.auk_mini_2_growth_mode");
    const lightMode = getEntity("light_mode", "select.auk_mini_2_light_mode");

    const deviceEntities = [light, growth, lightMode].filter(Boolean);

    const isConnected =
      deviceEntities.length > 0 &&
      deviceEntities.every(
        (entity) => !["unknown", "unavailable"].includes(entity.state),
      );

    const cycleStart = getEntity("light_cycle_start");
    const cycleFinish = getEntity("light_cycle_finish");
    const cycleProgress = getEntity("light_cycle_progress");
    const clockDrift = getEntity("clock_drift");
    const syncClock = getEntity("sync_clock");

    const renderSignature = JSON.stringify({
      config: this._config,
      plants: attributes,
      entities: [
        light,
        growth,
        lightMode,
        cycleStart,
        cycleFinish,
        cycleProgress,
        clockDrift,
        syncClock,
      ],
    });

    if (renderSignature === this._lastRenderSignature) {
      return;
    }

    const activeElement = this.shadowRoot.activeElement;

    if (activeElement && activeElement.matches("input, select, textarea")) {
      this._pendingRender = true;
      return;
    }

    this._lastRenderSignature = renderSignature;

    const growingContent = renderGrowingContent({
      plants,
      catalogue,
      containers,
      pairs,
      cycles,
    });

    const {
      containerCards,
      pairControls,
      containerCount,
    } = growingContent;

    this.shadowRoot.innerHTML = `
      <link rel="stylesheet" href="${CARD_STYLES_URL}">
      <ha-card>
        <div class="hero">
          <div class="hero-heading">
            <div>
              <h2>${escapeHtml(this._config.title)}</h2>
              <p>Indoor growing companion</p>
            </div>

            <div class="connection-status ${isConnected ? "connected" : "disconnected"}">
              <span class="connection-dot"></span>
              ${isConnected ? "Connected" : "Disconnected"}
            </div>
          </div>
        </div>
        ${renderLightControls({
          light,
          growth,
          lightMode,
          cycleStart,
          cycleFinish,
          cycleProgress,
          clockDrift,
          syncClock,
        })}
        <section class="section">
          <div class="section-head">
            <div>
              <h3>Growing containers</h3>
              <span class="muted">
                Four containers · ${containerCount} growing unit(s)
              </span>
            </div>
          </div>

          <div class="container-grid">
            ${containerCards || `<div class="empty">No container data available.</div>`}
          </div>

          <div class="pair-controls">
            <h3>Container linking</h3>
            ${pairControls}
          </div>
        </section>

        <section class="add">
          <details>
            <summary>＋ Add a custom plant</summary>
            <form id="add-definition-form" class="catalogue-form">
              <label>
                Plant name
                <input name="name" required placeholder="e.g. Thyme">
              </label>
              <label>
                Variety
                <input name="variety" placeholder="e.g. German winter">
              </label>
              <label>
                Days until first sprouts
                <input type="number" name="days_to_first_sprouts" min="1" required>
              </label>
              <label>
                Days until first harvest
                <input type="number" name="days_to_first_harvest" min="1" required>
              </label>
              <label>
                Lifespan in days
                <input type="number" name="lifespan_days" min="1" required>
              </label>
              <button class="primary" type="submit">
                Add plant to catalogue
              </button>
            </form>
          </details>
        </section>
      </ha-card>`;

    bindGrowingEvents(
      this.shadowRoot,
      (service, data) => this._callService(service, data)
    );

    bindLightControlEvents(
      this.shadowRoot,
      this._hass,
      {
        light,
        growth,
        lightMode,
        cycleStart,
        cycleFinish,
        syncClock,
      },
      this
    );
  }
}

class AukGardenCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = {};
    this._hass = undefined;
  }

  setConfig(config) {
    this._config = { ...config };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  _getPlantsSensors() {
    return Object.values(this._hass?.states ?? {}).filter(
      (state) =>
        state.entity_id.startsWith("sensor.") &&
        state.attributes?.entity_candidates,
    );
  }

  _render() {
    if (!this.shadowRoot || !this._hass) return;

    const sensors = this._getPlantsSensors();
    const plantsEntity =
      this._config.plants_entity ?? sensors[0]?.entity_id ?? "";

    const plantsState = this._hass.states[plantsEntity];
    const attributes = plantsState?.attributes ?? {};
    const mapping = attributes.entity_mapping ?? {};
    const candidates = attributes.entity_candidates ?? {};

    const sensorOptions = sensors
      .map(
        (sensor) => `
      <option
        value="${escapeHtml(sensor.entity_id)}"
        ${sensor.entity_id === plantsEntity ? "selected" : ""}
      >
        ${escapeHtml(sensor.attributes.friendly_name ?? sensor.entity_id)}
      </option>
    `,
      )
      .join("");

    const entityFields = Object.entries(ENTITY_FIELDS)
      .map(([key, label]) => {
        const configKey = `${key}_entity`;
        const selected = this._config[configKey] ?? mapping[key] ?? "";
        const options = [
          ...new Set([
            ...(candidates[key] ?? []),
            ...(selected ? [selected] : []),
          ]),
        ];

        return `
          <label>
            ${escapeHtml(label)}
            <select data-field="${configKey}">
              <option value="">Not configured</option>
              ${options
                .map(
                  (entityId) => `
                <option
                  value="${escapeHtml(entityId)}"
                  ${entityId === selected ? "selected" : ""}
                >
                  ${escapeHtml(entityId)}
                </option>
              `,
                )
                .join("")}
            </select>
          </label>
        `;
      })
      .join("");

    this.shadowRoot.innerHTML = `
      <link rel="stylesheet" href="${EDITOR_STYLES_URL}">

      <div class="editor">
        <label>
          Card title
          <input
            id="title"
            value="${escapeHtml(this._config.title ?? "Auk Garden")}"
          >
        </label>

        <label>
          Auk Garden plants sensor
          <select id="plants-entity">
            ${sensorOptions}
          </select>
        </label>

        <div>
          <h3>Auk Mini 2 entities</h3>
          <p>Automatically detected entities are selected by default.
          You can override any selection.</p>
        </div>

        ${entityFields}
      </div>
    `;

    this.shadowRoot
      .querySelector("#title")
      ?.addEventListener("change", (event) => {
        this._updateConfig({ title: event.target.value });
      });

    this.shadowRoot
      .querySelector("#plants-entity")
      ?.addEventListener("change", (event) => {
        this._updateConfig({
          plants_entity: event.target.value,
        });
      });

    this.shadowRoot.querySelectorAll("[data-field]").forEach((select) => {
      select.addEventListener("change", (event) => {
        this._updateConfig({
          [event.target.dataset.field]: event.target.value || undefined,
        });
      });
    });
  }

  _updateConfig(changes) {
    this._config = { ...this._config, ...changes };

    this.dispatchEvent(
      new CustomEvent("config-changed", {
        detail: { config: this._config },
        bubbles: true,
        composed: true,
      }),
    );
  }
}

if (!customElements.get("auk-garden-card-editor")) {
  customElements.define("auk-garden-card-editor", AukGardenCardEditor);
}

if (!customElements.get("auk-garden-card")) {
  customElements.define("auk-garden-card", AukGardenCard);
}

window.customCards = window.customCards || [];

window.customCards.push({
  type: "auk-garden-card",
  name: "Auk Garden",
  description: "Monitor and manage your Auk Mini 2 plants.",
  preview: true,
  documentationURL: "https://github.com/lucassevelin/auk-garden",
});
