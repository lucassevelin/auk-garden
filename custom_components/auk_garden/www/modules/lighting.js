import {
  escapeHtml,
  displayState,
  getTimeValue,
  renderStatusSelect,
} from "./helpers.js";

import { callHAService } from "./services.js";

/**
 * Render the light controls, lighting schedule and device clock status.
 */
export function renderLightControls({
  light,
  growth,
  lightMode,
  cycleStart,
  cycleFinish,
  cycleProgress,
  clockDrift,
  syncClock,
}) {
  const progressValue = Number(
    String(cycleProgress?.state ?? "").replace("%", "")
  );

  const progressPercent = Number.isFinite(progressValue)
    ? Math.max(0, Math.min(100, progressValue))
    : null;

  return `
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
  `;
}

/**
 * Attach event handlers for all light-related controls.
 */
export function bindLightControlEvents(
  root,
  hass,
  { light, growth, lightMode, cycleStart, cycleFinish, syncClock },
  timerOwner
) {
  // Synchronize device clock.
  root.querySelector("#sync-clock")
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
        await callHAService(hass, "button", "press", {
          entity_id: syncClock.entity_id,
        });

        button.textContent = "Clock sync requested";

        setTimeout(() => {
          button.disabled = false;
          button.textContent = "↻ Synchronize clock";
        }, 2500);
      } catch (error) {
        console.error("Auk Garden: Clock synchronization failed.", error);
        button.textContent = "Synchronization failed";
        button.disabled = false;
      }
    });

  // Toggle grow light.
  root.querySelector("#light-toggle")
    ?.addEventListener("click", async (event) => {
      const button = event.currentTarget;

      if (!light?.entity_id) return;

      button.disabled = true;

      try {
        await callHAService(hass, "light", "toggle", {
          entity_id: light.entity_id,
        });
      } catch (error) {
        console.error("Auk Garden: Light toggle failed.", error);
      } finally {
        button.disabled = false;
      }
    });

  // Change growth and light modes.
  root.querySelectorAll("[data-status-select]")
    .forEach((select) => {
      select.addEventListener("change", async (event) => {
        const key = event.currentTarget.dataset.statusSelect;
        const entity = key === "growth" ? growth : lightMode;

        if (!entity?.entity_id) {
          console.error(`Auk Garden: ${key} entity not found.`);
          return;
        }

        try {
          await callHAService(hass, "select", "select_option", {
            entity_id: entity.entity_id,
            option: event.currentTarget.value,
          });
        } catch (error) {
          console.error(`Auk Garden: ${key} update failed.`, error);
        }
      });
    });

  // Debounced schedule updates.
  timerOwner._cycleTimeTimers ??= {};

  const commitCycleTime = async (entity, value, label) => {
    if (!entity?.entity_id || !value) return;

    clearTimeout(timerOwner._cycleTimeTimers[label]);
    delete timerOwner._cycleTimeTimers[label];

    try {
      await callHAService(hass, "time", "set_value", {
        entity_id: entity.entity_id,
        time: `${value}:00`,
      });
    } catch (error) {
      console.error(`Auk Garden: ${label} update failed.`, error);
    }
  };

  const updateCycleTime = (entity, value, label) => {
    if (!entity?.entity_id || !value) return;

    clearTimeout(timerOwner._cycleTimeTimers[label]);

    timerOwner._cycleTimeTimers[label] = setTimeout(() => {
      commitCycleTime(entity, value, label);
    }, 1000);
  };

  const addCycleTimeListeners = (selector, entity, label) => {
    const input = root.querySelector(selector);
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