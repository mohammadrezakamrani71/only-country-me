const BLOCK_RULE_ID = 1;
const ALLOW_COUNTRY_IS_ID = 2;
const ALLOW_GEOJS_ID = 3;
const ALARM_NAME = "only-country-me-check";

const ALL_RESOURCE_TYPES = [
  "main_frame",
  "sub_frame",
  "stylesheet",
  "script",
  "image",
  "font",
  "object",
  "xmlhttprequest",
  "ping",
  "csp_report",
  "media",
  "websocket",
  "webtransport",
  "webbundle",
  "other"
];

const DEFAULT_STATE = {
  enabled: false,
  allowedCountry: "IT",
  killSwitchActive: false,
  lastIp: null,
  lastCountry: null,
  lastCheckedAt: null,
  lastError: null
};

async function getState() {
  const stored = await chrome.storage.local.get(DEFAULT_STATE);
  return { ...DEFAULT_STATE, ...stored };
}

async function setKillSwitch(active) {
  if (active) {
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: [BLOCK_RULE_ID, ALLOW_COUNTRY_IS_ID, ALLOW_GEOJS_ID],
      addRules: [
        {
          id: BLOCK_RULE_ID,
          priority: 1,
          action: { type: "block" },
          condition: {
            urlFilter: "*",
            resourceTypes: ALL_RESOURCE_TYPES
          }
        },
        {
          id: ALLOW_COUNTRY_IS_ID,
          priority: 2,
          action: { type: "allow" },
          condition: {
            urlFilter: "||api.country.is/",
            resourceTypes: ["xmlhttprequest", "other"]
          }
        },
        {
          id: ALLOW_GEOJS_ID,
          priority: 2,
          action: { type: "allow" },
          condition: {
            urlFilter: "||get.geojs.io/",
            resourceTypes: ["xmlhttprequest", "other"]
          }
        }
      ]
    });
  } else {
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: [BLOCK_RULE_ID, ALLOW_COUNTRY_IS_ID, ALLOW_GEOJS_ID]
    });
  }
}

async function setWebRTCProtection(enable) {
  try {
    if (enable) {
      await chrome.privacy.network.webRTCIPHandlingPolicy.set({
        value: "disable_non_proxied_udp"
      });
    } else {
      await chrome.privacy.network.webRTCIPHandlingPolicy.clear({});
    }
  } catch (err) {
    console.warn("WebRTC policy update skipped:", err);
  }
}

async function fetchGeoIp() {
  const endpoints = [
    {
      url: "https://api.country.is/",
      parse: (data) => ({ ip: data.ip || null, country: (data.country || "").toUpperCase() })
    },
    {
      url: "https://get.geojs.io/v1/ip/country.json",
      parse: (data) => ({ ip: data.ip || null, country: (data.country || "").toUpperCase() })
    }
  ];

  let lastErr = "GeoIP lookup failed";
  for (const ep of endpoints) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const resp = await fetch(ep.url, { cache: "no-store", signal: controller.signal });
      clearTimeout(timer);
      if (!resp.ok) {
        lastErr = `HTTP ${resp.status} from ${ep.url}`;
        continue;
      }
      const json = await resp.json();
      const parsed = ep.parse(json);
      if (parsed.country && parsed.country.length === 2) {
        return parsed;
      }
      lastErr = `Invalid GeoIP payload from ${ep.url}`;
    } catch (err) {
      clearTimeout(timer);
      lastErr = err?.message || String(err);
    }
  }
  throw new Error(lastErr);
}

async function updateBadge(state) {
  if (!state.enabled) {
    await chrome.action.setBadgeText({ text: "OFF" });
    await chrome.action.setBadgeBackgroundColor({ color: "#64748b" });
    return;
  }
  if (state.killSwitchActive) {
    await chrome.action.setBadgeText({ text: "BLK" });
    await chrome.action.setBadgeBackgroundColor({ color: "#dc2626" });
  } else {
    await chrome.action.setBadgeText({ text: state.allowedCountry || "OK" });
    await chrome.action.setBadgeBackgroundColor({ color: "#16a34a" });
  }
}

async function evaluateConnection() {
  const state = await getState();
  if (!state.enabled) {
    await setKillSwitch(false);
    await setWebRTCProtection(false);
    const updated = { ...state, killSwitchActive: false, lastError: null };
    await chrome.storage.local.set(updated);
    await updateBadge(updated);
    return updated;
  }

  await setWebRTCProtection(true);

  try {
    const { ip, country } = await fetchGeoIp();
    const matches = country === state.allowedCountry.toUpperCase();
    await setKillSwitch(!matches);
    const updated = {
      ...state,
      lastIp: ip,
      lastCountry: country,
      lastCheckedAt: new Date().toISOString(),
      killSwitchActive: !matches,
      lastError: null
    };
    await chrome.storage.local.set(updated);
    await updateBadge(updated);
    return updated;
  } catch (err) {
    // Fail-closed: block traffic if GeoIP cannot be verified
    await setKillSwitch(true);
    const updated = {
      ...state,
      lastCheckedAt: new Date().toISOString(),
      killSwitchActive: true,
      lastError: err?.message || "GeoIP check failed"
    };
    await chrome.storage.local.set(updated);
    await updateBadge(updated);
    return updated;
  }
}

async function ensureAlarm() {
  const existing = await chrome.alarms.get(ALARM_NAME);
  if (!existing) {
    chrome.alarms.create(ALARM_NAME, { periodInMinutes: 0.5 });
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  await ensureAlarm();
  await evaluateConnection();
});

chrome.runtime.onStartup.addListener(async () => {
  await ensureAlarm();
  await evaluateConnection();
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === ALARM_NAME) {
    await evaluateConnection();
  }
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === "CHECK_NOW" || msg?.type === "SETTINGS_UPDATED") {
    evaluateConnection().then(sendResponse);
    return true;
  }
  return false;
});
