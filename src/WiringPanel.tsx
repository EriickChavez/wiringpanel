import { useEffect, useMemo, useRef, useState } from "react";

export type WiringConfig = {
  readonly version: 1;
  readonly flags: Record<string, boolean>;
  readonly copy: Record<string, string>;
  readonly errors: Record<string, string>;
};

export type WiringPanelProps = {
  readonly initialConfig?: WiringConfig;
  readonly onChange?: (config: WiringConfig) => void;
  readonly onSave?: (config: WiringConfig) => void | Promise<void>;
};

type Section = "copy" | "flags" | "errors" | "json";

const DEFAULT_CONFIG: WiringConfig = {
  version: 1,
  flags: { newCheckout: false, betaTournaments: true },
  copy: {
    "en.HOME_TITLE": "Welcome",
    "es.HOME_TITLE": "Bienvenido",
    "en.HOME_SUBTITLE": "Edited from WiringPanel",
    "es.HOME_SUBTITLE": "Esto se edita desde WiringPanel",
  },
  errors: {
    "auth/invalid-credentials": "Correo o contraseña incorrectos",
    "network/timeout": "La conexión tardó demasiado, intenta de nuevo",
  },
};

const LOCALE_RE = /^[a-z]{2}(-[A-Za-z]{2})?$/;
const COPY_ID_RE = /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)*$/;

function splitCopyKey(fullKey: string): { locale: string; key: string } | null {
  const dot = fullKey.indexOf(".");
  if (dot <= 0) return null;
  const locale = fullKey.slice(0, dot);
  const key = fullKey.slice(dot + 1);
  if (!LOCALE_RE.test(locale) || !COPY_ID_RE.test(key)) return null;
  return { locale, key };
}

function legacyCopyTarget(fullKey: string): string | null {
  const dot = fullKey.indexOf(".");
  if (dot <= 0) return null;
  const locale = fullKey.slice(0, dot);
  if (!LOCALE_RE.test(locale)) return null;
  const id = fullKey
    .slice(dot + 1)
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toUpperCase();
  return COPY_ID_RE.test(id) ? `${locale}.${id}` : null;
}

function namespaceOf(key: string): string {
  const dot = key.indexOf(".");
  const slash = key.indexOf("/");
  const underscore = key.indexOf("_");
  const cut = [dot, slash, underscore]
    .filter((i) => i > 0)
    .sort((a, b) => a - b)[0];
  return cut === undefined ? "general" : key.slice(0, cut);
}

type Change = { label: string; before: string; after: string };

function diffConfigs(base: WiringConfig, next: WiringConfig): Change[] {
  const changes: Change[] = [];
  const walk = (
    section: string,
    a: Record<string, string | boolean>,
    b: Record<string, string | boolean>,
  ) => {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const key of [...keys].sort()) {
      const before = a[key];
      const after = b[key];
      if (before === after) continue;
      changes.push({
        label: `${section} · ${key}`,
        before: before === undefined ? "—" : String(before),
        after: after === undefined ? "—" : String(after),
      });
    }
  };
  walk("copy", base.copy, next.copy);
  walk("flags", base.flags, next.flags);
  walk("errors", base.errors, next.errors);
  return changes;
}

export function WiringPanel({ initialConfig, onChange, onSave }: WiringPanelProps) {
  const start = initialConfig ?? DEFAULT_CONFIG;
  const [baseline, setBaseline] = useState<WiringConfig>(start);
  const [config, setConfig] = useState<WiringConfig>(start);
  const [section, setSection] = useState<Section>("copy");
  const [namespace, setNamespace] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState("");
  const [showDiff, setShowDiff] = useState(false);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [importError, setImportError] = useState("");
  const [extraLocales, setExtraLocales] = useState<readonly string[]>([]);
  const [extraCopyKeys, setExtraCopyKeys] = useState<readonly string[]>([]);
  const [newLocale, setNewLocale] = useState("");
  const [addingKey, setAddingKey] = useState(false);
  const [newKey, setNewKey] = useState("");
  const [newFlag, setNewFlag] = useState("");
  const [addingFlag, setAddingFlag] = useState(false);
  const [newErrorKey, setNewErrorKey] = useState("");
  const [addingError, setAddingError] = useState(false);
  const [expandedFlag, setExpandedFlag] = useState<string | null>(null);
  const [copyFilter, setCopyFilter] = useState<"all" | "missing" | "modified">("all");
  const [paletteIndex, setPaletteIndex] = useState(0);
  const [groupSearch, setGroupSearch] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const paletteInput = useRef<HTMLInputElement>(null);

  const changes = useMemo(() => diffConfigs(baseline, config), [baseline, config]);
  const changedLabels = useMemo(
    () => new Set(changes.map((c) => c.label)),
    [changes],
  );

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    onChangeRef.current?.(config);
  }, [config]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen(true);
      }
      if (event.key === "Escape") setPaletteOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (paletteOpen) paletteInput.current?.focus();
  }, [paletteOpen]);

  // ---- copy derivado ----
  const copyKeys = useMemo(() => {
    const keys = new Set<string>(extraCopyKeys);
    for (const fullKey of Object.keys(config.copy)) {
      const split = splitCopyKey(fullKey);
      if (split) keys.add(split.key);
    }
    return [...keys].sort();
  }, [config.copy, extraCopyKeys]);

  const legacyCopyEntries = useMemo(
    () =>
      Object.entries(config.copy)
        .filter(([fullKey]) => splitCopyKey(fullKey) === null)
        .sort(([a], [b]) => a.localeCompare(b)),
    [config.copy],
  );

  const locales = useMemo(() => {
    const found = new Set<string>(["en", ...extraLocales]);
    for (const fullKey of Object.keys(config.copy)) {
      const split = splitCopyKey(fullKey);
      if (split) found.add(split.locale);
    }
    return [...found].sort((a, b) =>
      a === "en" ? -1 : b === "en" ? 1 : a.localeCompare(b),
    );
  }, [config.copy, extraLocales]);

  const namespaces = useMemo(() => {
    const source =
      section === "copy"
        ? copyKeys
        : section === "errors"
          ? Object.keys(config.errors)
          : [];
    const counts = new Map<string, number>();
    for (const key of source) {
      const ns = namespaceOf(key);
      counts.set(ns, (counts.get(ns) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [section, copyKeys, config.errors]);

  const completeness = (locale: string): number => {
    if (copyKeys.length === 0) return 100;
    const done = copyKeys.filter(
      (key) => config.copy[`${locale}.${key}`] !== undefined,
    ).length;
    return Math.round((done / copyKeys.length) * 100);
  };

  const placeholdersOf = (text: string | undefined): string =>
    [...(text ?? "").matchAll(/\{[^}]+\}/g)].map((m) => m[0]).sort().join(" ");

  const placeholderMismatch = (key: string): boolean => {
    const base = placeholdersOf(config.copy[`en.${key}`]);
    return locales.some((locale) => {
      const value = config.copy[`${locale}.${key}`];
      return value !== undefined && placeholdersOf(value) !== base;
    });
  };

  const query = search.trim().toLowerCase();
  const visibleCopyKeys = copyKeys.filter((key) => {
    if (namespace !== "all" && namespaceOf(key) !== namespace) return false;
    if (copyFilter === "missing" && locales.every((l) => config.copy[`${l}.${key}`] !== undefined)) return false;
    if (copyFilter === "modified" && !locales.some((l) => changedLabels.has(`copy · ${l}.${key}`))) return false;
    if (query === "") return true;
    if (key.toLowerCase().includes(query)) return true;
    return locales.some((locale) =>
      (config.copy[`${locale}.${key}`] ?? "").toLowerCase().includes(query),
    );
  });

  const flagNames = Object.keys(config.flags).sort();
  const visibleFlags = flagNames.filter(
    (name) => query === "" || name.toLowerCase().includes(query),
  );
  const errorKeys = Object.keys(config.errors).sort();
  const visibleErrors = errorKeys.filter((key) => {
    if (namespace !== "all" && namespaceOf(key) !== namespace) return false;
    if (query === "") return true;
    return (
      key.toLowerCase().includes(query) ||
      (config.errors[key] ?? "").toLowerCase().includes(query)
    );
  });

  // ---- mutaciones ----
  const setCopyCell = (locale: string, key: string, text: string) => {
    const next = { ...config.copy };
    if (text === "") {
      delete next[`${locale}.${key}`];
      // Keep the row alive: only the delete button removes it.
      setExtraCopyKeys((keys) =>
        keys.includes(key) ? keys : [...keys, key],
      );
    } else {
      next[`${locale}.${key}`] = text;
    }
    setConfig({ ...config, copy: next });
  };

  const deleteCopyKey = (key: string) => {
    const next = { ...config.copy };
    for (const locale of locales) delete next[`${locale}.${key}`];
    setExtraCopyKeys((keys) => keys.filter((k) => k !== key));
    setConfig({ ...config, copy: next });
  };

  const addCopyKey = () => {
    const key = newKey.trim();
    if (!COPY_ID_RE.test(key) || copyKeys.includes(key)) return;
    setExtraCopyKeys((keys) => [...keys, key]);
    setNewKey("");
    setAddingKey(false);
    setNamespace(namespaceOf(key));
    setSearch("");
  };

  const convertLegacyCopyKey = (fullKey: string) => {
    const target = legacyCopyTarget(fullKey);
    if (target === null || config.copy[target] !== undefined) return;
    const next = { ...config.copy };
    next[target] = next[fullKey] ?? "";
    delete next[fullKey];
    setConfig({ ...config, copy: next });
  };

  const convertAllLegacyCopyKeys = () => {
    const next = { ...config.copy };
    for (const [fullKey] of legacyCopyEntries) {
      const target = legacyCopyTarget(fullKey);
      if (target === null || next[target] !== undefined) continue;
      next[target] = next[fullKey] ?? "";
      delete next[fullKey];
    }
    setConfig({ ...config, copy: next });
  };

  const deleteLegacyCopyKey = (fullKey: string) => {
    const next = { ...config.copy };
    delete next[fullKey];
    setConfig({ ...config, copy: next });
  };

  const addLocale = () => {
    const locale = newLocale.trim();
    if (!LOCALE_RE.test(locale) || locales.includes(locale)) return;
    setExtraLocales([...extraLocales, locale]);
    setNewLocale("");
  };

  const toggleFlag = (name: string) =>
    setConfig({
      ...config,
      flags: { ...config.flags, [name]: !(config.flags[name] ?? false) },
    });

  const deleteFlag = (name: string) => {
    const next = { ...config.flags };
    delete next[name];
    setConfig({ ...config, flags: next });
  };

  const addFlag = () => {
    const name = newFlag.trim();
    if (name === "" || /\s/.test(name) || name in config.flags) return;
    setConfig({ ...config, flags: { ...config.flags, [name]: false } });
    setNewFlag("");
    setAddingFlag(false);
  };

  const setErrorText = (key: string, text: string) =>
    setConfig({ ...config, errors: { ...config.errors, [key]: text } });

  const deleteError = (key: string) => {
    const next = { ...config.errors };
    delete next[key];
    setConfig({ ...config, errors: next });
  };

  const addError = () => {
    const key = newErrorKey.trim();
    if (key === "" || /\s/.test(key) || key in config.errors) return;
    setConfig({ ...config, errors: { ...config.errors, [key]: "" } });
    setNewErrorKey("");
    setAddingError(false);
    setNamespace(namespaceOf(key));
  };

  async function save() {
    if (onSave === undefined) return;
    await onSave(config);
    setBaseline(config);
    setShowDiff(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  function discard() {
    setConfig(baseline);
    setShowDiff(false);
  }

  const configJson = JSON.stringify(config, null, 2);

  function download() {
    const blob = new Blob([configJson], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "config.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function copyJson() {
    await navigator.clipboard.writeText(configJson);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function importFile(file: File) {
    try {
      const data: unknown = JSON.parse(await file.text());
      if (typeof data !== "object" || data === null) throw new Error("invalid");
      const record = data as Record<string, unknown>;
      if (record["version"] !== 1) throw new Error("invalid");
      const readRecord = <T,>(
        input: unknown,
        check: (v: unknown) => v is T,
      ): Record<string, T> => {
        const result: Record<string, T> = {};
        if (typeof input === "object" && input !== null) {
          for (const [k, v] of Object.entries(input)) {
            if (check(v)) result[k] = v;
          }
        }
        return result;
      };
      setConfig({
        version: 1,
        flags: readRecord(record["flags"], (v): v is boolean => typeof v === "boolean"),
        copy: readRecord(record["copy"], (v): v is string => typeof v === "string"),
        errors: readRecord(record["errors"], (v): v is string => typeof v === "string"),
      });
      setImportError("");
      setShowDiff(true);
    } catch {
      setImportError("Ese archivo no es un config.json válido de WiringKit.");
    }
  }

  // ---- Cmd+K ----
  const paletteResults = useMemo(() => {
    const q = paletteQuery.trim().toLowerCase();
    const all: { section: Section; label: string; hint: string }[] = [
      ...copyKeys.map((key) => ({ section: "copy" as Section, label: key, hint: "copy" })),
      ...flagNames.map((name) => ({ section: "flags" as Section, label: name, hint: "flag" })),
      ...errorKeys.map((key) => ({ section: "errors" as Section, label: key, hint: "error" })),
    ];
    return all
      .filter((item) => q === "" || item.label.toLowerCase().includes(q))
      .slice(0, 12);
  }, [paletteQuery, copyKeys, flagNames, errorKeys]);

  const jumpTo = (target: Section, label: string) => {
    setSection(target);
    setNamespace(target === "flags" ? "all" : namespaceOf(label));
    setSearch(label);
    setPaletteOpen(false);
    setPaletteQuery("");
  };

  const goSection = (next: Section) => {
    setSection(next);
    setNamespace("all");
    setSearch("");
  };

  const missingCount = (key: string) =>
    locales.filter((locale) => config.copy[`${locale}.${key}`] === undefined).length;

  return (
    <div className="wiring-panel">
      <div className="wp-shell">
        <aside className="wp-side">
          <div className="wp-side-title">
            <strong>Configuración</strong>
            <span>Sin publicar versión nueva</span>
          </div>

          <button type="button" className="wp-search-btn" onClick={() => setPaletteOpen(true)}>
            Buscar… <kbd>⌘K</kbd>
          </button>

          <nav className="wp-nav">
            <button type="button" className={section === "copy" ? "active" : ""} onClick={() => goSection("copy")}>
              Copy <span>{copyKeys.length}</span>
            </button>
            <button type="button" className={section === "flags" ? "active" : ""} onClick={() => goSection("flags")}>
              Flags <span>{flagNames.filter((n) => config.flags[n]).length}/{flagNames.length}</span>
            </button>
            <button type="button" className={section === "errors" ? "active" : ""} onClick={() => goSection("errors")}>
              Errores <span>{errorKeys.length}</span>
            </button>
            <button type="button" className={section === "json" ? "active" : ""} onClick={() => goSection("json")}>
              JSON <span>{changes.length > 0 ? `${changes.length} cambios` : ""}</span>
            </button>
          </nav>

          {section === "copy" && (
            <div className="wp-group">
              <span className="wp-group-label">Idiomas</span>
              {locales.map((locale) => (
                <div key={locale} className="wp-locale">
                  <span>{locale}</span>
                  <div className="wp-bar"><i style={{ width: `${completeness(locale)}%` }} /></div>
                  <span>{completeness(locale)}%</span>
                </div>
              ))}
              <div className="wp-add-locale">
                <input
                  value={newLocale}
                  onChange={(e) => setNewLocale(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addLocale()}
                  placeholder="+ idioma (fr)"
                />
              </div>
            </div>
          )}
        </aside>

        <main className="wp-main">
          <div className="wp-main-head">
            <div>
              <h2>
                {section === "copy" ? "Copy" : section === "flags" ? "Feature Flags" : section === "errors" ? "Errores" : "config.json"}
              </h2>
              <p>
                {section === "copy"
                  ? `${visibleCopyKeys.length} de ${copyKeys.length} claves · ${locales.join(", ")}`
                  : section === "flags"
                    ? `${flagNames.filter((n) => config.flags[n]).length} prendidos de ${flagNames.length}`
                    : section === "errors"
                      ? `${visibleErrors.length} de ${errorKeys.length} mensajes`
                      : "Lo que lee la app al arrancar"}
              </p>
            </div>
            {changes.length > 0 && <span className="wp-pending">{changes.length} sin guardar</span>}
          </div>
          {section !== "json" && (
            <div className="wp-toolbar">
              {(section === "copy" || section === "errors") && namespaces.length > 0 && (
                <div className="wp-picker">
                  <button
                    type="button"
                    className="wp-picker-btn"
                    onClick={() => {
                      setPickerOpen(!pickerOpen);
                      setGroupSearch("");
                    }}
                  >
                    {namespace === "all" ? "Todos los grupos" : namespace}
                    <span>▾</span>
                  </button>
                  {pickerOpen && (
                    <>
                      <div className="wp-picker-backdrop" onClick={() => setPickerOpen(false)} />
                      <div className="wp-picker-menu">
                        <input
                          autoFocus
                          value={groupSearch}
                          onChange={(e) => setGroupSearch(e.target.value)}
                          placeholder="Buscar grupo"
                        />
                        <button
                          type="button"
                          className={namespace === "all" ? "active" : ""}
                          onClick={() => {
                            setNamespace("all");
                            setPickerOpen(false);
                          }}
                        >
                          Todos <span>{section === "copy" ? copyKeys.length : errorKeys.length}</span>
                        </button>
                        {namespaces
                          .filter(([ns]) => ns.toLowerCase().includes(groupSearch.trim().toLowerCase()))
                          .map(([ns, count]) => (
                            <button
                              key={ns}
                              type="button"
                              className={namespace === ns ? "active" : ""}
                              onClick={() => {
                                setNamespace(ns);
                                setPickerOpen(false);
                              }}
                            >
                              {ns} <span>{count}</span>
                            </button>
                          ))}
                      </div>
                    </>
                  )}
                </div>
              )}
              <input
                className="wp-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={section === "copy" ? "Buscar clave o texto" : section === "flags" ? "Buscar flag" : "Buscar código o mensaje"}
              />
              {section === "copy" && (
                <>
                  <div className="wp-chips">
                    {(["all", "missing", "modified"] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        className={copyFilter === f ? "active" : ""}
                        onClick={() => setCopyFilter(f)}
                      >
                        {f === "all" ? "Todos" : f === "missing" ? "Faltantes" : "Modificados"}
                      </button>
                    ))}
                  </div>
                  <button type="button" className="primary-button wp-add-btn" onClick={() => setAddingKey(!addingKey)}>+ Clave</button>
                </>
              )}
              {section === "flags" && (
                <button type="button" className="primary-button wp-add-btn" onClick={() => setAddingFlag(!addingFlag)}>+ Flag</button>
              )}
              {section === "errors" && (
                <button type="button" className="primary-button wp-add-btn" onClick={() => setAddingError(!addingError)}>+ Error</button>
              )}
              <div className="wp-toolbar-actions">
                {changes.length > 0 && (
                  <>
                    <button type="button" className="wp-pending" onClick={() => setShowDiff(!showDiff)}>
                      {`${changes.length} ${changes.length === 1 ? "cambio" : "cambios"}`}
                    </button>
                    <button type="button" className="secondary-button" onClick={discard}>Descartar</button>
                  </>
                )}
                {saved && changes.length === 0 && <span className="wp-saved">Guardado</span>}
                {onSave !== undefined && (
                  <button
                    type="button"
                    className="primary-button"
                    disabled={changes.length === 0}
                    onClick={() => void save()}
                  >
                    Guardar
                  </button>
                )}
              </div>
              <div className="wp-toolbar-break" />
            </div>
          )}

          {section === "copy" && (
            <>
              {legacyCopyEntries.length > 0 && (
                <div className="wp-legacy">
                  <div className="wp-legacy-head">
                    <strong>Claves en formato viejo</strong>
                    <span>
                      Ya no se usan en la app. Conviértelas al ID nuevo o
                      bórralas.
                    </span>
                    <button
                      type="button"
                      className="ghost-button"
                      onClick={convertAllLegacyCopyKeys}
                    >
                      Convertir todas
                    </button>
                  </div>
                  {legacyCopyEntries.map(([fullKey, value]) => {
                    const target = legacyCopyTarget(fullKey);
                    const blocked =
                      target === null || config.copy[target] !== undefined;
                    return (
                      <div className="wp-legacy-row" key={fullKey}>
                        <code>{fullKey}</code>
                        <span className="wp-legacy-value">{value}</span>
                        <span>
                          {target === null
                            ? "sin conversión"
                            : blocked
                              ? `${target} ya existe`
                              : `→ ${target}`}
                        </span>
                        <button
                          type="button"
                          className="ghost-button"
                          disabled={blocked}
                          onClick={() => convertLegacyCopyKey(fullKey)}
                        >
                          Convertir
                        </button>
                        <button
                          type="button"
                          className="ghost-button"
                          onClick={() => deleteLegacyCopyKey(fullKey)}
                        >
                          Borrar
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
              {addingKey && (
                <form className="wp-inline-form" onSubmit={(e) => { e.preventDefault(); addCopyKey(); }}>
                  <input autoFocus value={newKey} onChange={(e) => setNewKey(e.target.value)} placeholder="HOME_GREETING" />
                  <button type="submit" className="primary-button">Agregar</button>
                  <span>Usa el ID exacto de la app, en mayúsculas. Se crea en en, los demás idiomas quedan pendientes.</span>
                </form>
              )}
              <div className="wp-table-wrap">
                <table className="wp-table">
                  <thead>
                    <tr>
                      <th className="wp-key-col">Clave</th>
                      {locales.map((locale) => <th key={locale}>{locale}</th>)}
                      <th aria-label="Acciones" />
                    </tr>
                  </thead>
                  <tbody>
                    {visibleCopyKeys.map((key) => {
                      const dirty = locales.some((locale) =>
                        changedLabels.has(`copy · ${locale}.${key}`),
                      );
                      return (
                        <tr key={key} className={dirty ? "dirty" : ""}>
                          <td className="wp-key">
                            {dirty && <i className="wp-dot" />}
                            <code>{key}</code>
                            {missingCount(key) > 0 && (
                              <span className="wp-missing">{missingCount(key)} sin traducir</span>
                            )}
                            {placeholderMismatch(key) && (
                              <span className="wp-warn">{"{…}"} no coincide con en</span>
                            )}
                          </td>
                          {locales.map((locale) => {
                            const value = config.copy[`${locale}.${key}`];
                            return (
                              <td key={locale} className={value === undefined ? "wp-cell missing" : "wp-cell"}>
                                <input
                                  value={value ?? ""}
                                  placeholder="—"
                                  onChange={(e) => setCopyCell(locale, key, e.target.value)}
                                />
                              </td>
                            );
                          })}
                          <td>
                            <button type="button" className="ghost-button" onClick={() => deleteCopyKey(key)}>✕</button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {visibleCopyKeys.length === 0 && (
                  <p className="empty">Nada por aquí. Agrega una clave o limpia la búsqueda.</p>
                )}
              </div>
            </>
          )}

          {section === "flags" && (
            <>
              {addingFlag && (
                <form className="wp-inline-form" onSubmit={(e) => { e.preventDefault(); addFlag(); }}>
                  <input autoFocus value={newFlag} onChange={(e) => setNewFlag(e.target.value)} placeholder="nombreDelFlag" />
                  <button type="submit" className="primary-button">Agregar</button>
                </form>
              )}
              <div className="wp-rows">
                {visibleFlags.map((name) => {
                  const enabled = config.flags[name] ?? false;
                  const dirty = changedLabels.has(`flags · ${name}`);
                  const open = expandedFlag === name;
                  return (
                    <div key={name} className={dirty ? "wp-row dirty" : "wp-row"}>
                      <button type="button" className="wp-row-main" onClick={() => setExpandedFlag(open ? null : name)}>
                        {dirty && <i className="wp-dot" />}
                        <code>{name}</code>
                        <span className={enabled ? "status on" : "status"}>{enabled ? "Prendido" : "Apagado"}</span>
                      </button>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        aria-label={name}
                        className={enabled ? "switch on" : "switch"}
                        onClick={() => toggleFlag(name)}
                      >
                        <span className="switch-thumb" />
                      </button>
                      {open && (
                        <div className="wp-row-detail">
                          <span>
                            {baseline.flags[name] === undefined
                              ? "Nuevo, aún sin guardar."
                              : `Guardado como ${baseline.flags[name] ? "prendido" : "apagado"}.`}
                          </span>
                          <button type="button" className="ghost-button" onClick={() => deleteFlag(name)}>Borrar flag</button>
                        </div>
                      )}
                    </div>
                  );
                })}
                {visibleFlags.length === 0 && <p className="empty">Ningún flag coincide.</p>}
              </div>
            </>
          )}

          {section === "errors" && (
            <>
              {addingError && (
                <form className="wp-inline-form" onSubmit={(e) => { e.preventDefault(); addError(); }}>
                  <input autoFocus value={newErrorKey} onChange={(e) => setNewErrorKey(e.target.value)} placeholder="auth/invalid-credentials" />
                  <button type="submit" className="primary-button">Agregar</button>
                </form>
              )}
              <div className="wp-table-wrap">
                <table className="wp-table">
                  <thead>
                    <tr><th className="wp-key-col">Código</th><th>Mensaje</th><th aria-label="Acciones" /></tr>
                  </thead>
                  <tbody>
                    {visibleErrors.map((key) => {
                      const dirty = changedLabels.has(`errors · ${key}`);
                      return (
                        <tr key={key} className={dirty ? "dirty" : ""}>
                          <td className="wp-key">{dirty && <i className="wp-dot" />}<code>{key}</code></td>
                          <td className="wp-cell">
                            <input
                              value={config.errors[key] ?? ""}
                              placeholder="Mensaje que verá el usuario"
                              onChange={(e) => setErrorText(key, e.target.value)}
                            />
                          </td>
                          <td>
                            <button type="button" className="ghost-button" onClick={() => deleteError(key)}>✕</button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {visibleErrors.length === 0 && <p className="empty">Ningún error coincide.</p>}
              </div>
            </>
          )}

          {section === "json" && (
            <div className="wp-json">
              <div className="code-actions">
                <button type="button" className="secondary-button" onClick={download}>Descargar</button>
                <button type="button" className="secondary-button" onClick={() => void copyJson()}>
                  {copied ? "Copiado" : "Copiar JSON"}
                </button>
                <label className="secondary-button">
                  Importar
                  <input
                    type="file"
                    accept="application/json,.json"
                    style={{ display: "none" }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void importFile(file);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
              {importError !== "" && <p className="empty">{importError}</p>}
              <pre>{configJson}</pre>
            </div>
          )}

          {showDiff && changes.length > 0 && (
            <div className="wp-diff">
              <strong>Cambios sin guardar</strong>
              {changes.map((change) => (
                <div key={change.label} className="wp-diff-row">
                  <code>{change.label}</code>
                  <span className="wp-before">{change.before}</span>
                  <span>→</span>
                  <span className="wp-after">{change.after}</span>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>

      {paletteOpen && (
        <div className="wp-palette-backdrop" onClick={() => setPaletteOpen(false)}>
          <div className="wp-palette" onClick={(e) => e.stopPropagation()}>
            <input
              ref={paletteInput}
              value={paletteQuery}
              onChange={(e) => {
                setPaletteQuery(e.target.value);
                setPaletteIndex(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setPaletteIndex(Math.min(paletteIndex + 1, paletteResults.length - 1));
                }
                if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setPaletteIndex(Math.max(paletteIndex - 1, 0));
                }
                const selected = paletteResults[paletteIndex];
                if (e.key === "Enter" && selected) jumpTo(selected.section, selected.label);
              }}
              placeholder="Buscar clave, flag o error…"
            />
            {paletteResults.map((item, index) => (
              <button
                key={`${item.section}-${item.label}`}
                type="button"
                className={index === paletteIndex ? "selected" : ""}
                onMouseEnter={() => setPaletteIndex(index)}
                onClick={() => jumpTo(item.section, item.label)}
              >
                <code>{item.label}</code>
                <span>{item.hint}</span>
              </button>
            ))}
            {paletteResults.length === 0 && <p className="empty">Sin resultados.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
