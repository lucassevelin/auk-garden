/**
 * Centralized Home Assistant service calls.
 */

export function callHAService(hass, domain, service, data = {}) {
  if (!hass?.callService) {
    return Promise.reject(
      new Error("Home Assistant service interface is unavailable.")
    );
  }

  return hass.callService(domain, service, data);
}

/**
 * Call an Auk Garden integration service.
 */
export function callAukGardenService(hass, service, data = {}) {
  return callHAService(hass, "auk_garden", service, data);
}