/**
 * Manages Dovetail API token retrieval from environment variables.
 * Never stores tokens in plaintext configuration files.
 */

const ENV_VAR = "DOVETAIL_API_TOKEN";

export function getApiToken(): string {
  const token = process.env[ENV_VAR];
  if (!token || token.trim() === "") {
    throw new Error(
      `Missing required environment variable: ${ENV_VAR}. ` +
        "Set your Dovetail Personal API token via Settings → Account → Personal API keys."
    );
  }
  return token.trim();
}

export function buildAuthHeader(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  };
}
