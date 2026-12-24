'use client';

export interface GridEntry {
  id: string;
  clueNumber: number;
  direction: 'ACROSS' | 'DOWN';
  row: number;
  col: number;
  length: number;
}

interface CellInfo {
  filled: boolean;
  clueNumber?: number;
  letter?: string;
  entryIds: string[];
}

function buildGrid(rows: number, cols: number, entries: GridEntry[], solved: Record<string, string>) {
  const grid: CellInfo[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({ filled: false, entryIds: [] as string[] })),
  );

  for (const entry of entries) {
    const word = solved[entry.id];
    for (let i = 0; i < entry.length; i++) {
      const r = entry.direction === 'DOWN' ? entry.row + i : entry.row;
      const c = entry.direction === 'ACROSS' ? entry.col + i : entry.col;
      if (r >= rows || c >= cols) continue;
      const cell = grid[r][c];
      cell.filled = true;
      cell.entryIds.push(entry.id);
      if (i === 0) cell.clueNumber = entry.clueNumber;
      if (word) cell.letter = word[i];
    }
  }

  return grid;
}

export function CrosswordGrid({
  rows,
  cols,
  entries,
  solved,
  selectedEntryId,
  onSelectCell,
}: {
  rows: number;
  cols: number;
  entries: GridEntry[];
  solved: Record<string, string>;
  selectedEntryId: string | null;
  onSelectCell: (entryIds: string[]) => void;
}) {
  const grid = buildGrid(rows, cols, entries, solved);
  const selected = entries.find((e) => e.id === selectedEntryId);

  const isInSelected = (r: number, c: number) => {
    if (!selected) return false;
    if (selected.direction === 'ACROSS') {
      return r === selected.row && c >= selected.col && c < selected.col + selected.length;
    }
    return c === selected.col && r >= selected.row && r < selected.row + selected.length;
  };

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gap: 3,
        width: '100%',
        maxWidth: 560,
        // Lets the letters below scale with the grid (cqw). Height comes from the square cells.
        containerType: 'inline-size',
      }}
    >
      {grid.map((row, r) =>
        row.map((cell, c) => {
          if (!cell.filled) {
            return <div key={`${r}-${c}`} style={{ background: 'transparent' }} />;
          }
          const active = isInSelected(r, c);
          return (
            <button
              key={`${r}-${c}`}
              onClick={() => onSelectCell(cell.entryIds)}
              aria-label={cell.letter ? `Letter ${cell.letter}` : 'Empty crossword cell'}
              style={{
                position: 'relative',
                background: active ? 'var(--coral-dim)' : 'var(--surface-raised)',
                border: `1px solid ${active ? 'var(--coral)' : 'var(--line)'}`,
                borderRadius: 4,
                color: 'var(--paper)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: 'var(--display)',
                fontWeight: 700,
                // Sized from the column width so a letter can never stretch its square.
                fontSize: `min(20px, ${60 / cols}cqw)`,
                lineHeight: 1,
                minWidth: 0,
                minHeight: 0,
                cursor: 'pointer',
                padding: 0,
                aspectRatio: '1 / 1',
              }}
            >
              {cell.clueNumber && (
                <span
                  style={{
                    position: 'absolute',
                    top: 1,
                    left: 2,
                    fontSize: '0.4em',
                    lineHeight: 1,
                    fontFamily: 'var(--body)',
                    fontWeight: 600,
                    color: 'var(--paper-dim)',
                  }}
                >
                  {cell.clueNumber}
                </span>
              )}
              {cell.letter ?? ''}
            </button>
          );
        }),
      )}
    </div>
  );
}
