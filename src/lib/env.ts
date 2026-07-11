export function getMissingEnv(keys: string[]): string[] {
  return keys.filter((key) => !process.env[key]);
}
