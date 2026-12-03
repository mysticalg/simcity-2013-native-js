const build = document.documentElement.dataset.build || "local";
const response = await fetch(
  new URL(`./assets/cache-manifest.json?v=${build}`, document.baseURI),
);
if (!response.ok) throw Error("Required asset cache manifest could not load.");
const hashes = await response.json();
export function assetUrl(path) {
  const url = new URL(path, document.baseURI),
    key = url.pathname.split("/assets/")[1];
  url.searchParams.set("v", hashes[key] || build);
  return url.href;
}
