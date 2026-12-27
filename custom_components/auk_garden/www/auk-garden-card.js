/* Auk Garden custom card — initial MVP */
const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));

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

class AukGardenCard extends HTMLElement {
  static getConfigElement() {
    return document.createElement("auk-garden-card-editor");
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = {};
    this._hass = undefined;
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
    const mapping = attributes.entity_mapping ?? {};

    const getEntity = (key, legacyDefault) => {
      const entityId =
        this._config[`${key}_entity`] ??
        mapping[key] ??
        legacyDefault;

      return states[entityId];
    };

    const light = getEntity("light", "light.auk_mini_2");
    const growth = getEntity(
      "growth_mode",
      "select.auk_mini_2_growth_mode"
    );
    const lightMode = getEntity(
      "light_mode",
      "select.auk_mini_2_light_mode"
    );

    const cycleStart = getEntity("light_cycle_start");
    const cycleFinish = getEntity("light_cycle_finish");
    const cycleProgress = getEntity("light_cycle_progress");
    const clockDrift = getEntity("clock_drift");
    const syncClock = getEntity("sync_clock");

    const capitalize = (str) => {
      return str.charAt(0).toUpperCase() + str.slice(1)
    }

    const displayState = (entity) => {
      const state = entity?.state;
      return state && !["unknown", "unavailable"].includes(state)
        ? capitalize(state)
        : "—";
    };

    const sliceEntity = (entity, cutoff) => {
      const state = entity?.state;
      return state && !["unkown", "unavilable"].includes(state)
        ? state.substring(0, state.length - cutoff)
        : "-";
    }

    const progressValue = Number(
      String(cycleProgress?.state ?? "").replace("%", "")
    );

    const progressPercent = Number.isFinite(progressValue)
      ? Math.max(0, Math.min(100, progressValue))
      : null;

    const plantCards = plants.map((plant) => {
      const planted = plant.planted_on ? new Date(`${plant.planted_on}T00:00:00`) : null;
      const harvest = plant.expected_harvest ? new Date(`${plant.expected_harvest}T00:00:00`) : null;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const age = planted ? Math.max(0, Math.floor((today - planted) / 86400000)) : null;
      const total = planted && harvest ? Math.floor((harvest - planted) / 86400000) : null;
      const progress = total > 0 ? Math.max(0, Math.min(100, Math.round(age / total * 100))) : null;
      const daysLeft = harvest ? Math.max(0, Math.ceil((harvest - today) / 86400000)) : null;
      const photo = plant.photo
        ? `<img class="plant-photo" src="${escapeHtml(plant.photo)}" alt="${escapeHtml(plant.name)}">`
        : `<div class="plant-placeholder">🌱</div>`;

      return `
        <article class="plant">
          ${photo}
          <div class="plant-content">
            <div class="plant-heading">
              <div>
                <h3>${escapeHtml(plant.name)}</h3>
                <p>${escapeHtml(plant.variety || "Plant profile")}${plant.position ? ` · ${escapeHtml(plant.position)}` : ""}</p>
              </div>
              <button class="delete" data-remove="${escapeHtml(plant.id)}" title="Remove plant" aria-label="Remove ${escapeHtml(plant.name)}">×</button>
            </div>
            <div class="metrics">
              <span><b>${age ?? "—"}</b><small>Days growing</small></span>
              <span><b>${progress === null ? "—" : `${progress}%`}</b><small>Time progress</small></span>
              <span><b>${daysLeft ?? "—"}</b><small>Days to harvest</small></span>
            </div>
            <div class="track"><span style="width:${progress ?? 0}%"></span></div>
            <div class="dates">
              <span>${plant.planted_on ? `Planted ${escapeHtml(plant.planted_on)}` : "Planting date not set"}</span>
              <span>${plant.expected_harvest ? `Harvest ${escapeHtml(plant.expected_harvest)}` : "Harvest date not set"}</span>
            </div>
            ${plant.notes ? `<p class="notes">${escapeHtml(plant.notes)}</p>` : ""}
            <details>
              <summary>Edit plant</summary>
              <form class="edit-form" data-edit="${escapeHtml(plant.id)}">
                <label>Name<input name="name" value="${escapeHtml(plant.name)}" required></label>
                <label>Variety<input name="variety" value="${escapeHtml(plant.variety)}"></label>
                <label>Position<input name="position" value="${escapeHtml(plant.position)}"></label>
                <label>Planting date<input type="date" name="planted_on" value="${escapeHtml(plant.planted_on)}"></label>
                <label>Expected harvest<input type="date" name="expected_harvest" value="${escapeHtml(plant.expected_harvest)}"></label>
                <label>Photo URL or path<input name="photo" value="${escapeHtml(plant.photo)}"></label>
                <label>Notes<textarea name="notes">${escapeHtml(plant.notes)}</textarea></label>
                <button class="primary" type="submit">Save changes</button>
              </form>
            </details>
          </div>
        </article>`;
    }).join("");

    this.shadowRoot.innerHTML = `
      <style>
        :host { display:block; color:var(--primary-text-color); }
        ha-card { overflow:hidden; border-radius:24px; }
        .hero { padding:22px; color:white; background:linear-gradient(125deg,#294b35,#779b70); }
        .hero h2 { margin:0; font-size:25px; font-weight:650; }
        .hero p { margin:5px 0 0; opacity:.85; font-size:13px; }
        .status-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; padding:14px; }
        .status { background:var(--secondary-background-color); border-radius:14px; padding:12px; min-width:0; }
        .status small { display:block; color:var(--secondary-text-color); font-size:11px; margin-bottom:5px; }
        .status b { font-size:13px; overflow-wrap:anywhere; }
        .section { padding:4px 16px 16px; }
        .section-head { display:flex; align-items:center; justify-content:space-between; gap:10px; }
        h3 { margin:0; font-size:17px; }
        .muted { color:var(--secondary-text-color); font-size:12px; }
        .plant { margin-top:12px; border:1px solid var(--divider-color); border-radius:18px; overflow:hidden; }
        .plant-photo { display:block; width:100%; max-height:190px; object-fit:cover; }
        .plant-placeholder { height:90px; display:grid; place-items:center; font-size:38px; background:var(--secondary-background-color); }
        .plant-content { padding:14px; }
        .plant-heading { display:flex; justify-content:space-between; gap:10px; }
        .plant-heading h3 { font-size:17px; }
        .plant-heading p { margin:4px 0 0; color:var(--secondary-text-color); font-size:12px; }
        button { font:inherit; cursor:pointer; border:0; border-radius:12px; padding:9px 13px; }
        .primary { color:white; background:#668c60; font-weight:600; }
        .delete { background:var(--secondary-background-color); color:var(--primary-text-color); font-size:20px; line-height:1; }
        .metrics { display:grid; grid-template-columns:repeat(3,1fr); text-align:center; gap:5px; margin:16px 0 10px; }
        .metrics b { display:block; font-size:21px; }
        .metrics small { display:block; color:var(--secondary-text-color); font-size:10px; }
        .track { height:8px; border-radius:20px; background:var(--secondary-background-color); overflow:hidden; }
        .track span { display:block; height:100%; background:#83a978; border-radius:20px; }
        .dates { display:flex; justify-content:space-between; gap:8px; margin-top:8px; color:var(--secondary-text-color); font-size:10px; }
        .notes { font-size:12px; white-space:pre-wrap; }
        details { margin-top:12px; border-top:1px solid var(--divider-color); padding-top:10px; }
        summary { cursor:pointer; font-size:13px; color:var(--primary-color); }
        form { display:grid; gap:9px; margin-top:12px; }
        label { display:grid; gap:4px; font-size:12px; color:var(--secondary-text-color); }
        input, textarea { box-sizing:border-box; width:100%; padding:10px; border-radius:10px; border:1px solid var(--divider-color); background:var(--card-background-color); color:var(--primary-text-color); font:inherit; }
        textarea { min-height:65px; resize:vertical; }
        .add { padding:16px; border-top:1px solid var(--divider-color); }
        .add summary { font-weight:600; }
        .empty { padding:24px 12px; text-align:center; color:var(--secondary-text-color); }
        @media (max-width:420px) { .status-grid { grid-template-columns:1fr 1fr; } .dates { flex-direction:column; } }
        .schedule {
          padding:16px;
          border-top:1px solid var(--divider-color);
        }
        .schedule-grid {
          display:grid;
          grid-template-columns:repeat(2,1fr);
          gap:12px;
          margin:14px 0;
        }
        .schedule-item {
          background:var(--secondary-background-color);
          border-radius:14px;
          padding:12px;
        }
        .schedule-item small {
          display:block;
          color:var(--secondary-text-color);
          font-size:11px;
          margin-bottom:5px;
        }
        .schedule-item b {
          font-size:20px;
        }
        .progress-track {
          height:9px;
          background:var(--secondary-background-color);
          border-radius:20px;
          overflow:hidden;
          margin:8px 0;
        }
        .progress-track span {
          display:block;
          height:100%;
          background:#83a978;
          border-radius:20px;
        }
        .next-events {
          display:grid;
          gap:8px;
          margin-top:14px;
        }
        .next-event {
          display:flex;
          justify-content:space-between;
          gap:10px;
          font-size:12px;
        }
        .device-status {
          padding:16px;
          border-top:1px solid var(--divider-color);
        }
        .device-row {
          display:flex;
          align-items:center;
          justify-content:space-between;
          gap:10px;
          padding:10px 0;
          font-size:13px;
        }
        .device-row span {
          color:var(--secondary-text-color);
        }
        .sync-button {
          width:100%;
          margin-top:8px;
          color:var(--primary-text-color);
          background:var(--secondary-background-color);
          font-weight:600;
        }
        .sync-button:disabled {
          opacity:.5;
          cursor:not-allowed;
        }
      </style>
      <ha-card>
        <div class="hero">
          <h2>${escapeHtml(this._config.title)}</h2>
          <p>Indoor growing companion</p>
        </div>
        <div class="status-grid">
          <div class="status"><small>Grow light</small><b>${escapeHtml(displayState(light))}</b></div>
          <div class="status"><small>Growth mode</small><b>${escapeHtml(displayState(growth))}</b></div>
          <div class="status"><small>Light mode</small><b>${escapeHtml(displayState(lightMode))}</b></div>
        </div>
        <section class="schedule">
          <h3>Lighting schedule</h3>

          <div class="schedule-grid">
            <div class="schedule-item">
              <small>Lights turn on</small>
              <b>${escapeHtml(sliceEntity(cycleStart, 3))}</b>
            </div>
            <div class="schedule-item">
              <small>Lights turn off</small>
              <b>${escapeHtml(sliceEntity(cycleFinish, 3))}</b>
            </div>
          </div>

          <div class="section-head">
            <span class="muted">Today's light cycle</span>
            <b>${progressPercent === null
              ? escapeHtml(displayState(cycleProgress))
              : `${progressPercent}%`}</b>
          </div>

          <div class="progress-track">
            <span style="width:${progressPercent ?? 0}%"></span>
          </div>
        </section>
                <section class="device-status">
          <h3>Device status</h3>

          <div class="device-row">
            <span>Clock drift</span>
            <b>${escapeHtml(displayState(clockDrift))} sec</b>
          </div>

          <button
            class="sync-button"
            id="sync-clock"
            ${!syncClock || ["unknown", "unavailable"].includes(syncClock.state)
              ? "disabled"
              : "disabled"}
          >
            ↻ Synchronize clock
          </button>
        </section>
        <section class="section">
          <div class="section-head">
            <div><h3>Your plants</h3><span class="muted">${plants.length} growing record${plants.length === 1 ? "" : "s"}</span></div>
          </div>
          ${plantCards || `<div class="empty">No plants yet. Add your first plant below.</div>`}
        </section>
        <section class="add">
          <details>
            <summary>＋ Add a plant</summary>
            <form id="add-form">
              <label>Plant name<input name="name" placeholder="e.g. Basil" required></label>
              <label>Variety<input name="variety" placeholder="e.g. Genovese"></label>
              <label>Growing position<input name="position" placeholder="e.g. Position 1"></label>
              <label>Planting date<input type="date" name="planted_on"></label>
              <label>Expected harvest<input type="date" name="expected_harvest"></label>
              <label>Photo URL or path<input name="photo" placeholder="/local/auk-basil.jpg"></label>
              <label>Notes<textarea name="notes" placeholder="Observations, care notes..."></textarea></label>
              <button class="primary" type="submit">Add plant</button>
            </form>
          </details>
        </section>
      </ha-card>`;

    this.shadowRoot.querySelector("#add-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(event.currentTarget).entries());
      this._callService("add_plant", data);
      event.currentTarget.reset();
      event.currentTarget.closest("details").open = false;
    });

    this.shadowRoot.querySelectorAll(".edit-form").forEach((form) => {
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const data = Object.fromEntries(new FormData(form).entries());
        this._callService("update_plant", { plant_id: form.dataset.edit, ...data });
      });
    });

    this.shadowRoot.querySelectorAll("[data-remove]").forEach((button) => {
      button.addEventListener("click", () => {
        if (window.confirm("Remove this plant from Auk Garden?")) {
          this._callService("remove_plant", { plant_id: button.dataset.remove });
        }
      });
    });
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
        state.attributes?.entity_candidates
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

    const sensorOptions = sensors.map((sensor) => `
      <option
        value="${escapeHtml(sensor.entity_id)}"
        ${sensor.entity_id === plantsEntity ? "selected" : ""}
      >
        ${escapeHtml(sensor.attributes.friendly_name ?? sensor.entity_id)}
      </option>
    `).join("");

    const entityFields = Object.entries(ENTITY_FIELDS).map(
      ([key, label]) => {
        const configKey = `${key}_entity`;
        const selected = this._config[configKey] ?? mapping[key] ?? "";
        const options = [...new Set([
          ...(candidates[key] ?? []),
          ...(selected ? [selected] : []),
        ])];

        return `
          <label>
            ${escapeHtml(label)}
            <select data-field="${configKey}">
              <option value="">Not configured</option>
              ${options.map((entityId) => `
                <option
                  value="${escapeHtml(entityId)}"
                  ${entityId === selected ? "selected" : ""}
                >
                  ${escapeHtml(entityId)}
                </option>
              `).join("")}
            </select>
          </label>
        `;
      }
    ).join("");

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          color: var(--primary-text-color);
        }

        .editor {
          display: grid;
          gap: 16px;
        }

        label {
          display: grid;
          gap: 6px;
          font-size: 13px;
        }

        input, select {
          box-sizing: border-box;
          width: 100%;
          padding: 10px;
          border: 1px solid var(--divider-color);
          border-radius: 8px;
          background: var(--card-background-color);
          color: var(--primary-text-color);
          font: inherit;
        }

        h3 {
          margin: 0 0 4px;
          font-size: 15px;
        }

        p {
          margin: 0;
          color: var(--secondary-text-color);
          font-size: 12px;
        }
      </style>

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

    this.shadowRoot.querySelector("#title")
      ?.addEventListener("change", (event) => {
        this._updateConfig({ title: event.target.value });
      });

    this.shadowRoot.querySelector("#plants-entity")
      ?.addEventListener("change", (event) => {
        this._updateConfig({
          plants_entity: event.target.value,
        });
      });

    this.shadowRoot.querySelectorAll("[data-field]")
      .forEach((select) => {
        select.addEventListener("change", (event) => {
          this._updateConfig({
            [event.target.dataset.field]: event.target.value || undefined,
          });
        });
      });
    
    this.shadowRoot.querySelector("#sync-clock")
      ?.addEventListener("click", async (event) => {
        const button = event.currentTarget;

        if (!syncClock?.entity_id) {
          console.error("Auk Garden: Sync clock entity not found.");
          button.textContent = "Clock entity not found";
          return;
        }

        button.disabled = true;
        button.textContent = "Synchronizing…";

        try {
          await this._hass.callService("button", "press", {
            entity_id: syncClock.entity_id,
          });

          button.textContent = "Clock sync requested";
        } catch (error) {
          console.error("Auk Garden: Clock synchronization failed.", error);
          button.textContent = "Synchronization failed";
          button.disabled = false;
        }
      });
  }

  _updateConfig(changes) {
    this._config = { ...this._config, ...changes };

    this.dispatchEvent(
      new CustomEvent("config-changed", {
        detail: { config: this._config },
        bubbles: true,
        composed: true,
      })
    );
  }
}

if (!customElements.get("auk-garden-card-editor")) {
  customElements.define(
    "auk-garden-card-editor",
    AukGardenCardEditor
  );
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
