export function scannerSettings() {
  const endpoint = process.env.MALWARE_SCANNER_URL;
  const token = process.env.MALWARE_SCANNER_TOKEN;
  const url = endpoint ? URL.parse(endpoint) : null;

  if (!url || url.protocol !== 'https:' || url.username || url.password || !token) return null;
  return { url, token };
}
