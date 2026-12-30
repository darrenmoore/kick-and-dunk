/** The folders in content/ that a tool may load from and save to. */
export type ContentKind = 'config' | 'characters' | 'moves' | 'arenas' | 'effects' | 'audio' | 'presets' | 'voices';

// Throws whenever the answer is not a yes: server off, no such file, or not JSON.
async function request(path: string, options?: RequestInit): Promise<Response> {
  const response = await fetch(`/api/content/${path}`, options);
  if (!response.ok) throw new Error(`${options?.method ?? 'GET'} ${path} answered ${response.status}`);
  return response;
}

/** The names of every saved file of one kind, including any that would not parse. */
export async function listContent(kind: ContentKind): Promise<string[]> {
  const names: unknown = await (await request(kind)).json();
  if (!Array.isArray(names)) throw new Error(`The list of ${kind} is not a list`);
  return names.map(String);
}

/** Unchecked on purpose: files are edited by hand, so the caller must parse what comes back. */
export async function loadContent(kind: ContentKind, name: string): Promise<unknown> {
  return (await request(`${kind}/${name}`)).json();
}

export async function saveContent(kind: ContentKind, name: string, value: object): Promise<void> {
  await request(`${kind}/${name}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(value),
  });
}
