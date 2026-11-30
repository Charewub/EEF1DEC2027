export function makeRecoveryKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const token = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  const value = new Uint32Array(1);
  do { crypto.getRandomValues(value); } while (value[0] >= 4294000000);
  return {token, code: String(value[0] % 1000000).padStart(6, '0')};
}

export function recoveryLink(round, token) {
  const url = new URL('./recover.html', location.href);
  url.hash = new URLSearchParams({round, key: token});
  return url.href;
}
