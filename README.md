# WiringPanel

The control panel for WiringKit.

WiringPanel is not a hosted service. It is a React component you embed
in your own admin panel to edit the remote config your app reads with
WiringKit. It is never installed in the end-user app, and nothing is
deployed by WiringKit. Your backend owns auth and storage.

## What you can edit

| Section | What it changes |
| --- | --- |
| **Copy** | App texts in every locale, side by side in one table |
| **Feature Flags** | Turn features on and off |
| **Errores** | User-facing error messages, by rule id or error code |
| **JSON** | The raw config: copy it, download it, or import a file |

Built to scale to hundreds of texts and flags:

- Group picker with its own search, so namespaces never grow the page
- One column per locale; missing translations are highlighted and each
  locale shows its completeness percentage
- Filters for missing translations and modified keys
- Placeholder check: if `en` says `Hello, {name}` and another locale
  drops `{name}`, the row is flagged
- Pending changes are counted, with a before/after diff and discard
- `Cmd+K` jumps to any key, flag or error

## Embed it in your admin

```bash
npm install @wiringkit/panel
```

Load the stored config from your backend, pass it in, and persist
whatever `onSave` gives you:

```tsx
import { useEffect, useState } from 'react';
import { WiringPanel } from '@wiringkit/panel';
import type { WiringConfig } from '@wiringkit/panel';
import '@wiringkit/panel/styles.css';

const API_URL = import.meta.env.VITE_API_URL as string;

export function AdminConfigPage() {
  const [config, setConfig] = useState<WiringConfig | null>(null);

  useEffect(() => {
    void fetch(`${API_URL}/superadmin/wiring-config`, {
      credentials: 'include',
    })
      .then((res) => res.json())
      .then(setConfig);
  }, []);

  if (config === null) return null;

  return (
    <WiringPanel
      initialConfig={config}
      onSave={async (next) => {
        await fetch(`${API_URL}/superadmin/wiring-config`, {
          method: 'PUT',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(next),
        });
      }}
    />
  );
}
```

Use `onChange` instead if you want every edit live. Without `onSave`,
the panel still lets you copy, download and import the JSON file.

## The config it edits

Copy keys carry their locale as a prefix. The app picks the device
language and falls back to English for anything missing, so locales
may be incomplete:

```json
{
  "version": 1,
  "flags": { "showChecklist": true },
  "copy": {
    "en.HOME_GREETING": "Hello, {name}",
    "es.HOME_GREETING": "Hola, {name}"
  },
  "errors": {
    "network/timeout": "La conexión tardó demasiado"
  }
}
```

An empty string in `copy` is a real override: the text renders blank.
It does not fall back to the default.

## Backend

The panel never talks to your backend by itself. The step-by-step
backend manual (table, read endpoint, protected save endpoint and
validation) lives in the
[WiringKit README](https://github.com/EriickChavez/wiringkit#backend-manual).

## Run it locally

```bash
npm install
npm run dev
```

## Security

Keep the panel behind your own admin auth; it never ships inside the
app. The config itself is served by your backend, so you decide how
private it is. Either way, never put secrets in it.
