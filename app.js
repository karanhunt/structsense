/* ==========================================================================
   STRUCTSENSE FRONTEND APPLICATION LOGIC
   Pure Vanilla JS with Live Firebase Polling, Canvas Charts, and Simulation
   ========================================================================== */

// --- Global App State Configuration ---
const CONFIG = {
  defaultHost: "https://civil-monitoring-system-default-rtdb.firebaseio.com",
  firebaseHost: "",
  pollInterval: 3, // in seconds
  audioEnabled: false,
  isSimulating: false,
  simData: {
    weight: 15,
    moisture: 45,
    temp: 24.5,
    humidity: 55
  }
};

let telemetryHistory = [];
const MAX_HISTORY_POINTS = 20;
let pollTimer = null;
let lastStatus = null;
let lastSensorsJson = null;

// --- DOM Element Cache ---
const elements = {
  liveIndicator: document.getElementById("live-indicator"),
  currentTime: document.getElementById("current-time"),
  settingsBtn: document.getElementById("settings-btn"),
  settingsModal: document.getElementById("settings-modal"),
  closeSettingsBtn: document.getElementById("close-settings-btn"),
  saveSettingsBtn: document.getElementById("save-settings-btn"),
  resetSettingsBtn: document.getElementById("reset-settings-btn"),
  firebaseUrlInput: document.getElementById("firebase-url-input"),
  pollIntervalInput: document.getElementById("poll-interval-input"),
  
  // Simulation DOM elements
  simulationMode: document.getElementById("simulation-mode"),
  simIndicatorText: document.getElementById("sim-indicator-text"),
  simControls: document.getElementById("sim-controls"),
  simWeight: document.getElementById("sim-weight"),
  simMoisture: document.getElementById("sim-moisture"),
  simWeightLabel: document.getElementById("sim-weight-label"),
  simMoistureLabel: document.getElementById("sim-moisture-label"),
  
  // Diagnostics
  endpointDiagnostic: document.getElementById("endpoint-diagnostic"),
  statusDiagnostic: document.getElementById("status-diagnostic"),
  
  // Status Banner
  statusBanner: document.getElementById("status-banner"),
  statusValue: document.getElementById("status-value"),
  statusDesc: document.getElementById("status-desc"),
  
  // Card elements
  cardLoad: document.getElementById("card-load"),
  cardTemp: document.getElementById("card-temp"),
  cardHumidity: document.getElementById("card-humidity"),
  cardMoisture: document.getElementById("card-moisture"),
  
  // Card values and gauges
  loadVal: document.getElementById("load-val"),
  loadGauge: document.getElementById("load-gauge"),
  loadStatus: document.getElementById("load-status"),
  
  tempVal: document.getElementById("temp-val"),
  tempGauge: document.getElementById("temp-gauge"),
  tempStatus: document.getElementById("temp-status"),
  
  humidityVal: document.getElementById("humidity-val"),
  humidityGauge: document.getElementById("humidity-gauge"),
  humidityStatus: document.getElementById("humidity-status"),
  
  moistureVal: document.getElementById("moisture-val"),
  moistureGauge: document.getElementById("moisture-gauge"),
  moistureStatus: document.getElementById("moisture-status"),
  
  // Table Logs
  logTbody: document.getElementById("log-tbody"),
  clearLogsBtn: document.getElementById("clear-logs-btn"),
  
  // Sound
  audioToggle: document.getElementById("audio-toggle"),
  
  // Canvas Chart
  canvas: document.getElementById("telemetry-chart")
};

// --- Initializing local store and listeners ---
document.addEventListener("DOMContentLoaded", () => {
  loadStoredSettings();
  setupEventListeners();
  updateTimeDisplay();
  setInterval(updateTimeDisplay, 1000);
  
  // Initial Canvas chart draw
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  
  // Kickstart live polling or simulation
  restartPolling();
});

// --- Settings Management (LocalStorage) ---
function loadStoredSettings() {
  // Database Host URL
  const storedHost = localStorage.getItem("ss_firebase_host");
  CONFIG.firebaseHost = storedHost || CONFIG.defaultHost;
  elements.firebaseUrlInput.value = CONFIG.firebaseHost;
  
  // Polling rate
  const storedInterval = localStorage.getItem("ss_poll_interval");
  CONFIG.pollInterval = storedInterval ? parseInt(storedInterval, 10) : 3;
  elements.pollIntervalInput.value = CONFIG.pollInterval;
  
  // Audio state
  const storedAudio = localStorage.getItem("ss_audio_enabled");
  CONFIG.audioEnabled = storedAudio === "true";
  elements.audioToggle.checked = CONFIG.audioEnabled;

  // Simulator mode
  const storedSim = localStorage.getItem("ss_is_simulating");
  CONFIG.isSimulating = storedSim === "true";
  elements.simulationMode.checked = CONFIG.isSimulating;
  
  updateSimulationUI();
}

function saveSettings() {
  let url = elements.firebaseUrlInput.value.trim();
  // Strip trailing slashes and/or /Sensors.json to avoid duplicates
  if (url.endsWith('/')) {
    url = url.slice(0, -1);
  }
  if (url.endsWith('/Sensors.json')) {
    url = url.slice(0, -13);
  }
  if (url.endsWith('/Sensors')) {
    url = url.slice(0, -8);
  }
  
  CONFIG.firebaseHost = url || CONFIG.defaultHost;
  CONFIG.pollInterval = Math.max(1, Math.min(60, parseInt(elements.pollIntervalInput.value, 10) || 3));
  CONFIG.isSimulating = elements.simulationMode.checked;
  
  localStorage.setItem("ss_firebase_host", CONFIG.firebaseHost);
  localStorage.setItem("ss_poll_interval", CONFIG.pollInterval);
  localStorage.setItem("ss_is_simulating", CONFIG.isSimulating);
  
  updateSimulationUI();
  elements.settingsModal.classList.remove("open");
  
  // Reboot fetching with new settings
  restartPolling();
}

function restoreDefaultSettings() {
  elements.firebaseUrlInput.value = CONFIG.defaultHost;
  elements.pollIntervalInput.value = 3;
  elements.simulationMode.checked = false;
  elements.simWeight.value = 15;
  elements.simMoisture.value = 45;
  updateSimulationUI();
}

function updateSimulationUI() {
  if (CONFIG.isSimulating) {
    elements.simControls.classList.remove("hidden");
    elements.simIndicatorText.textContent = "ACTIVATED";
    elements.simIndicatorText.className = "toggle-text text-warning";
    elements.endpointDiagnostic.textContent = "SIMULATOR ACTIVE (Mock Telemetry)";
  } else {
    elements.simControls.classList.add("hidden");
    elements.simIndicatorText.textContent = "DEACTIVATED";
    elements.simIndicatorText.className = "toggle-text text-neutral";
    elements.endpointDiagnostic.textContent = CONFIG.firebaseHost + "/Sensors.json";
  }
}

// --- Event Listeners Binding ---
function setupEventListeners() {
  // Modal toggles
  elements.settingsBtn.addEventListener("click", () => {
    elements.firebaseUrlInput.value = CONFIG.firebaseHost;
    elements.pollIntervalInput.value = CONFIG.pollInterval;
    elements.simulationMode.checked = CONFIG.isSimulating;
    updateSimulationUI();
    
    // Update live url diagnostics
    elements.endpointDiagnostic.textContent = CONFIG.isSimulating 
      ? "SIMULATOR ACTIVE (Mock Telemetry)"
      : CONFIG.firebaseHost + "/Sensors.json";
      
    elements.settingsModal.classList.add("open");
  });
  
  elements.closeSettingsBtn.addEventListener("click", () => {
    elements.settingsModal.classList.remove("open");
  });
  
  // Close modal when clicking outside box
  elements.settingsModal.addEventListener("click", (e) => {
    if (e.target === elements.settingsModal) {
      elements.settingsModal.classList.remove("open");
    }
  });
  
  elements.saveSettingsBtn.addEventListener("click", saveSettings);
  elements.resetSettingsBtn.addEventListener("click", restoreDefaultSettings);
  
  // Simulator input updates
  elements.simulationMode.addEventListener("change", () => {
    updateSimulationUI();
  });
  
  elements.simWeight.addEventListener("input", (e) => {
    const val = parseFloat(e.target.value);
    elements.simWeightLabel.textContent = `${val} kg`;
    CONFIG.simData.weight = val;
  });
  
  elements.simMoisture.addEventListener("input", (e) => {
    const val = parseInt(e.target.value, 10);
    elements.simMoistureLabel.textContent = `${val}%`;
    CONFIG.simData.moisture = val;
  });
  
  // Clear Logs
  elements.clearLogsBtn.addEventListener("click", () => {
    elements.logTbody.innerHTML = `
      <tr class="log-placeholder">
        <td colspan="6">Logs cleared. Waiting for next stream...</td>
      </tr>
    `;
  });
  
  // Audio alert toggle
  elements.audioToggle.addEventListener("change", (e) => {
    CONFIG.audioEnabled = e.target.checked;
    localStorage.setItem("ss_audio_enabled", CONFIG.audioEnabled);
    if (CONFIG.audioEnabled) {
      // Short audio chime to confirm activation
      playSyntheticAlert(600, 0.08, 'sine');
    }
  });
}

// --- Live Clock Utility ---
function updateTimeDisplay() {
  const now = new Date();
  const options = { timeZone: 'UTC', hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' };
  const utcString = now.toLocaleTimeString('en-US', options) + ' UTC';
  elements.currentTime.textContent = utcString;
}

// --- Dynamic Data Polling Scheduler ---
function restartPolling() {
  // Clear any existing active schedule
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  
  // Fire once immediately
  fetchData();
  
  // Schedule repeat
  pollTimer = setInterval(fetchData, CONFIG.pollInterval * 1000);
}

// --- Core Data Fetch & Route Action ---
async function fetchData() {
  if (CONFIG.isSimulating) {
    simulateSensorReadings();
    return;
  }
  
  // Real Firebase Retrieval
  const sensorsUrl = `${CONFIG.firebaseHost}/Sensors.json`;
  
  setConnectionStatus("connecting", "POLLING DATABASE");
  
  try {
    const response = await fetch(sensorsUrl);
    
    if (!response.ok) {
      throw new Error(`HTTP Error: ${response.status} ${response.statusText}`);
    }
    
    const data = await response.json();
    elements.statusDiagnostic.textContent = `HTTP 200 OK (${new Date().toLocaleTimeString()})`;
    elements.statusDiagnostic.className = "status-text text-success";
    
    if (data === null) {
      // Empty node
      setConnectionStatus("connected", "CONNECTED");
      updateUIWithEmptyData();
      return;
    }
    
    setConnectionStatus("connected", "LIVE FEED");
    processTelemetry(data);
    
  } catch (error) {
    console.error("Firebase fetch error:", error);
    elements.statusDiagnostic.textContent = `Error: ${error.message}`;
    elements.statusDiagnostic.className = "status-text text-danger";
    
    setConnectionStatus("disconnected", "OFFLINE");
    triggerDisconnectUI(error.message);
  }
}

// --- Simulator Mode Generator ---
function simulateSensorReadings() {
  setConnectionStatus("connected", "SIM DEMO");
  
  // Add a minor natural fluctuation to simulated temp & humidity
  CONFIG.simData.temp += (Math.random() - 0.5) * 0.2;
  CONFIG.simData.temp = Math.max(10, Math.min(45, CONFIG.simData.temp));
  
  CONFIG.simData.humidity += (Math.random() - 0.5) * 0.5;
  CONFIG.simData.humidity = Math.max(30, Math.min(95, CONFIG.simData.humidity));
  
  // Compile structural status
  let crackStatus = "SAFE";
  if (CONFIG.simData.moisture > 70) {
    crackStatus = "HIGH MOISTURE";
  }
  
  const mockPayload = {
    Load: parseFloat(CONFIG.simData.weight.toFixed(2)),
    Temperature: parseFloat(CONFIG.simData.temp.toFixed(1)),
    Humidity: Math.round(CONFIG.simData.humidity),
    Moisture: Math.round(CONFIG.simData.moisture),
    Status: crackStatus
  };
  
  processTelemetry(mockPayload);
}

// --- Process Database Payload ---
function processTelemetry(data) {
  // Standardize property naming (handling varying casing)
  const sensors = {
    load: typeof data.Load !== 'undefined' ? data.Load : 0,
    temp: typeof data.Temperature !== 'undefined' ? data.Temperature : 0,
    humidity: typeof data.Humidity !== 'undefined' ? data.Humidity : 0,
    moisture: typeof data.Moisture !== 'undefined' ? data.Moisture : 0,
    status: data.Status || "SAFE"
  };
  
  // Enforce Dashboard-specific Alarm Conditions overrides
  let computedStatus = sensors.status;
  if (sensors.load > 80) {
    computedStatus = "LOAD WARNING";
  } else if (sensors.moisture > 70) {
    computedStatus = "HIGH MOISTURE";
  } else {
    computedStatus = "SAFE";
  }
  
  sensors.computedStatus = computedStatus;
  
  // Update dynamic gauges and textual tags
  updateSensorVisuals(sensors);
  
  // Sound alerts on critical changes
  handleAlertAudio(computedStatus);
  
  // Append telemetry logs & timeline graph
  const timestamp = new Date().toLocaleTimeString();
  
  // Deduplicate log entries by checking if sensor packet changed or if 10 seconds elapsed
  const sensorString = JSON.stringify(sensors);
  if (sensorString !== lastSensorsJson) {
    appendEventLog(timestamp, sensors);
    recordTimelinePoint(timestamp, sensors);
    lastSensorsJson = sensorString;
  }
  
  lastStatus = computedStatus;
}

// --- Update Visual Element Classes ---
function updateSensorVisuals(sensors) {
  // Load Card (Limit: 80kg Warning, 120kg Max Scale)
  const loadValFormatted = sensors.load.toFixed(2);
  elements.loadVal.textContent = loadValFormatted;
  const loadPercentage = Math.min(100, (sensors.load / 120) * 100);
  elements.loadGauge.style.width = `${loadPercentage}%`;
  
  if (sensors.load > 80) {
    setCardAlertState(elements.cardLoad, elements.loadStatus, "DANGER", "danger");
  } else {
    setCardAlertState(elements.cardLoad, elements.loadStatus, "SAFE", "normal");
  }
  
  // Temp Card (0 - 50 range)
  elements.tempVal.textContent = sensors.temp.toFixed(1);
  const tempPercentage = Math.min(100, Math.max(0, (sensors.temp / 50) * 100));
  elements.tempGauge.style.width = `${tempPercentage}%`;
  if (sensors.temp > 42) {
    setCardAlertState(elements.cardTemp, elements.tempStatus, "HIGH", "warning");
  } else {
    setCardAlertState(elements.cardTemp, elements.tempStatus, "NORMAL", "normal");
  }
  
  // Humidity Card (0 - 100 range)
  elements.humidityVal.textContent = Math.round(sensors.humidity);
  elements.humidityGauge.style.width = `${sensors.humidity}%`;
  setCardAlertState(elements.cardHumidity, elements.humidityStatus, "NORMAL", "normal");
  
  // Moisture Card (Limit: > 70% is danger)
  elements.moistureVal.textContent = Math.round(sensors.moisture);
  elements.moistureGauge.style.width = `${sensors.moisture}%`;
  
  if (sensors.moisture > 70) {
    setCardAlertState(elements.cardMoisture, elements.moistureStatus, "DAMP", "warning");
  } else {
    setCardAlertState(elements.cardMoisture, elements.moistureStatus, "DRY", "normal");
  }
  
  // Overall Status Banner
  updateStatusBanner(sensors.computedStatus);
}

// Set individual card alert styling classes
function setCardAlertState(cardElement, statusBadge, text, state) {
  cardElement.classList.remove("normal", "warning", "danger");
  cardElement.classList.add(state);
  statusBadge.textContent = text;
}

// Update the main full-width status banner
function updateStatusBanner(status) {
  elements.statusBanner.className = "status-banner"; // reset
  
  if (status === "SAFE") {
    elements.statusBanner.classList.add("status-safe-banner");
    elements.statusValue.textContent = "SYSTEM SAFE";
    elements.statusDesc.textContent = "All core structural telemetry parameters are within design limits. Continuous scanning.";
  } else if (status === "HIGH MOISTURE") {
    elements.statusBanner.classList.add("status-warning-banner");
    elements.statusValue.textContent = "HIGH MOISTURE DETECTED";
    elements.statusDesc.textContent = "Sub-level moisture reading exceeds 70%. Structural concrete seepage vulnerability warning.";
  } else if (status === "LOAD WARNING") {
    elements.statusBanner.classList.add("status-danger-banner");
    elements.statusValue.textContent = "CRITICAL LOAD ALERT";
    elements.statusDesc.textContent = "Over-stress structural load threshold (>80kg) violated. Structural micro-deformation danger!";
  }
}

// Handle empty database states cleanly
function updateUIWithEmptyData() {
  elements.statusBanner.className = "status-banner status-connecting";
  elements.statusValue.textContent = "NO RECORDED TELEMETRY";
  elements.statusDesc.textContent = "Connected to database, but /Sensors endpoint contains null node. Set rules or upload ESP32 sketch.";
  
  elements.loadVal.textContent = "0.00";
  elements.loadGauge.style.width = "0%";
  
  elements.tempVal.textContent = "0.0";
  elements.tempGauge.style.width = "0%";
  
  elements.humidityVal.textContent = "0";
  elements.humidityGauge.style.width = "0%";
  
  elements.moistureVal.textContent = "0";
  elements.moistureGauge.style.width = "0%";
}

// Display diagnostic state when firebase connection fails
function triggerDisconnectUI(errorMsg) {
  elements.statusBanner.className = "status-banner status-danger-banner";
  elements.statusValue.textContent = "FIREBASE LINK OFFLINE";
  elements.statusDesc.textContent = `Terminal lost contact: ${errorMsg || 'CORS blocking or bad database domain'}. Check Configuration settings panel.`;
  
  // Make cards look neutral
  const cards = [elements.cardLoad, elements.cardTemp, elements.cardHumidity, elements.cardMoisture];
  cards.forEach(c => {
    c.className = "sensor-card";
    const badge = c.querySelector(".sensor-status");
    if (badge) badge.textContent = "UNKNOWN";
  });
}

// --- Connection Badge Controller ---
function setConnectionStatus(state, text) {
  elements.liveIndicator.className = `connection-badge ${state}`;
  const badgeText = elements.liveIndicator.querySelector(".badge-text");
  if (badgeText) badgeText.textContent = text;
}

// --- Live Audio Alarm Synthesis (Web Audio API) ---
let audioContext = null;

function initAudioContext() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioContext.state === 'suspended') {
    audioContext.resume();
  }
}

function playSyntheticAlert(frequency, duration, type = 'sine') {
  try {
    initAudioContext();
    const osc = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    osc.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, audioContext.currentTime);
    
    gainNode.gain.setValueAtTime(0.08, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
    
    osc.start();
    osc.stop(audioContext.currentTime + duration);
  } catch (err) {
    console.error("Audio Synthesis error", err);
  }
}

// Play distinctive sound schemes for warnings
function handleAlertAudio(status) {
  if (!CONFIG.audioEnabled) return;
  
  // Play sound if status changed to warning or if lingering in hazard state
  if (status === "LOAD WARNING") {
    // Red Alert: Dual fast chirps
    playSyntheticAlert(980, 0.12, 'sawtooth');
    setTimeout(() => {
      playSyntheticAlert(980, 0.12, 'sawtooth');
    }, 150);
  } else if (status === "HIGH MOISTURE") {
    // Orange Warning: Single medium synth chirp
    playSyntheticAlert(520, 0.25, 'triangle');
  } else if (status === "SAFE" && lastStatus !== "SAFE" && lastStatus !== null) {
    // Clearance: double ascending pleasant tones
    playSyntheticAlert(440, 0.1, 'sine');
    setTimeout(() => {
      playSyntheticAlert(554.37, 0.15, 'sine');
    }, 100);
  }
}

// --- Log Prepender ---
function appendEventLog(time, sensors) {
  const placeholder = elements.logTbody.querySelector(".log-placeholder");
  if (placeholder) {
    placeholder.remove();
  }
  
  const row = document.createElement("tr");
  
  let rowStyleClass = "log-row-safe";
  if (sensors.computedStatus === "LOAD WARNING") {
    rowStyleClass = "log-row-danger";
  } else if (sensors.computedStatus === "HIGH MOISTURE") {
    rowStyleClass = "log-row-warning";
  }
  
  row.className = rowStyleClass;
  
  row.innerHTML = `
    <td><strong>${time}</strong></td>
    <td>${sensors.load.toFixed(2)} kg</td>
    <td>${sensors.temp.toFixed(1)}°C</td>
    <td>${Math.round(sensors.humidity)}%</td>
    <td>${Math.round(sensors.moisture)}%</td>
    <td class="log-status-cell">${sensors.computedStatus}</td>
  `;
  
  // Prepend to show newest logs on top
  elements.logTbody.insertBefore(row, elements.logTbody.firstChild);
  
  // Capping row lengths to 50 logs
  while (elements.logTbody.children.length > 50) {
    elements.logTbody.lastChild.remove();
  }
}

// --- Graph Timeline Telemetry Collector ---
function recordTimelinePoint(time, sensors) {
  telemetryHistory.push({
    time: time,
    load: sensors.load,
    moisture: sensors.moisture
  });
  
  if (telemetryHistory.length > MAX_HISTORY_POINTS) {
    telemetryHistory.shift();
  }
  
  drawChart();
}

// --- Custom High-Fidelity Canvas Chart Renderer ---
function resizeCanvas() {
  const container = elements.canvas.parentElement;
  elements.canvas.width = container.clientWidth;
  elements.canvas.height = container.clientHeight || 220;
  drawChart();
}

function drawChart() {
  const ctx = elements.canvas.getContext("2d");
  const w = elements.canvas.width;
  const h = elements.canvas.height;
  
  // Clear canvas
  ctx.clearRect(0, 0, w, h);
  
  if (telemetryHistory.length === 0) {
    // Empty state chart notice
    ctx.fillStyle = "#64748b";
    ctx.font = "12px Inter";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Gathering live telemetry timeline...", w / 2, h / 2);
    return;
  }
  
  // Define margins
  const padLeft = 45;
  const padRight = 15;
  const padTop = 20;
  const padBottom = 25;
  
  const graphWidth = w - padLeft - padRight;
  const graphHeight = h - padTop - padBottom;
  
  // Scale limits
  const maxLoadVal = 120; // Match Load Card scale
  const maxMoistureVal = 100; // Moisture scale
  
  // Draw background grid lines (horizontal)
  ctx.strokeStyle = "rgba(255, 255, 255, 0.03)";
  ctx.lineWidth = 1;
  const gridLines = 4;
  
  for (let i = 0; i <= gridLines; i++) {
    const y = padTop + (graphHeight / gridLines) * i;
    ctx.beginPath();
    ctx.moveTo(padLeft, y);
    ctx.lineTo(w - padRight, y);
    ctx.stroke();
    
    // Draw Y axis labels (Load kg on left, Moisture % on right mapped proportionally)
    ctx.fillStyle = "#64748b";
    ctx.font = "8px Orbitron";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    const loadLabel = Math.round(maxLoadVal - (maxLoadVal / gridLines) * i);
    ctx.fillText(loadLabel, padLeft - 8, y);
  }
  
  const points = telemetryHistory.length;
  const stepX = graphWidth / (MAX_HISTORY_POINTS - 1);
  
  // Draw lines
  drawTimelinePath(ctx, telemetryHistory, 'load', maxLoadVal, padLeft, padTop, graphHeight, stepX, '#00d2ff', 'rgba(0, 210, 255, 0.1)');
  drawTimelinePath(ctx, telemetryHistory, 'moisture', maxMoistureVal, padLeft, padTop, graphHeight, stepX, '#ffaa00', 'rgba(255, 170, 0, 0.08)');
  
  // Draw X axis time tags
  ctx.fillStyle = "#64748b";
  ctx.font = "8px Inter";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  
  // Only draw a few labels to avoid overlap
  const labelInterval = Math.max(1, Math.floor(points / 4));
  for (let i = 0; i < points; i += labelInterval) {
    const x = padLeft + i * stepX;
    ctx.fillText(telemetryHistory[i].time.split(' ')[0], x, h - padBottom + 8);
  }
}

function drawTimelinePath(ctx, data, key, maxVal, padLeft, padTop, graphHeight, stepX, strokeStyle, fillStyle) {
  if (data.length < 2) return;
  
  const points = [];
  
  // Calculate raw graph coordinate coordinates
  for (let i = 0; i < data.length; i++) {
    const val = data[i][key];
    const x = padLeft + i * stepX;
    const valRatio = Math.max(0, Math.min(1, val / maxVal));
    const y = padTop + graphHeight * (1 - valRatio);
    points.push({ x, y });
  }
  
  // Area under path fill
  ctx.beginPath();
  ctx.moveTo(points[0].x, padTop + graphHeight);
  for (let i = 0; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.lineTo(points[points.length - 1].x, padTop + graphHeight);
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
  
  // Stroke outline path
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = 2;
  ctx.stroke();
  
  // Draw glowing dot at newest element
  const lastPt = points[points.length - 1];
  ctx.beginPath();
  ctx.arc(lastPt.x, lastPt.y, 4, 0, Math.PI * 2);
  ctx.fillStyle = strokeStyle;
  ctx.shadowColor = strokeStyle;
  ctx.shadowBlur = 8;
  ctx.fill();
  ctx.shadowBlur = 0; // reset
}
