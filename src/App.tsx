import { useMemo, useState } from "react";
import { CopyEditor } from "./components/CopyEditor";
import type { CopyConfig } from "./components/CopyEditor";
import { ErrorTranslatorEditor } from "./components/ErrorTranslatorEditor";
import type { ErrorConfig } from "./components/ErrorTranslatorEditor";

type FlagEntry = {
  readonly name: string;
  readonly enabled: boolean;
};

export function App() {
  const [flags, setFlags] = useState<readonly FlagEntry[]>([
    { name: "newCheckout", enabled: false },
    { name: "betaTournaments", enabled: true },
  ]);
  const [copy, setCopy] = useState<CopyConfig>({
    "home.title": "Bienvenido",
    "home.subtitle": "Esto se edita desde WiringPanel",
  });
  const [errors, setErrors] = useState<ErrorConfig>({
    "auth/invalid-credentials": "Correo o contraseña incorrectos",
    "network/timeout": "La conexión tardó demasiado, intenta de nuevo",
  });
  const [newFlagName, setNewFlagName] = useState("");
  const [copied, setCopied] = useState(false);
  const [importError, setImportError] = useState("");
  const [importError, setImportError] = useState("");

  const config = useMemo(() => {
    const flagsRecord: Record<string, boolean> = {};
    for (const flag of flags) {
      flagsRecord[flag.name] = flag.enabled;
    }
    return { version: 1, flags: flagsRecord, copy, errors };
  }, [flags, copy, errors]);

  const configJson = JSON.stringify(config, null, 2);
  const enabledCount = flags.filter((flag) => flag.enabled).length;

  function addFlag() {
    const name = newFlagName.trim();
    if (name === "" || flags.some((flag) => flag.name === name)) {
      return;
    }
    setFlags([...flags, { name, enabled: false }]);
    setNewFlagName("");
  }

  function toggleFlag(name: string) {
    setFlags(
      flags.map((flag) =>
        flag.name === name ? { ...flag, enabled: !flag.enabled } : flag,
      ),
    );
  }

  function removeFlag(name: string) {
    setFlags(flags.filter((flag) => flag.name !== name));
  }

  function downloadConfig() {
    const blob = new Blob([configJson], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "config.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function copyConfig() {
    await navigator.clipboard.writeText(configJson);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }


  async function importConfig(file: File) {
    try {
      const text = await file.text();
      const data: unknown = JSON.parse(text);

      if (typeof data !== "object" || data === null) {
        throw new Error("invalid");
      }

      const record = data as Record<string, unknown>;
      if (record["version"] !== 1) {
        throw new Error("invalid");
      }

      const readBooleanRecord = (input: unknown): Record<string, boolean> => {
        const result: Record<string, boolean> = {};
        if (typeof input === "object" && input !== null) {
          for (const [key, value] of Object.entries(input)) {
            if (typeof value === "boolean") result[key] = value;
          }
        }
        return result;
      };

      const readStringRecord = (input: unknown): Record<string, string> => {
        const result: Record<string, string> = {};
        if (typeof input === "object" && input !== null) {
          for (const [key, value] of Object.entries(input)) {
            if (typeof value === "string") result[key] = value;
          }
        }
        return result;
      };

      const importedFlags = readBooleanRecord(record["flags"]);
      setFlags(
        Object.entries(importedFlags).map(([name, enabled]) => ({
          name,
          enabled,
        })),
      );
      setCopy(readStringRecord(record["copy"]));
      setErrors(readStringRecord(record["errors"]));
      setImportError("");
    } catch {
      setImportError("Ese archivo no es un config.json válido de WiringKit.");
    }
  }


  async function importConfig(file: File) {
    try {
      const text = await file.text();
      const data: unknown = JSON.parse(text);

      if (typeof data !== "object" || data === null) {
        throw new Error("invalid");
      }

      const record = data as Record<string, unknown>;
      if (record["version"] !== 1) {
        throw new Error("invalid");
      }

      const readBooleanRecord = (input: unknown): Record<string, boolean> => {
        const result: Record<string, boolean> = {};
        if (typeof input === "object" && input !== null) {
          for (const [key, value] of Object.entries(input)) {
            if (typeof value === "boolean") result[key] = value;
          }
        }
        return result;
      };

      const readStringRecord = (input: unknown): Record<string, string> => {
        const result: Record<string, string> = {};
        if (typeof input === "object" && input !== null) {
          for (const [key, value] of Object.entries(input)) {
            if (typeof value === "string") result[key] = value;
          }
        }
        return result;
      };

      const importedFlags = readBooleanRecord(record["flags"]);
      setFlags(
        Object.entries(importedFlags).map(([name, enabled]) => ({
          name,
          enabled,
        })),
      );
      setCopy(readStringRecord(record["copy"]));
      setErrors(readStringRecord(record["errors"]));
      setImportError("");
    } catch {
      setImportError("Ese archivo no es un config.json válido de WiringKit.");
    }
  }

  return (
    <div className="layout">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">W</span>
          <div>
            <strong>WiringPanel</strong>
            <span>Panel de cableado</span>
          </div>
        </div>
        <span className="badge">Privado</span>
      </header>

      <main className="content">
        <section className="hero">
          <h1>Interruptores</h1>
          <p>
            Prende y apaga funciones de tu app sin publicar una version
            nueva. Esto nunca llega al usuario final.
          </p>
          <div className="stats">
            <div className="stat">
              <strong>{flags.length}</strong>
              <span>Total</span>
            </div>
            <div className="stat">
              <strong>{enabledCount}</strong>
              <span>Prendidos</span>
            </div>
            <div className="stat">
              <strong>{flags.length - enabledCount}</strong>
              <span>Apagados</span>
            </div>
          </div>
        </section>

        <div className="grid">
          <section className="card">
            <h2>Feature Flags</h2>

            <div className="flag-list">
              {flags.map((flag) => (
                <article className="flag" key={flag.name}>
                  <div className="flag-info">
                    <strong>{flag.name}</strong>
                    <span className={flag.enabled ? "status on" : "status"}>
                      {flag.enabled ? "Prendido" : "Apagado"}
                    </span>
                  </div>
                  <div className="flag-actions">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={flag.enabled}
                      aria-label={flag.name}
                      className={flag.enabled ? "switch on" : "switch"}
                      onClick={() => toggleFlag(flag.name)}
                    >
                      <span className="switch-thumb" />
                    </button>
                    <button
                      type="button"
                      className="ghost-button"
                      onClick={() => removeFlag(flag.name)}
                    >
                      Borrar
                    </button>
                  </div>
                </article>
              ))}

              {flags.length === 0 && (
                <p className="empty">
                  No hay interruptores. Agrega el primero abajo.
                </p>
              )}
            </div>

            <form
              className="add-form"
              onSubmit={(event) => {
                event.preventDefault();
                addFlag();
              }}
            >
              <input
                value={newFlagName}
                onChange={(event) => setNewFlagName(event.target.value)}
                placeholder="nombreDelInterruptor"
              />
              <button type="submit" className="primary-button">
                Agregar
              </button>
            </form>
          </section>

          <section className="card code-card">
            <div className="code-header">
              <h2>config.json</h2>
              <span>Lo que lee WiringKit</span>
            </div>
            <pre>{configJson}</pre>
            <div className="code-actions">
              <button
                type="button"
                className="primary-button"
                onClick={downloadConfig}
              >
                Descargar
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={copyConfig}
              >
                {copied ? "Copiado" : "Copiar JSON"}
              </button>
              <label className="secondary-button">
                Importar
                <input
                  type="file"
                  accept="application/json,.json"
                  style={{ display: "none" }}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void importConfig(file);
                    event.target.value = "";
                  }}
                />
              </label>
              <label className="secondary-button">
                Importar
                <input
                  type="file"
                  accept="application/json,.json"
                  style={{ display: "none" }}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void importConfig(file);
                    event.target.value = "";
                  }}
                />
              </label>
            </div>
            {importError !== "" && <p className="empty">{importError}</p>}
          </section>
        </div>

        <section className="card">
          <CopyEditor value={copy} onChange={setCopy} />
        </section>

        <section className="card">
          <ErrorTranslatorEditor value={errors} onChange={setErrors} />
        </section>

      </main>
    </div>
  );
}
