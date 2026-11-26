const enabledToggle = document.getElementById("enabledToggle");
const countrySelect = document.getElementById("countrySelect");
const customCountryWrap = document.getElementById("customCountryWrap");
const customCountryInput = document.getElementById("customCountryInput");
const checkNowBtn = document.getElementById("checkNowBtn");
const statusBanner = document.getElementById("statusBanner");
const statusTitle = document.getElementById("statusTitle");
const statusDesc = document.getElementById("statusDesc");
const currentIp = document.getElementById("currentIp");
const currentCountry = document.getElementById("currentCountry");
const lastChecked = document.getElementById("lastChecked");
const webrtcState = document.getElementById("webrtcState");

const PRESET_COUNTRIES = new Set([
  "IT", "DE", "NL", "GB", "FR", "CH", "AE", "TR", "FI", "SE", "SG", "US"
]);

function renderState(state) {
  enabledToggle.checked = Boolean(state.enabled);

  const code = (state.allowedCountry || "IT").toUpperCase();
  if (PRESET_COUNTRIES.has(code)) {
    countrySelect.value = code;
    customCountryWrap.classList.add("hidden");
  } else {
    countrySelect.value = "CUSTOM";
    customCountryWrap.classList.remove("hidden");
    customCountryInput.value = code;
  }

  currentIp.textContent = state.lastIp || "—";
  currentCountry.textContent = state.lastCountry || "—";
  webrtcState.textContent = state.enabled ? "ON" : "OFF";

  if (state.lastCheckedAt) {
    const dt = new Date(state.lastCheckedAt);
    lastChecked.textContent = `Checked: ${dt.toLocaleTimeString()}`;
  } else {
    lastChecked.textContent = "Last check: never";
  }

  statusBanner.classList.remove("banner-off", "banner-ok", "banner-blocked");
  if (!state.enabled) {
    statusBanner.classList.add("banner-off");
    statusTitle.textContent = "Protection Disabled";
    statusDesc.textContent = "Browser traffic is unrestricted.";
  } else if (state.killSwitchActive) {
    statusBanner.classList.add("banner-blocked");
    statusTitle.textContent = "KILL SWITCH ACTIVE";
    statusDesc.textContent = state.lastError
      ? `Fail-closed (${state.lastError})`
      : `Country ${state.lastCountry || "?"} != ${code}. Traffic blocked.`;
  } else {
    statusBanner.classList.add("banner-ok");
    statusTitle.textContent = `Protected (${code} Verified)`;
    statusDesc.textContent = "Traffic allowed — IP matches target country.";
  }
}

async function saveAndRefresh(patch) {
  await chrome.storage.local.set(patch);
  const updated = await chrome.runtime.sendMessage({ type: "SETTINGS_UPDATED" });
  if (updated) renderState(updated);
}

enabledToggle.addEventListener("change", () => {
  saveAndRefresh({ enabled: enabledToggle.checked });
});

countrySelect.addEventListener("change", () => {
  if (countrySelect.value === "CUSTOM") {
    customCountryWrap.classList.remove("hidden");
    customCountryInput.focus();
  } else {
    customCountryWrap.classList.add("hidden");
    saveAndRefresh({ allowedCountry: countrySelect.value });
  }
});

customCountryInput.addEventListener("input", () => {
  const val = customCountryInput.value.trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(val)) {
    saveAndRefresh({ allowedCountry: val });
  }
});

checkNowBtn.addEventListener("click", async () => {
  checkNowBtn.disabled = true;
  checkNowBtn.textContent = "Checking...";
  try {
    const updated = await chrome.runtime.sendMessage({ type: "CHECK_NOW" });
    if (updated) renderState(updated);
  } finally {
    checkNowBtn.disabled = false;
    checkNowBtn.textContent = "Check IP Now";
  }
});

chrome.storage.local.get(null).then((data) => {
  renderState(data);
});
