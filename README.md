# WiringPanel

The control panel for WiringKit.

WiringPanel is not a hosted service. It is a React component you embed
in your own admin panel to edit the remote `config.json` your app reads
with WiringKit. It is never installed in the end-user app, and nothing
is deployed by WiringKit.

## What you can edit

| Section | What it changes |
| --- | --- |
| **Feature Flags** | Turn features on and off |
| **Copy** | App texts, by dot-path key, e.g. `errors.network` |
| **Error Translator** | User-facing error messages, by rule id or error code |

Umbrella settings are parked for now and do not appear in the panel.

## Embed it in your admin

    import { WiringPanel } from "./wiringpanel";
    import type { WiringConfig } from "./wiringpanel";

    export function AdminConfigPage({ config }: { config: WiringConfig }) {
      return (
        <WiringPanel
          initialConfig={config}
          onSave={async (next) => {
            await fetch("/api/admin/wiring-config", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(next),
            });
          }}
        />
      );
    }

Your admin owns auth and storage: `onSave` receives the full config and
you persist it wherever your app can read it as `config.json`. Use
`onChange` instead if you want every edit live. Without `onSave`, the
panel still lets you copy, download and import the JSON file.

## How it works

1. Edit flags, texts and error messages in the panel.
2. Watch the generated `config.json` update live.
3. Copy it or download it.
4. Publish it anywhere public: your repo, static hosting, or your API
   as a public file.
5. Your app loads it on startup with `loadWiringConfig('/config.json')`.

Generated file:

```json
{
  "version": 1,
  "flags": {
    "newCheckout": true
  },
  "copy": {
    "errors.network": "Sin conexión. Revisa tu internet."
  },
  "errors": {
    "network": "No pudimos conectar. Inténtalo de nuevo."
  }
}
```

## Run it locally

```bash
npm install
npm run dev
```

## Security note (v1)

There is no authentication in v1 and the generated config is **public**.
Anyone can read it, so never put secrets in it, and avoid flag names
that reveal unannounced features if that matters to you.

Keep the panel itself private: run it locally or behind whatever
access control you already use. The panel never ships inside the app.
