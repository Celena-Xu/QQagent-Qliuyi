let demoModeEnabled = false;

export function isDemoModeEnabled() {
  return demoModeEnabled;
}

export function setDemoModeEnabled(enabled) {
  demoModeEnabled = Boolean(enabled);
}
