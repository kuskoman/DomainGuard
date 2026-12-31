const baseEnvVars = {
  API_URL: "http://localhost:3000",
} as const;

export const getEnv = (envName: keyof typeof baseEnvVars): string => {
  const baseValue = baseEnvVars[envName];
  const environment = (window as { __environment?: Record<string, string> }).__environment;

  return environment?.[envName] || baseValue;
};
