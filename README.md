# SmartBus – Real-Time Public Transport Monitoring

**An IoT-Based Real-Time Public Transportation Monitoring System for Belagavi, Karnataka, India.**

SmartBus is a real-time public transportation monitoring platform designed to improve bus location visibility, monitor fleet availability, and help passengers make informed travel decisions.

The system integrates ESP32-based GPS tracking, Firebase Realtime Database, and a modern web application to provide live bus monitoring and transportation analytics.

## Key Features

### 1. Public Passenger Portal

- Account-free live bus tracking.
- Interactive Belagavi bus map.
- Route and corridor filtering.
- Nearest available bus detection.
- Browser geolocation with fallback locations.
- Clearly labelled estimated arrival information.

### 2. Fleet Overview Dashboard

- Live fleet statistics.
- Online and offline bus monitoring.
- Active route availability.
- Bus bunching alerts.
- Long service gap alerts.
- Recent GPS updates.

### 3. Real-Time Bus Tracking

- Live GPS updates from ESP32 through Firebase Realtime Database.
- Automatic real-time data synchronization.
- Individual bus identification and map markers.
- Smooth bus position updates.
- Live and last-known offline location distinction.

### 4. Route Monitoring

- Configurable bus route registry.
- Fleet-to-route assignment.
- Bus bunching detection.
- Long bus service gap monitoring.
- Route availability monitoring.

### 5. Bus Analytics

- Real-time speed monitoring.
- GPS update frequency visualization.
- Fleet availability charts.
- Route-wise availability analysis.
- Session-based CSV data export.

### 6. System Monitoring

- Firebase Realtime Database integration.
- Live raw GPS data inspection.
- Configurable stale-data threshold.
- Firebase Authentication integration.
- Database security rules guidance.

## System Architecture

The SmartBus system follows an IoT-to-cloud-to-web architecture.

**Data Flow:**

ESP32 + GPS Module → Firebase Realtime Database → React Web Application → Live Bus Map and Analytics

1. The ESP32 receives geographical coordinates from the GPS module.
2. GPS readings are transmitted to Firebase Realtime Database through Wi-Fi.
3. The web application listens for real-time database updates.
4. Bus locations are displayed on an interactive map.
5. Fleet monitoring and analytics help identify service gaps and bus bunching.

## Hardware Components

| Component         | Purpose                                |
| ----------------- | -------------------------------------- |
| ESP32             | Microcontroller and Wi-Fi connectivity |
| u-blox NEO-6M GPS | Real-time geographical positioning     |

## Technology Stack

**Hardware and Firmware**

- ESP32
- Arduino IDE
- C/C++
- GPS integration

**Frontend**

- React.js
- TypeScript
- Vite
- Tailwind CSS

**Backend and Database**

- Node.js
- Firebase Realtime Database
- Firebase Authentication

**Mapping and Visualization**

- React-Leaflet
- OpenStreetMap
- Recharts

**Validation and Utilities**

- Zod

## Project Structure

```text
belagavi-smart-mobility/
│
├── firmware/
│   └── SmartBus_ESP32_Firmware.ino
│
├── src/
│   ├── config/
│   ├── schemas/
│   ├── services/
│   ├── data/
│   ├── utils/
│   ├── context/
│   ├── components/
│   └── pages/
│
├── .env.example
├── .gitignore
├── database.rules.json
├── index.html
├── package.json
├── package-lock.json
├── postcss.config.js
├── tailwind.config.ts
├── tsconfig.json
├── tsconfig.node.json
├── vite.config.ts
└── README.md
```

## Getting Started

### Production Build

## ESP32 Firmware Setup

1. Open `firmware/SmartBus_ESP32_Firmware.ino` in Arduino IDE.
2. Select the appropriate ESP32 board and COM port.
3. Configure the Wi-Fi and Firebase connection settings required by the firmware.
4. Connect the GPS module and verify its wiring against the firmware configuration.
5. Upload the firmware to the ESP32.
6. Verify that GPS telemetry is being received in Firebase Realtime Database.

**Note:** Keep Wi-Fi passwords, private credentials, and sensitive configuration values out of public source code.

## Real-Time Telemetry Notes

- The ESP32 sends GPS readings to Firebase Realtime Database at approximately two-second intervals.
- The application supports relative device timestamps and Unix epoch timestamps.
- A configurable stale-data threshold is used to distinguish online and offline buses.
- BUS01 and BUS02 are supported by the tracking interface. BUS02 is displayed as inactive until telemetry becomes available.

## Database Security

Firebase client configuration is not a substitute for database security.

The included `database.rules.json` provides database security configuration guidance.

Review and deploy appropriate Firebase Realtime Database rules through the Firebase Console. Public clients should not receive unrestricted write access to bus telemetry.

## Project Background

SmartBus was developed to address public transportation visibility and bus service irregularity challenges experienced in Belagavi, Karnataka.

The project focuses on two major problems:

- Bus bunching, where multiple buses arrive too close together.
- Long service gaps, where passengers experience extended waiting times.

The goal is to improve passenger convenience through real-time bus location monitoring and better fleet visibility.

## Hackathon Participation

**MAKEFORBELAGAVI Makeathon – KLE Sheshagiri College Belgaum**

SmartBus was presented at the MAKEFORBELAGAVI Makeathon, where the project qualified for the second round among the selected teams.

The project received positive feedback from entrepreneurs regarding its problem statement and real-world relevance.

## Future Scope

- Integration of additional city buses.
- More verified Belagavi bus routes.
- Improved arrival-time estimation.
- Historical transportation analytics.
- Fleet scheduling and service optimization.

## Author

**Sanketh Deshmukh**

GitHub: [https://github.com/SankethDeshmukh](https://github.com/SankethDeshmukh)

---

*SmartBus – Making public transportation more visible, accessible, and smarter.*
