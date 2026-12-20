import type { CSSProperties } from 'react';

export type UmbrellaConfig = {
  readonly failureThreshold: number;
  readonly resetTimeoutMs: number;
};

type UmbrellaEditorProps = {
  readonly value: UmbrellaConfig;
  readonly onChange: (next: UmbrellaConfig) => void;
};

const styles: Record<string, CSSProperties> = {
  section: { display: 'flex', flexDirection: 'column', gap: 16 },
  title: { margin: 0, fontSize: 20 },
  description: { margin: 0, opacity: 0.75 },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: 12,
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
    padding: '8px 10px',
  },
  hint: { fontSize: 13, opacity: 0.75 },
};

function toPositiveInteger(rawValue: string, fallback: number): number {
  const parsed = Number.parseInt(rawValue, 10);
  if (Number.isNaN(parsed) || parsed < 1) return fallback;
  return parsed;
}

export function UmbrellaEditor({ value, onChange }: UmbrellaEditorProps) {
  return (
    <section style={styles.section}>
      <h2 style={styles.title}>Umbrella</h2>
      <p style={styles.description}>
        Ajustes del paraguas. El estado en vivo vive en cada app; aquí solo
        se configura cómo se comporta.
      </p>

      <div style={styles.grid}>
        <label style={styles.field}>
          <span style={styles.label}>Fallos para abrir el circuito</span>
          <input
            style={styles.input}
            type="number"
            min={1}
            step={1}
            value={value.failureThreshold}
            onChange={(event) =>
              onChange({
                ...value,
                failureThreshold: toPositiveInteger(
                  event.target.value,
                  value.failureThreshold,
                ),
              })
            }
          />
          <span style={styles.hint}>
            Después de estos fallos seguidos, Umbrella deja de intentar.
          </span>
        </label>

        <label style={styles.field}>
          <span style={styles.label}>Espera antes de reintentar (ms)</span>
          <input
            style={styles.input}
            type="number"
            min={1}
            step={1000}
            value={value.resetTimeoutMs}
            onChange={(event) =>
              onChange({
                ...value,
                resetTimeoutMs: toPositiveInteger(
                  event.target.value,
                  value.resetTimeoutMs,
                ),
              })
            }
          />
          <span style={styles.hint}>
            30000 equivale a 30 segundos con el circuito abierto.
          </span>
        </label>
      </div>
    </section>
  );
}
