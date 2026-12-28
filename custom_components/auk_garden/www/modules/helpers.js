export const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[char]));

export const capitalize = (value) => {
  const str = String(value ?? "");
  return str.charAt(0).toUpperCase() + str.slice(1);
};

export const displayState = (entity) => {
  const state = entity?.state;

  return state && !["unknown", "unavailable"].includes(state)
    ? capitalize(state)
    : "—";
};

export const getTimeValue = (entity) => {
  const value = entity?.state;

  return value && !["unknown", "unavailable"].includes(value)
    ? value.slice(0, 5)
    : "";
};

export const renderStatusSelect = (entity, label, key) => {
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