/** @param {string} body */
export function excerpt(body, max = 160) {
  if (body.length <= max) return body;
  return body.slice(0, body.lastIndexOf(" ", max)) + "…";
}
