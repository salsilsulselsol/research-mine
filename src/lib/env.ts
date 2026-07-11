export type RuntimeEnv = {
  convexUrl?: string;
  convexAdminSecret?: string;
  demoAdminPassword?: string;
};

export function getRuntimeEnv(): RuntimeEnv {
  return {
    convexUrl: process.env.NEXT_PUBLIC_CONVEX_URL,
    convexAdminSecret: process.env.CONVEX_ADMIN_SECRET,
    demoAdminPassword: process.env.DEMO_ADMIN_PASSWORD,
  };
}

export function getMissingEnv(keys: string[]): string[] {
  return keys.filter((key) => !process.env[key]);
}
