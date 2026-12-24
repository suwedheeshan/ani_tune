'use client';

import { useEffect, useMemo, useState } from 'react';
import { CrosswordGrid, type GridEntry } from './CrosswordGrid';
import { AudioPlayer } from './AudioPlayer';

interface Clue {
  animeName: string;
  answerType: 'title' | 'artist';
  role: string;
  previewUrl: string | null;
  artworkUrl: string | null;
}

interface Entry extends GridEntry {
  clue: Clue;
}

interface Puzzle {
  date: string;
  theme: string;
  rows: number;
  cols: number;
  entries: Entry[];
}

export function GameBoard() {
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [solved, setSolved] = useState<Record<string, string>>({});
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [guess, setGuess] = useState('');
  const [status, setStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');

  useEffect(() => {
    fetch('/api/puzzle/daily')
      .then((res) => res.json())
      .then((data) => {
        if (data.error) throw new Error(data.error);
        setPuzzle(data);
        setSolved(loadSolved(data));
        setSelectedEntryId(data.entries[0]?.id ?? null);
      })
      .catch((err) => setLoadError(err.message));
  }, []);

  useEffect(() => {
    setGuess('');
    setStatus('idle');
  }, [selectedEntryId]);

  useEffect(() => {
    if (!puzzle || Object.keys(solved).length === 0) return;
    try {
      localStorage.setItem(storageKey(puzzle.date), JSON.stringify(solved));
    } catch {
      // Storage can be blocked; the game still works without it.
    }
  }, [puzzle, solved]);

  const selected = useMemo(
    () => puzzle?.entries.find((e) => e.id === selectedEntryId) ?? null,
    [puzzle, selectedEntryId],
  );

  const across = puzzle?.entries.filter((e) => e.direction === 'ACROSS') ?? [];
  const down = puzzle?.entries.filter((e) => e.direction === 'DOWN') ?? [];
  const solvedCount = Object.keys(solved).length;
  const total = puzzle?.entries.length ?? 0;

  async function submitGuess() {
    if (!selected || !guess.trim()) return;
    const res = await fetch('/api/puzzle/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entryId: selected.id, guess }),
    });
    const data = await res.json();
    if (data.correct) {
      setSolved((prev) => ({ ...prev, [selected.id]: guess.toUpperCase().replace(/[^A-Z]/g, '') }));
      setStatus('correct');
      setGuess('');
      const nextUnsolved = puzzle?.entries.find(
        (e) => e.id !== selected.id && !solved[e.id],
      );
      setTimeout(() => {
        setStatus('idle');
        if (nextUnsolved) setSelectedEntryId(nextUnsolved.id);
      }, 700);
    } else {
      setStatus('wrong');
      setTimeout(() => setStatus('idle'), 900);
    }
  }

  if (loadError) {
    return (
      <main style={styles.centered}>
        <p style={{ fontFamily: 'var(--body)', color: 'var(--paper-dim)', maxWidth: 420, textAlign: 'center' }}>
          Couldn't load today's puzzle: {loadError}
        </p>
      </main>
    );
  }

  if (!puzzle) {
    return (
      <main style={styles.centered}>
        <p style={{ fontFamily: 'var(--display)', fontSize: 28, letterSpacing: 1 }}>Loading today's puzzle…</p>
      </main>
    );
  }

  return (
    <main style={styles.page}>
      <header style={styles.header}>
        <div>
          <h1 style={styles.title}>AniTune</h1>
          <p style={styles.subtitle}>{puzzle.theme} · {puzzle.date}</p>
        </div>
        <div style={styles.progress}>
          {solvedCount} / {total} solved
        </div>
      </header>

      <div style={styles.layout}>
        <section style={styles.gridWrap}>
          <CrosswordGrid
            rows={puzzle.rows}
            cols={puzzle.cols}
            entries={puzzle.entries}
            solved={solved}
            selectedEntryId={selectedEntryId}
            onSelectCell={(entryIds) => {
              // Clicking a crossing square again switches between Across and Down.
              const next = (entryIds.indexOf(selectedEntryId ?? '') + 1) % entryIds.length;
              setSelectedEntryId(entryIds[next]);
            }}
          />

          <div style={styles.clueLists}>
            <ClueColumn title="Across" entries={across} solved={solved} selectedEntryId={selectedEntryId} onSelect={setSelectedEntryId} />
            <ClueColumn title="Down" entries={down} solved={solved} selectedEntryId={selectedEntryId} onSelect={setSelectedEntryId} />
          </div>
        </section>

        <aside className="now-playing" style={styles.nowPlaying}>
          <span style={styles.eyebrow}>Now Playing</span>
          {selected ? (
            <>
              <div style={styles.clueCard}>
                {selected.clue.artworkUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={selected.clue.artworkUrl} alt="" style={styles.artwork} />
                )}
                <div>
                  <p style={styles.animeName}>{selected.clue.animeName}</p>
                  <p style={styles.role}>{selected.clue.role} · {selected.clue.answerType === 'title' ? 'song title' : 'artist'} · {selected.length} letters</p>
                </div>
              </div>

              {selected.clue.previewUrl ? (
                <AudioPlayer src={selected.clue.previewUrl} />
              ) : (
                <p style={{ color: 'var(--paper-dim)', fontSize: 14 }}>No clip available for this one.</p>
              )}

              {solved[selected.id] ? (
                <p style={styles.solvedLabel}>✓ Solved: {solved[selected.id]}</p>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitGuess();
                  }}
                  style={styles.form}
                >
                  <input
                    value={guess}
                    onChange={(e) => setGuess(e.target.value)}
                    placeholder={selected.clue.answerType === 'title' ? 'Type the song title…' : 'Type the artist…'}
                    aria-label="Your guess"
                    autoComplete="off"
                    style={{
                      ...styles.input,
                      borderColor: status === 'wrong' ? 'var(--coral)' : 'var(--line)',
                    }}
                  />
                  <button type="submit" style={styles.submitButton}>
                    Guess
                  </button>
                </form>
              )}
              {status === 'wrong' && <p style={styles.wrongLabel}>Not quite — try again.</p>}
            </>
          ) : (
            <p style={{ color: 'var(--paper-dim)' }}>Select a clue to begin.</p>
          )}
        </aside>
      </div>
    </main>
  );
}

const storageKey = (date: string) => `anitune:${date}`;

/** Saved answers, limited to entries that still exist in this puzzle. */
function loadSolved(puzzle: Puzzle): Record<string, string> {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(puzzle.date)) ?? '{}');
    return Object.fromEntries(
      puzzle.entries.filter((e) => typeof saved[e.id] === 'string').map((e) => [e.id, saved[e.id]]),
    );
  } catch {
    return {};
  }
}

function ClueColumn({
  title,
  entries,
  solved,
  selectedEntryId,
  onSelect,
}: {
  title: string;
  entries: Entry[];
  solved: Record<string, string>;
  selectedEntryId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div style={{ flex: 1, minWidth: 200 }}>
      <h2 style={styles.clueColumnTitle}>{title}</h2>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {entries.map((e) => (
          <li key={e.id}>
            <button
              onClick={() => onSelect(e.id)}
              style={{
                ...styles.clueRow,
                background: e.id === selectedEntryId ? 'var(--surface-raised)' : 'transparent',
                color: solved[e.id] ? 'var(--cyan)' : 'var(--paper)',
              }}
            >
              <span style={styles.clueNumber}>{e.clueNumber}</span>
              {e.clue.animeName} ({e.clue.role})
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: { maxWidth: 1040, margin: '0 auto', padding: '32px 20px 64px' },
  centered: { minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 28, flexWrap: 'wrap', gap: 12 },
  title: { fontFamily: 'var(--display)', fontSize: 44, fontWeight: 800, margin: 0, color: 'var(--coral)', letterSpacing: 0.5 },
  subtitle: { fontFamily: 'var(--body)', color: 'var(--paper-dim)', margin: '4px 0 0' },
  progress: { fontFamily: 'var(--body)', fontWeight: 600, color: 'var(--cyan)', fontSize: 14 },
  layout: { display: 'flex', gap: 32, flexWrap: 'wrap', alignItems: 'flex-start' },
  gridWrap: { flex: '1 1 480px', display: 'flex', flexDirection: 'column', gap: 20, minWidth: 300 },
  clueLists: { display: 'flex', gap: 24, flexWrap: 'wrap' },
  clueColumnTitle: { fontFamily: 'var(--display)', fontSize: 18, margin: '0 0 8px', color: 'var(--paper-dim)', fontWeight: 700 },
  clueRow: { width: '100%', textAlign: 'left', background: 'transparent', border: 'none', color: 'var(--paper)', padding: '6px 8px', borderRadius: 6, cursor: 'pointer', fontSize: 14, display: 'flex', gap: 8 },
  clueNumber: { color: 'var(--paper-dim)', minWidth: 18 },
  nowPlaying: { flex: '1 1 300px', minWidth: 280, background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 14, padding: 20, position: 'sticky', top: 20 },
  eyebrow: { fontFamily: 'var(--body)', fontSize: 12, color: 'var(--coral)', fontWeight: 700 },
  clueCard: { display: 'flex', gap: 12, alignItems: 'center', margin: '10px 0 16px' },
  artwork: { width: 56, height: 56, borderRadius: 8, objectFit: 'cover' },
  animeName: { fontFamily: 'var(--display)', fontSize: 20, margin: 0, fontWeight: 700 },
  role: { fontFamily: 'var(--body)', fontSize: 13, color: 'var(--paper-dim)', margin: '2px 0 0' },
  form: { display: 'flex', gap: 8, marginTop: 16 },
  input: { flex: 1, background: 'var(--surface-raised)', border: '1px solid var(--line)', borderRadius: 8, padding: '10px 12px', color: 'var(--paper)', fontSize: 15, fontFamily: 'var(--body)' },
  submitButton: { background: 'var(--cyan)', color: 'var(--ink)', border: 'none', borderRadius: 8, padding: '10px 16px', fontWeight: 700, cursor: 'pointer' },
  solvedLabel: { color: 'var(--cyan)', fontWeight: 700, marginTop: 16 },
  wrongLabel: { color: 'var(--coral)', fontSize: 13, marginTop: 8 },
};
