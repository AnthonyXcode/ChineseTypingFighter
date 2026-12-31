// Where the word lists come from. The web app fetches /data/*.json; the mobile app bundles them.

export type DataLoader = (file: string) => Promise<unknown>;

/** Loader that fetches `<base>data/<file>`; pass the site's base path. */
export function fetchFrom(base: string): DataLoader {
  const root = base.endsWith('/') ? base : base + '/';
  return async (file) => {
    const url = `${root}data/${file}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return res.json();
  };
}

let loader: DataLoader = fetchFrom('/');

/** Replace the loader before the first loadData() / loadExtra() / loadParagraphs() call. */
export function setDataLoader(next: DataLoader): void {
  loader = next;
}

export function loadJson(file: string): Promise<unknown> {
  return loader(file);
}
