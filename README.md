# Solar Monitor

![Solar Monitor](store/google-play/feature-graphic-1024x500.png)

A cross-platform React Native (Expo) mobile application for monitoring Sungrow solar power plants via the **iSolarCloud OpenAPI**, with support for **iOS**, **Android**, **English**, and **Serbian (Latin script)**.

## Features

- **Live Overview:** Real-time energy flow diagram (Solar PV → Home ↔ Grid, plus optional Battery), daily and lifetime energy balances, peak PV power, plant revenue summary, and connected device list (inverter, meter, communication module, battery).
- **Conditional Battery View:** Automatically appears when the connected plant reports battery telemetry (includes a Demo-mode toggle in Settings for previewing battery UI).
- **Statistics & Analytics:** Interactive daily power curve (kW) and weekly, monthly, yearly, and lifetime energy charts (kWh), along with self-consumption (%) and self-sufficiency (%) metrics.
- **Alarms & Notifications:** Active alarms, alarm history, tab badge indicator for active issues, and optional local push notifications.
- **Flexible Authentication & Demo Mode:**
  - **OpenAPI v1** (`App Key`, `Secret Key`, and iSolarCloud account credentials)
  - **OAuth 2.0** (`App Key`, `Secret Key`, `Application ID`, and deep-link redirect `solarapp://oauth/callback`)
  - **Built-in Demo Mode** for exploring the UI without API credentials
  - All credentials and tokens are stored encrypted on-device via `expo-secure-store`.
- **Multi-Region Support:** Europe (`eu`), International (`intl`), Australia (`au`), and China (`cn`) iSolarCloud gateways.
- **Localization & Theming:** English and Serbian (Latin script) with automatic system detection or manual override; Light, Dark, and System themes; configurable power display units (`auto` W/kW or `kW`).
- **Widget-Ready Architecture:** Persists compact telemetry snapshots via `src/storage/widgetSnapshot.ts` to support future iOS WidgetKit and Android home-screen widgets.

## Tech Stack

- **Framework:** Expo SDK 58, React Native 0.88, React 19, TypeScript
- **Navigation:** Expo Router (typed routes, tab navigation)
- **Data Fetching & State:** TanStack React Query, React Context
- **Localization:** `i18next`, `react-i18next`, `expo-localization`
- **UI & Graphics:** `react-native-svg`, `@expo/vector-icons`, `react-native-reanimated`
- **Storage & Device APIs:** `expo-secure-store`, `@react-native-async-storage/async-storage`, `expo-notifications`, `expo-auth-session`

## Project Structure

```text
src/
├── api/            # iSolarCloud OpenAPI client & Demo data provider
├── app/            # Expo Router screens
│   ├── (tabs)/     # Main tabs: Overview, Stats, Alarms, Settings
│   ├── _layout.tsx # Root layout, providers & auth routing
│   └── login.tsx   # Connection / authentication screen
├── components/
│   └── solar/      # Energy flow diagram, charts, battery & alarm cards
├── config/         # Environment variable parsing (.env.local)
├── context/        # AuthContext & PreferencesContext
├── hooks/          # React Query hooks for solar telemetry & stats
├── i18n/           # i18next setup and en/sr locale dictionaries
├── storage/        # Secure credential storage & widget snapshot persistence
├── theme/          # Light & dark color palettes
└── types/          # Shared TypeScript models
```

## Getting Started

### Prerequisites

- Node.js 20+ and npm
- Expo Go on a physical device, or Xcode (iOS Simulator) / Android Studio (Android Emulator) for native builds

### Installation

```bash
git clone https://github.com/mitarknez/Solar-app.git
cd Solar-app
npm install
```

### Environment Setup (Optional)

For local development, copy `.env.example` to `.env.local` (gitignored) and fill in your credentials from the [iSolarCloud Developer Portal](https://developer-api.isolarcloud.com/#/home):

```bash
cp .env.example .env.local
```

When full OpenAPI v1 credentials are provided in `.env.local`, the app signs in automatically on launch. After editing `.env.local`, restart Expo with a cleared cache:

```bash
npx expo start -c
```

### Running the App

```bash
npm start           # Start Expo dev server (scan QR with Expo Go)
npm run ios         # Build and run on iOS Simulator
npm run android     # Build and run on Android Emulator / device
npm run web         # Start web preview
```

## Connecting to Sungrow iSolarCloud

1. Launch the app — on first run (without `.env.local` auto-login), the connection screen opens.
2. Select your iSolarCloud gateway region (e.g., **Europe — `gateway.isolarcloud.eu`**).
3. Choose an authentication mode matching your app on [developer-api.isolarcloud.com](https://developer-api.isolarcloud.com/#/home):
   - **OpenAPI v1:** Enter your `App Key`, `Secret Key` (`x-access-key`), and iSolarCloud email/password.
   - **OAuth 2.0:** Enter your `App Key`, `Secret Key`, and `Application ID`, and configure the Redirect URI on the Developer Portal as `solarapp://oauth/callback`.
   - **Demo Mode:** Try the full interface with simulated live solar data.

## Development & Verification

```bash
npx tsc --noEmit    # TypeScript typecheck
npx expo lint       # ESLint check
```

## Security

- Never commit `.env.local` or real API keys (`.env*.local` is excluded via `.gitignore`).
- Credentials and tokens entered in the app are stored locally using `expo-secure-store`.

## License

This project is licensed under the MIT License — see [LICENSE](LICENSE) for details.
