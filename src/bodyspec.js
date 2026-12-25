// Shared measurements of the butterfly's body (body space, about 1 unit = 1 cm).

export const BODY = {
  thorax: { c: [0, 0, 0.45], r: [0.42, 0.4, 0.62] },
  head: { c: [0, 0.04, 1.26], r: [0.3, 0.28, 0.27] },
  abPivot: [0, -0.02, -0.12],
  abLen: 2.0,
  foreBase: [0.3, 0.22, 0.62],
  hindOffset: [-0.02, -0.035, -0.52],
  mouth: [0, -0.2, 1.46],
  probLen: 1.15,
};

// Abdomen radius at distance d back from where it joins the thorax.
export function abRadius(d) {
  const t = Math.min(1, Math.max(0, d / BODY.abLen));
  return 0.31 * Math.pow(Math.max(0, Math.sin(Math.PI * (0.12 + 0.88 * Math.pow(t, 0.7)))), 0.6);
}
