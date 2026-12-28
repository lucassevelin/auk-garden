import { escapeHtml } from "./helpers.js";
import { callAukGardenService } from "./services.js";

export const renderGrowingContent = ({
  plants = [],
  catalogue = [],
  containers = [],
  pairs = [],
  cycles = [],
}) => {
  // Plant cards
  const plantCards = plants.map((plant) => {
    const planted = plant.planted_on
      ? new Date(`${plant.planted_on}T00:00:00`)
      : null;

    const harvest = plant.expected_harvest
      ? new Date(`${plant.expected_harvest}T00:00:00`)
      : null;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const age = planted
      ? Math.max(0, Math.floor((today - planted) / 86400000))
      : null;

    const total = planted && harvest
      ? Math.floor((harvest - planted) / 86400000)
      : null;

    const progress = total > 0
      ? Math.max(0, Math.min(100, Math.round(age / total * 100)))
      : null;

    const daysLeft = harvest
      ? Math.max(0, Math.ceil((harvest - today) / 86400000))
      : null;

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

  // Container grouping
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

  // Container cards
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

  // Pair controls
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

  return {
    plantCards,
    containerCards,
    pairControls,
    containerCount: containerGroups.length,
  };
};


// Plant and container event handlers
export const bindGrowingEvents = (root, hass) => {
  root.querySelectorAll(".plant-container-form")
    .forEach((form) => {
      form.addEventListener("submit", (event) => {
        event.preventDefault();

        const data = Object.fromEntries(
          new FormData(form).entries()
        );

        callAukGardenService(hass, "plant_container", {
          container_id: Number(form.dataset.container),
          plant_id: data.plant_id,
          ...(data.planted_on ? { planted_on: data.planted_on } : {}),
        });
      });
    });

  root.querySelectorAll("[data-toggle-pair]")
    .forEach((button) => {
      button.addEventListener("click", () => {
        callAukGardenService(hass, "set_pair_linked", {
          pair_id: button.dataset.togglePair,
          linked: button.dataset.linked !== "true",
        });
      });
    });

  root.querySelectorAll("[data-harvest]")
    .forEach((button) => {
      button.addEventListener("click", () => {
        callAukGardenService(hass, "harvest", {
          container_id: Number(button.dataset.harvest),
          record_harvest: true,
        });
      });
    });

  root.querySelectorAll("[data-finish]")
    .forEach((button) => {
      button.addEventListener("click", () => {
        if (!window.confirm(
          "Finish this growing cycle and make the container available?"
        )) return;

        callAukGardenService(hass, "finish_growing", {
          container_id: Number(button.dataset.finish),
          record_harvest: true,
        });
      });
    });

  root.querySelector("#add-definition-form")
    ?.addEventListener("submit", (event) => {
      event.preventDefault();

      const data = Object.fromEntries(
        new FormData(event.currentTarget).entries()
      );

      callAukGardenService(hass, "add_plant_definition", {
        name: data.name,
        variety: data.variety,
        days_to_first_sprouts: Number(data.days_to_first_sprouts),
        days_to_first_harvest: Number(data.days_to_first_harvest),
        lifespan_days: Number(data.lifespan_days),
      });

      event.currentTarget.reset();
      event.currentTarget.closest("details").open = false;
    });

  root.querySelectorAll(".edit-form").forEach((form) => {
    form.addEventListener("submit", (event) => {
      event.preventDefault();

      const data = Object.fromEntries(
        new FormData(form).entries()
      );

      callAukGardenService(hass, "update_plant", {
        plant_id: form.dataset.edit,
        ...data,
      });
    });
  });

  root.querySelectorAll("[data-remove]").forEach((button) => {
    button.addEventListener("click", () => {
      if (window.confirm("Remove this plant from Auk Garden?")) {
        callAukGardenService(hass, "remove_plant", {
          plant_id: button.dataset.remove,
        });
      }
    });
  });
};