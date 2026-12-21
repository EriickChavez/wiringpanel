import { useMemo, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';

export type CopyConfig = Record<string, string>;

type CopyEditorProps = {
  readonly value: CopyConfig;
  readonly onChange: (next: CopyConfig) => void;
};

type CopyRowProps = {
  readonly copyKey: string;
  readonly text: string;
  readonly existingKeys: readonly string[];
  readonly onRename: (previousKey: string, nextKey: string) => void;
  readonly onTextChange: (key: string, text: string) => void;
  readonly onDelete: (key: string) => void;
};

const styles: Record<string, CSSProperties> = {
  section: { display: 'flex', flexDirection: 'column', gap: 16 },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    flexWrap: 'wrap',
  },
  title: { margin: 0, fontSize: 15, fontWeight: 600 },
  search: { flex: '1 1 200px', minWidth: 0, padding: '8px 12px', border: '1px solid #e2e8f0', borderRadius: 10, outline: 'none' },
  list: { display: 'flex', flexDirection: 'column', gap: 12 },
  row: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))',
    gap: 12,
    alignItems: 'start',
    padding: 12,
    border: '1px solid #e2e8f0',
    borderRadius: 12,
  },
  field: { display: 'flex', flexDirection: 'column', gap: 6 },
  label: {
    fontSize: 12,
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  input: {
    width: '100%',
    boxSizing: 'border-box',
    padding: '8px 12px',
    border: '1px solid #e2e8f0',
    borderRadius: 10,
    outline: 'none',
  },
  textarea: {
    width: '100%',
    boxSizing: 'border-box',
    minHeight: 44,
    padding: '8px 10px',
    resize: 'vertical',
    fontFamily: 'inherit',
    border: '1px solid #e2e8f0',
    borderRadius: 10,
    outline: 'none',
  },
  error: { color: '#b00020', fontSize: 13 },
  empty: {
    padding: 16,
    border: '1px dashed #bbb',
    borderRadius: 12,
    textAlign: 'center',
  },
  form: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))',
    gap: 12,
    alignItems: 'end',
    padding: 12,
    border: '1px solid #e2e8f0',
    borderRadius: 12,
  },
  button: { padding: '8px 14px', cursor: 'pointer', border: '1px solid #0f172a', borderRadius: 10, background: '#0f172a', color: '#fff', alignSelf: 'end', justifySelf: 'start', width: 'auto' },
};

function getKeyError(
  key: string,
  existingKeys: readonly string[],
  currentKey?: string,
): string | null {
  const normalizedKey = key.trim();

  if (normalizedKey.length === 0) return 'La clave no puede estar vacía.';
  if (/\s/.test(normalizedKey)) return 'La clave no puede tener espacios.';
  if (
    existingKeys.some(
      (existingKey) =>
        existingKey === normalizedKey && existingKey !== currentKey,
    )
  ) {
    return 'Esa clave ya existe.';
  }

  return null;
}

function CopyRow({
  copyKey,
  text,
  existingKeys,
  onRename,
  onTextChange,
  onDelete,
}: CopyRowProps) {
  const [draftKey, setDraftKey] = useState(copyKey);
  const [error, setError] = useState<string | null>(null);

  const commitKey = () => {
    const nextKey = draftKey.trim();
    const keyError = getKeyError(nextKey, existingKeys, copyKey);

    if (keyError) {
      setError(keyError);
      setDraftKey(copyKey);
      return;
    }

    setError(null);
    setDraftKey(nextKey);
    if (nextKey !== copyKey) onRename(copyKey, nextKey);
  };

  return (
    <div style={styles.row}>
      <label style={styles.field}>
        <span style={styles.label}>Clave</span>
        <input
          style={styles.input}
          value={draftKey}
          onChange={(event) => setDraftKey(event.target.value)}
          onBlur={commitKey}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur();
          }}
          placeholder="home.title"
        />
        {error ? <span style={styles.error}>{error}</span> : null}
      </label>

      <label style={styles.field}>
        <span style={styles.label}>Texto</span>
        <textarea
          style={styles.textarea}
          value={text}
          onChange={(event) => onTextChange(copyKey, event.target.value)}
          placeholder="Texto que verá el usuario"
        />
      </label>

      <button
        type="button"
        style={styles.button}
        onClick={() => onDelete(copyKey)}
      >
        Eliminar
      </button>
    </div>
  );
}

export function CopyEditor({ value, onChange }: CopyEditorProps) {
  const [locale, setLocale] = useState('en');
  const [newLocale, setNewLocale] = useState('');
  const [search, setSearch] = useState('');
  const [newKey, setNewKey] = useState('');
  const [newText, setNewText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const allKeys = useMemo(() => Object.keys(value).sort(), [value]);
  const locales = useMemo(() => {
    const found = new Set<string>(['en', locale]);
    for (const key of allKeys) {
      const dot = key.indexOf('.');
      if (dot > 0) found.add(key.slice(0, dot));
    }
    return [...found].sort();
  }, [allKeys, locale]);
  // Claves del idioma activo, sin prefijo: home.title
  const keys = useMemo(
    () =>
      allKeys
        .filter((key) => key.startsWith(locale + '.'))
        .map((key) => key.slice(locale.length + 1)),
    [allKeys, locale],
  );
  const fullKey = (key: string) => locale + '.' + key;

  const visibleKeys = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (query.length === 0) return keys;

    return keys.filter(
      (key) =>
        key.toLowerCase().includes(query) ||
        (value[fullKey(key)] ?? "").toLowerCase().includes(query),
    );
  }, [keys, search, value, locale]);

  const renameKey = (previousKey: string, nextKey: string) => {
    const nextValue: CopyConfig = {};
    for (const key of allKeys) {
      nextValue[key === fullKey(previousKey) ? fullKey(nextKey) : key] =
        value[key] ?? "";
    }
    onChange(nextValue);
  };

  const deleteKey = (key: string) => {
    const nextValue = { ...value };
    delete nextValue[fullKey(key)];
    onChange(nextValue);
  };

  const addCopy = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const key = newKey.trim();
    const keyError = getKeyError(key, keys);

    if (keyError) {
      setFormError(keyError);
      return;
    }

    setFormError(null);
    onChange({ ...value, [fullKey(key)]: newText });
    setNewKey('');
    setNewText('');
    setSearch('');
  };

  return (
    <section style={styles.section}>
      <div style={styles.header}>
        <h2 style={styles.title}>Copy ({keys.length})</h2>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {locales.map((candidate) => (
            <button
              key={candidate}
              type="button"
              onClick={() => setLocale(candidate)}
              style={{
                ...styles.button,
                background: candidate === locale ? '#0f172a' : '#fff',
                color: candidate === locale ? '#fff' : '#0f172a',
              }}
            >
              {candidate}
            </button>
          ))}
          <input
            style={{ ...styles.input, width: 90 }}
            value={newLocale}
            onChange={(event) => setNewLocale(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return;
              event.preventDefault();
              const next = newLocale.trim();
              if (next.length > 0 && !/\s/.test(next)) {
                setLocale(next);
                setNewLocale('');
              }
            }}
            placeholder="+ idioma"
          />
        </div>
        <input
          style={styles.search}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar clave o texto"
        />
      </div>

      {visibleKeys.length > 0 ? (
        <div style={styles.list}>
          {visibleKeys.map((key) => (
            <CopyRow
              key={key}
              copyKey={key}
              text={value[fullKey(key)] ?? ""}
              existingKeys={keys}
              onRename={renameKey}
              onTextChange={(copyKey, text) =>
                onChange({ ...value, [fullKey(copyKey)]: text })
              }
              onDelete={deleteKey}
            />
          ))}
        </div>
      ) : (
        <div style={styles.empty}>
          {keys.length === 0
            ? 'Todavía no hay textos. Agrega el primero abajo.'
            : 'Ningún texto coincide con la búsqueda.'}
        </div>
      )}

      <form style={styles.form} onSubmit={addCopy}>
        <label style={styles.field}>
          <span style={styles.label}>Nueva clave</span>
          <input
            style={styles.input}
            value={newKey}
            onChange={(event) => setNewKey(event.target.value)}
            placeholder="home.title"
          />
        </label>

        <label style={styles.field}>
          <span style={styles.label}>Texto</span>
          <textarea
            style={styles.textarea}
            value={newText}
            onChange={(event) => setNewText(event.target.value)}
            placeholder="Bienvenido"
          />
        </label>

        <button type="submit" style={styles.button}>
          Agregar
        </button>

        {formError ? <span style={styles.error}>{formError}</span> : null}
      </form>
    </section>
  );
}
