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

const CARD_STYLES_URL = new URL(
  "./styles/card.css",
  import.meta.url
).href;

const EDITOR_STYLES_URL = new URL(
  "./styles/editor.css",
  import.meta.url
).href;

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
    const catalogue = attributes.plant_catalogue ?? [];
    const containers = attributes.containers ?? [];
    const pairs = attributes.container_pairs ?? [];
    const cycles = attributes.growing_cycles ?? [];
    const mapping = attributes.entity_mapping ?? {};

    const getEntity = (key, legacyDefault) => {
      const entityId =
        this._config[`${key}_entity`] ??
        mapping[key] ??
        legacyDefault;

      return states[entityId];
    };

    const getSelectOptions = (entity) =>
      (entity?.attributes?.options ?? []).map((option) => `
        <option
          value="${escapeHtml(option)}"
          ${entity.state === option ? "selected" : ""}
        >
          ${escapeHtml(option)}
        </option>
      `).join("");

    const getTimeValue = (entity) => {
      const value = entity?.state;

      return value && !["unknown", "unavailable"].includes(value)
        ? value.slice(0, 5)
        : "";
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

    const deviceEntities = [light, growth, lightMode].filter(Boolean);

    const isConnected =
      deviceEntities.length > 0 &&
      deviceEntities.every(
        (entity) => !["unknown", "unavailable"].includes(entity.state)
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

    const renderStatusSelect = (entity, label, key) => {
      const options = entity?.attributes?.options ?? [];
      const available = entity &&
        !["unknown", "unavailable"].includes(entity.state);

      return `
        <div class="status">
          <small>${label}</small>
          <select
            class="status-select"
            data-status-select="${key}"
            ${!available || !options.length ? "disabled" : ""}
          >
            ${options.map((option) => `
              <option
                value="${escapeHtml(option)}"
                ${option === entity.state ? "selected" : ""}
              >
                ${escapeHtml(capitalize(option))}
              </option>
            `).join("")}
          </select>
        </div>
      `;
    };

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

        const pairMap = Object.fromEntries(
      pairs.map((pair) => [pair.id, pair])
    );

    const cycleMap = Object.fromEntries(
      cycles.map((cycle) => [cycle.id, cycle])
    );

    const containerGroups = [];
    const processedContainers = new Set();

    [...containers]
      .sort((a, b) => a.id - b.id)
      .forEach((container) => {
        if (processedContainers.has(container.id)) return;

        const pair = pairMap[container.pair_id];
        const ids = pair?.linked
          ? container.pair_id.split("-").map(Number)
          : [container.id];

        ids.forEach((id) => processedContainers.add(id));

        containerGroups.push({
          ids,
          label: ids.length > 1
            ? `Containers ${ids.join(" + ")}`
            : `Container ${container.id}`,
          cycle: cycleMap[container.active_cycle_id] ?? null,
        });
      });

    const containerCards = containerGroups.map((group) => {
      const cycle = group.cycle;
      const containerId = group.ids[0];

      const options = catalogue.map((plant) => `
        <option value="${escapeHtml(plant.id)}">
          ${escapeHtml(plant.name)}${plant.variety
            ? ` – ${escapeHtml(plant.variety)}`
            : ""}
        </option>
      `).join("");

      const content = cycle
        ? `
          <div class="growing-plant">
            <h4>${escapeHtml(cycle.plant_name)}</h4>
            <p>${escapeHtml(cycle.variety || "Plant")}</p>
            <div class="growth-dates">
              <span>Planted</span>
              <b>${escapeHtml(cycle.planted_on?.slice(0, 10) ?? "—")}</b>
              <span>First sprouts expected</span>
              <b>${escapeHtml(cycle.expected_first_sprouts ?? "—")}</b>
              <span>First harvest expected</span>
              <b>${escapeHtml(cycle.expected_first_harvest ?? "—")}</b>
              <span>Expected end of life</span>
              <b>${escapeHtml(cycle.expected_end_of_life ?? "—")}</b>
              <span>Last harvested</span>
              <b>${escapeHtml(cycle.last_harvested ?? "Not harvested")}</b>
            </div>
            <p class="muted">
              ${cycle.harvest_history?.length ?? 0} harvest(s) recorded
            </p>
            <div class="container-actions">
              <button class="primary" data-harvest="${containerId}">
                Harvest
              </button>
              <button class="secondary" data-finish="${containerId}">
                Finish growing
              </button>
            </div>
          </div>
        `
        : `
          <form class="plant-container-form" data-container="${containerId}">
            <label>
              Choose a plant
              <select name="plant_id" required>
                <option value="">Select a plant…</option>
                ${options}
              </select>
            </label>
            <label>
              Planting date
              <input type="date" name="planted_on">
            </label>
            <button class="primary" type="submit">
              Start growing
            </button>
          </form>
        `;

      return `
        <article class="container-card">
          <div class="container-heading">
            <h4>${escapeHtml(group.label)}</h4>
            <span class="container-status ${cycle ? "occupied" : "empty-status"}">
              ${cycle ? "Growing" : "Empty"}
            </span>
          </div>
          ${content}
        </article>
      `;
    }).join("");

    const pairControls = ["1-2", "3-4"].map((pairId) => {
      const pair = pairMap[pairId] ?? { linked: false };
      const ids = pairId.split("-").map(Number);
      const occupied = ids.some((id) => {
        const container = containers.find((item) => item.id === id);
        return container?.active_cycle_id;
      });

      return `
        <div class="pair-control">
          <div>
            <b>Containers ${pairId.replace("-", " & ")}</b>
            <small>${pair.linked
              ? "Linked – growing as one unit"
              : "Independent containers"}</small>
          </div>
          <button
            class="secondary"
            data-toggle-pair="${pairId}"
            data-linked="${pair.linked}"
            ${occupied ? "disabled" : ""}
          >
            ${pair.linked ? "Unlink" : "Link"}
          </button>
        </div>
      `;
    }).join("");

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
        <div class="status-grid">
          <div class="status">
            <small>Grow light</small>
            <button
              class="light-toggle ${light?.state === "on" ? "is-on" : ""}"
              id="light-toggle"
              aria-pressed="${light?.state === "on"}"
              ${!light || ["unknown", "unavailable"].includes(light.state)
                ? "disabled"
                : ""}
            >
              ${escapeHtml(displayState(light))}
            </button>
          </div>

          ${renderStatusSelect(growth, "Growth mode", "growth")}
          ${renderStatusSelect(lightMode, "Light mode", "light-mode")}
        </div>
        <section class="schedule">
          <h3>Lighting schedule</h3>

          <div class="schedule-grid">
            <label class="schedule-item">
              <small>Lights turn on</small>
              <input
                type="time"
                id="cycle-start"
                value="${escapeHtml(getTimeValue(cycleStart))}"
                ${!cycleStart ? "disabled" : ""}
              >
            </label>

            <label class="schedule-item">
              <small>Lights turn off</small>
              <input
                type="time"
                id="cycle-finish"
                value="${escapeHtml(getTimeValue(cycleFinish))}"
                ${!cycleFinish ? "disabled" : ""}
              >
            </label>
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

          <p class="muted">
            Changes are applied directly to your AUK Mini 2.
          </p>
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
              : ""}
          >
            ↻ Synchronize clock
          </button>
        </section>
        <section class="section">
          <div class="section-head">
            <div>
              <h3>Growing containers</h3>
              <span class="muted">
                Four containers · ${containerGroups.length} growing unit(s)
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

    this.shadowRoot.querySelectorAll(".plant-container-form")
      .forEach((form) => {
        form.addEventListener("submit", (event) => {
          event.preventDefault();

          const data = Object.fromEntries(
            new FormData(form).entries()
          );

          this._callService("plant_container", {
            container_id: Number(form.dataset.container),
            plant_id: data.plant_id,
            ...(data.planted_on ? { planted_on: data.planted_on } : {}),
          });
        });
      });

    this.shadowRoot.querySelectorAll("[data-toggle-pair]")
      .forEach((button) => {
        button.addEventListener("click", () => {
          this._callService("set_pair_linked", {
            pair_id: button.dataset.togglePair,
            linked: button.dataset.linked !== "true",
          });
        });
      });

    this.shadowRoot.querySelectorAll("[data-harvest]")
      .forEach((button) => {
        button.addEventListener("click", () => {
          this._callService("harvest", {
            container_id: Number(button.dataset.harvest),
            record_harvest: true,
          });
        });
      });

    this.shadowRoot.querySelectorAll("[data-finish]")
      .forEach((button) => {
        button.addEventListener("click", () => {
          if (!window.confirm(
            "Finish this growing cycle and make the container available?"
          )) return;

          this._callService("finish_growing", {
            container_id: Number(button.dataset.finish),
            record_harvest: true,
          });
        });
      });

    this.shadowRoot.querySelector("#add-definition-form")
      ?.addEventListener("submit", (event) => {
        event.preventDefault();

        const data = Object.fromEntries(
          new FormData(event.currentTarget).entries()
        );

        this._callService("add_plant_definition", {
          name: data.name,
          variety: data.variety,
          days_to_first_sprouts: Number(data.days_to_first_sprouts),
          days_to_first_harvest: Number(data.days_to_first_harvest),
          lifespan_days: Number(data.lifespan_days),
        });

        event.currentTarget.reset();
        event.currentTarget.closest("details").open = false;
      });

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

    // Toggle grow light
    this.shadowRoot.querySelector("#light-toggle")
      ?.addEventListener("click", async (event) => {
        const button = event.currentTarget;

        if (!light?.entity_id) return;

        const service = light.state === "on"
          ? "turn_off"
          : "turn_on";

        button.disabled = true;

        try {
          await this._hass.callService("light", service, {
            entity_id: light.entity_id,
          });
        } catch (error) {
          console.error("Auk Garden: Light control failed.", error);
          button.disabled = false;
        }
      });

    // Change light mode
    this.shadowRoot.querySelector("#light-mode")
      ?.addEventListener("change", async (event) => {
        if (!lightMode?.entity_id) return;

        const value = event.target.value;

        try {
          await this._hass.callService("select", "select_option", {
            entity_id: lightMode.entity_id,
            option: value,
          });
        } catch (error) {
          console.error("Auk Garden: Light mode change failed.", error);
        }
      });

    // Change growth mode
    this.shadowRoot.querySelector("#growth-mode")
      ?.addEventListener("change", async (event) => {
        if (!growth?.entity_id) return;

        const value = event.target.value;

        try {
          await this._hass.callService("select", "select_option", {
            entity_id: growth.entity_id,
            option: value,
          });
        } catch (error) {
          console.error("Auk Garden: Growth mode change failed.", error);
        }
      });

    // Debounced lighting schedule updates
    this._cycleTimeTimers ??= {};

    const commitCycleTime = async (entity, value, label) => {
      if (!entity?.entity_id || !value) return;

      clearTimeout(this._cycleTimeTimers[label]);
      delete this._cycleTimeTimers[label];

      try {
        await this._hass.callService("time", "set_value", {
          entity_id: entity.entity_id,
          time: `${value}:00`,
        });
      } catch (error) {
        console.error(`Auk Garden: ${label} update failed.`, error);
      }
    };

    const updateCycleTime = (entity, value, label) => {
      if (!entity?.entity_id || !value) return;

      clearTimeout(this._cycleTimeTimers[label]);

      this._cycleTimeTimers[label] = setTimeout(() => {
        commitCycleTime(entity, value, label);
      }, 1000);
    };

    const addCycleTimeListeners = (selector, entity, label) => {
      const input = this.shadowRoot.querySelector(selector);
      if (!input) return;

      input.addEventListener("input", (event) => {
        updateCycleTime(entity, event.target.value, label);
      });

      input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          commitCycleTime(entity, event.target.value, label);
        }
      });
};

addCycleTimeListeners("#cycle-start", cycleStart, "Cycle start");
addCycleTimeListeners("#cycle-finish", cycleFinish, "Cycle finish");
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

    // Grow light toggle
    this.shadowRoot.querySelector("#light-toggle")
      ?.addEventListener("click", async (event) => {
        const button = event.currentTarget;

        button.disabled = true;

        try {
          await this._hass.callService("light", "toggle", {
            entity_id: light.entity_id,
          });
        } catch (error) {
          console.error("Auk Garden: Light toggle failed.", error);
        } finally {
          button.disabled = false;
        }
      });

    // Growth and light mode selectors
    this.shadowRoot.querySelectorAll("[data-status-select]")
      .forEach((select) => {
        select.addEventListener("change", async (event) => {
          const key = event.currentTarget.dataset.statusSelect;
          const entity = key === "growth" ? growth : lightMode;

          if (!entity?.entity_id) return;

          try {
            await this._hass.callService("select", "select_option", {
              entity_id: entity.entity_id,
              option: event.currentTarget.value,
            });
          } catch (error) {
            console.error(`Auk Garden: ${key} update failed.`, error);
          }
        });
      });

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
