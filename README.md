# StructSense // Smart Structural Health Monitoring Dashboard

A responsive, real-time live telemetry dashboard for structural health monitoring. It receives data from an ESP32 microcontroller uploaded via Firebase Realtime Database and displays live alerts, values, charts, and events in real time.

## 🚀 Key Features

*   **Live Status Banner:** Dynamic glow status indicators (SAFE, HIGH MOISTURE, LOAD WARNING).
*   **Sensor Gauge Cards:** 4 beautifully styled cards displaying Weight/Load (kg), Temperature (°C), Humidity (%), and Moisture (%) with smooth animated percentage fills.
*   **Custom Chart Timeline:** Real-time canvas-drawn line chart displaying the timeline history of Load and Moisture.
*   **Event Logs:** Interactive, color-coded logging system displaying the last 50 telemetry points.
*   **Configuration Console:** Custom modal settings screen to change Firebase Endpoint URL, Polling Rates, or activate **Simulator Mode** to mock sensor readings.
*   **Audio Alarms:** Live sound alert generator based on Web Audio API oscillators triggering distinct patterns for moisture or weight overload hazard states.
*   **Responsive Layout:** Adapts flawlessly to desktop, tablet, and mobile browsers.

---

## 🛠️ Getting Started (Local Run)

Since the project contains no external NPM dependencies, you can load the app directly or host it on any lightweight web server:

### Option A: Local Browser Launch
Double click on [index.html](file:///C:/Users/ASUS/.gemini/antigravity/scratch/structsense/index.html) to open the page directly in your browser.

### Option B: Local Python Web Server
Open terminal in the project directory and execute:
```bash
python -m http.server 8000
```
Then navigate to `http://localhost:8000` in your web browser.

---

## ⚙️ Configuration & Testing

1.  Open the web dashboard.
2.  Click the **Gear Icon** ⚙️ on the top right to open the **Configuration Console**.
3.  Enter your custom Firebase Database URL (e.g., `https://civil-monitoring-system-default-rtdb.firebaseio.com`). The app handles target queries to `/Sensors.json` automatically.
4.  **Simulator Tool:** To verify dynamic warning states without the ESP32 active:
    *   Toggle **Demo / Simulation Mode** to **Activated**.
    *   Click **Apply Changes**.
    *   Use the sliders in the Settings modal to fluctuate Load and Moisture and observe status updates.

---

## 🌐 Deploy to GitHub Pages

To make the dashboard public and accessible on any device:

1.  Initialize git, commit, and push your changes to your remote GitHub repository:
    ```bash
    git add .
    git commit -m "feat: implement StructSense Live Web Dashboard"
    git branch -M main
    git push -u origin main
    ```
2.  Go to your repository on GitHub.
3.  Click on **Settings** -> **Pages** (in the sidebar).
4.  Under **Build and deployment**, set the source to **Deploy from a branch**.
5.  Select **main** branch, folder **/(root)**, and click **Save**.
6.  Your site will be live at `https://<yourusername>.github.io/structsense/` after 1-2 minutes!
