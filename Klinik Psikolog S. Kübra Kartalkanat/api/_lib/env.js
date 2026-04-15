/**
 * Server-side only: read env vars for API use.
 * Never import this in frontend code. API keys stay here.
 */
function getEnv(name, defaultValue = undefined) {
  const value = typeof process !== 'undefined' ? process.env[name] : undefined;
  return value !== undefined && value !== '' ? value : defaultValue;
}

function hasEnv(name) {
  const v = getEnv(name);
  return v !== undefined && v !== '';
}

module.exports = { getEnv, hasEnv };
