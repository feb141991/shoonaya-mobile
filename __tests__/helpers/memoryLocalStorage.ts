/** AsyncStorage's web version, which Node loads, needs `window.localStorage`. Import this before AsyncStorage. */
const values = new Map<string, string>();
const localStorage = {
  getItem: (key: string) => values.get(key) ?? null,
  setItem: (key: string, value: string) => void values.set(key, String(value)),
  removeItem: (key: string) => void values.delete(key),
  clear: () => values.clear(),
  get length() { return values.size; },
  key: (index: number) => [...values.keys()][index] ?? null,
};
const scope = globalThis as unknown as { window?: { localStorage?: typeof localStorage } };
if (!scope.window?.localStorage) scope.window = { localStorage };

export {};
