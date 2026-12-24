/**
 * Free, no-auth iTunes Search API lookup.
 * Docs: https://performance-partners.apple.com/search-api
 *
 * Note: Spotify's preview_url field was deprecated Nov 2024, so this is the
 * most reliable free source of short, legal audio previews left standing.
 * Coverage for niche/older anime songs can be spotty - some tracks will come
 * back with no previewUrl, which the importer just leaves null (the game
 * quietly skips songs without a clip).
 */

export interface ITunesTrack {
  trackId: number;
  trackName: string;
  artistName: string;
  previewUrl?: string;
  artworkUrl100?: string;
  trackTimeMillis?: number;
}

/** Ignores case, punctuation, a leading "The" and name order ("Ito Kanako" = "Kanako Ito"). */
function artistKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/^the\s+/, '')
    .replace(/[-~'.!]/g, '')
    .split(/\s+/)
    .sort()
    .join('');
}

const titleKey = (title: string) => title.toLowerCase().replace(/[^a-z0-9]/g, '');

const ALTERED_VERSION = /remix|instrumental|karaoke|off vocal|\bcover\b|\blive\b|acoustic/i;

/**
 * Returns the recording by `artist`, or null. The top search hit is often a
 * cover or remix, so it is never accepted without checking who performs it.
 * Throws if iTunes can't be reached, so callers can tell that apart from "no match".
 */
export async function searchITunesTrack(artist: string, title: string): Promise<ITunesTrack | null> {
  for (const country of ['US', 'JP']) {
    const url = new URL('https://itunes.apple.com/search');
    url.searchParams.set('term', `${artist} ${title}`);
    url.searchParams.set('media', 'music');
    url.searchParams.set('entity', 'song');
    url.searchParams.set('limit', '25');
    url.searchParams.set('country', country);

    const res = await fetch(url.toString());
    if (!res.ok) throw new Error(`iTunes search failed with HTTP ${res.status}`);

    const data = (await res.json()) as { results: ITunesTrack[] };
    const matches = data.results.filter(
      (t) =>
        t.previewUrl &&
        artistKey(t.artistName) === artistKey(artist) &&
        titleKey(t.trackName).includes(titleKey(title)) &&
        !ALTERED_VERSION.test(t.trackName),
    );
    const best = matches.find((t) => titleKey(t.trackName) === titleKey(title)) ?? matches[0];
    if (best) return best;
  }
  return null;
}
