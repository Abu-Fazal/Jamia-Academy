export function noStoreMiddleware(_req, res, next) {
  res.set("Cache-Control", "no-store");
  next();
}
