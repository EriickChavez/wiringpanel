import { useMemo, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';

export type ErrorConfig = Record<string, string>;

type ErrorTranslatorEditorProps = {
  readonly value: ErrorConfig;
  readonly onChange: (next: ErrorConfig) => void;
};

type ErrorRowProps = {
  readonly errorKey: string;
  readonly text: string;
  readonly existingKeys: readonly string[];
  readonly onRename: (previousKey: string, nextKey: string) => void;
  readonly onMessageChange: (key: string, text: string) => void;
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

function ErrorRow({
  errorKey,
  text,
  existingKeys,
  onRename,
  onMessageChange,
  onDelete,
}: ErrorRowProps) {
  const [draftKey, setDraftKey] = useState(errorKey);
  const [error, setError] = useState<string | null>(null);

  const commitKey = () => {
    const nextKey = draftKey.trim();
    const keyError = getKeyError(nextKey, existingKeys, errorKey);

    if (keyError) {
      setError(keyError);
      setDraftKey(errorKey);
      return;
    }

    setError(null);
    setDraftKey(nextKey);
    if (nextKey !== errorKey) onRename(errorKey, nextKey);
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
          placeholder="auth/invalid-credentials"
        />
        {error ? <span style={styles.error}>{error}</span> : null}
      </label>

      <label style={styles.field}>
        <span style={styles.label}>Mensaje</span>
        <textarea
          style={styles.textarea}
          value={text}
          onChange={(event) => onMessageChange(errorKey, event.target.value)}
          placeholder="Mensaje que verá el usuario"
        />
      </label>

      <button
        type="button"
        style={styles.button}
        onClick={() => onDelete(errorKey)}
      >
        Eliminar
      </button>
    </div>
  );
}

export function ErrorTranslatorEditor({ value, onChange }: ErrorTranslatorEditorProps) {
  const [search, setSearch] = useState('');
  const [newKey, setNewKey] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const keys = useMemo(() => Object.keys(value).sort(), [value]);

  const visibleKeys = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (query.length === 0) return keys;

    return keys.filter(
      (key) =>
        key.toLowerCase().includes(query) ||
        (value[key] ?? "").toLowerCase().includes(query),
    );
  }, [keys, search, value]);

  const renameKey = (previousKey: string, nextKey: string) => {
    const nextValue: ErrorConfig = {};
    for (const key of keys) {
      nextValue[key === previousKey ? nextKey : key] = value[key] ?? "";
    }
    onChange(nextValue);
  };

  const deleteKey = (key: string) => {
    const nextValue = { ...value };
    delete nextValue[key];
    onChange(nextValue);
  };

  const addError = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const key = newKey.trim();
    const keyError = getKeyError(key, keys);

    if (keyError) {
      setFormError(keyError);
      return;
    }

    setFormError(null);
    onChange({ ...value, [key]: newMessage });
    setNewKey('');
    setNewMessage('');
    setSearch('');
  };

  return (
    <section style={styles.section}>
      <div style={styles.header}>
        <h2 style={styles.title}>Error Translator ({keys.length})</h2>
        <input
          style={styles.search}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar código o mensaje"
        />
      </div>

      {visibleKeys.length > 0 ? (
        <div style={styles.list}>
          {visibleKeys.map((key) => (
            <ErrorRow
              key={key}
              errorKey={key}
              text={value[key] ?? ""}
              existingKeys={keys}
              onRename={renameKey}
              onMessageChange={(errorKey, text) =>
                onChange({ ...value, [errorKey]: text })
              }
              onDelete={deleteKey}
            />
          ))}
        </div>
      ) : (
        <div style={styles.empty}>
          {keys.length === 0
            ? 'Todavía no hay errores. Agrega el primero abajo.'
            : 'Ningún error coincide con la búsqueda.'}
        </div>
      )}

      <form style={styles.form} onSubmit={addError}>
        <label style={styles.field}>
          <span style={styles.label}>Nuevo código</span>
          <input
            style={styles.input}
            value={newKey}
            onChange={(event) => setNewKey(event.target.value)}
            placeholder="auth/invalid-credentials"
          />
        </label>

        <label style={styles.field}>
          <span style={styles.label}>Mensaje</span>
          <textarea
            style={styles.textarea}
            value={newMessage}
            onChange={(event) => setNewMessage(event.target.value)}
            placeholder="Correo o contraseña incorrectos"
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
