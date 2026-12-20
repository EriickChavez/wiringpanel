import { useMemo, useState } from "react";

type FlagEntry = {
  readonly name: string;
  readonly enabled: boolean;
};

export function App() {
  const [flags, setFlags] = useState<readonly FlagEntry[]>([
    { name: "newCheckout", enabled: false },
  ]);
  const [newFlagName, setNewFlagName] = useState("");

  const config = useMemo(() => {
    const flagsRecord: Record<string, boolean> = {};
    for (const flag of flags) {
      flagsRecord[flag.name] = flag.enabled;
    }
    return { version: 1, flags: flagsRecord };
  }, [flags]);

  const configJson = JSON.stringify(config, null, 2);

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

  return (
    <main>
      <h1>WiringPanel</h1>
      <p>Interruptores de tu app. Esto nunca llega al usuario final.</p>

      <section>
        <h2>Feature Flags</h2>
        {flags.map((flag) => (
          <div key={flag.name}>
            <label>
              <input
                type="checkbox"
                checked={flag.enabled}
                onChange={() => toggleFlag(flag.name)}
              />
              {flag.name}: {flag.enabled ? "prendido" : "apagado"}
            </label>
            <button type="button" onClick={() => removeFlag(flag.name)}>
              Borrar
            </button>
          </div>
        ))}

        <div>
          <input
            value={newFlagName}
            onChange={(event) => setNewFlagName(event.target.value)}
            placeholder="nombreDelInterruptor"
          />
          <button type="button" onClick={addFlag}>
            Agregar
          </button>
        </div>
      </section>

      <section>
        <h2>Configuracion que lee WiringKit</h2>
        <pre>{configJson}</pre>
        <button type="button" onClick={downloadConfig}>
          Descargar config.json
        </button>
      </section>
    </main>
  );
}
