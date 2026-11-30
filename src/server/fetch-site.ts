// Tells same-origin browser requests from requests another site starts.
import "server-only";

export function isCrossSite(headers: Headers): boolean {
  const fetchSite = headers.get("sec-fetch-site");
  return fetchSite !== null && fetchSite !== "same-origin";
}
