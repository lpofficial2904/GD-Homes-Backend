export function storageMode(env: Record<string, string | undefined> = process.env): 'json' | 'mongodb' {
  const mode = env.DATA_STORAGE?.trim() || (env.MONGODB_URI?.trim() ? 'mongodb' : 'json');
  if (mode !== 'json' && mode !== 'mongodb') throw new Error('DATA_STORAGE must be json or mongodb.');
  if (mode === 'mongodb' && !env.MONGODB_URI?.trim()) throw new Error('Set MONGODB_URI in backend/.env before enabling MongoDB.');
  return mode;
}
