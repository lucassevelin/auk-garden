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