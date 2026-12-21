const upstream = "https://api.github.com/repos/TYLERCALAGANE/TYLERCOMEDIEN";
const branch = "main";
const accessRoute = "/contents/contenu/acces-edition.json";
const error = (status, message) => Object.assign(new Error(message), { status });
const idPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const pathFor = (rubrique, id) => `contenu/fiches/${rubrique}/${id}.json`;

async function github(token, route, { method = "GET", data, optional = false } = {}) {
  const headers = { Accept: "application/vnd.github+json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (data !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(upstream + route, {
    method,
    headers,
    cache: "no-store",
    redirect: "error",
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  if (response.status === 404 && optional) return null;
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw error(response.status, "Accès GitHub refusé. Vérifie que le jeton est actif et autorise l’écriture dans TYLERCOMEDIEN.");
    }
    if (method === "PATCH" && (response.status === 409 || response.status === 422)) {
      throw error(409, "La rubrique a changé entre-temps. Actualise-la avant de réessayer.");
    }
    throw error(502, "La publication GitHub est momentanément indisponible.");
  }
  return response.status === 204 ? null : response.json();
}

function decodeDocument(encoded) {
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(encoded), letter => letter.charCodeAt(0))));
}

async function readEntry(token, rubrique, id, revision = branch) {
  if (!/^[a-z]+(?:-[a-z]+)*$/.test(rubrique) || !idPattern.test(id)) throw error(400, "Identifiant de fiche invalide.");
  const file = await github(token, `/contents/${pathFor(rubrique, id)}?ref=${revision}`, { optional: true });
  if (!file) return null;
  return { version: file.sha, fiche: decodeDocument(file.content) };
}

async function gitBlobId(content) {
  const encoder = new TextEncoder();
  const size = encoder.encode(content).byteLength;
  const digest = await crypto.subtle.digest("SHA-1", encoder.encode(`blob ${size}\0${content}`));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function getEntry(token, rubrique, id) {
  const saved = await readEntry(token, rubrique, id);
  if (!saved) throw error(404, "Cette fiche a été retirée.");
  return saved;
}

export function encodeBase64(bytes) {
  if (typeof bytes.toBase64 === "function") return bytes.toBase64();
  let encoded = "";
  const size = 0x6000;
  for (let offset = 0; offset < bytes.length; offset += size) {
    encoded += btoa(String.fromCharCode(...bytes.subarray(offset, offset + size)));
  }
  return encoded;
}

function managedFiles(fiche, id) {
  const owned = new RegExp(`^contributions/${id}(?:-[0-9a-f-]{36})?\\.(?:jpg|jpeg|png|webp|heic|heif|dng|cr2|cr3|nef|arw|raf|orf|rw2|pdf|mp4|webm|mov|m4v|ogv|avi|mkv)$`);
  return (fiche?.medias || [])
    .flatMap(media => media.type === "lien" ? [] : [media.source, media.vignette])
    .filter(source => typeof source === "string" && owned.test(source))
    .map(source => `contenu/medias/${source}`);
}

async function branchHead(token) {
  const ref = await github(token, `/git/ref/heads/${branch}`);
  return github(token, `/git/commits/${ref.object.sha}`);
}

async function publishTree(token, head, entries, message) {
  const tree = await github(token, "/git/trees", { method: "POST", data: { base_tree: head.tree.sha, tree: entries } });
  const commit = await github(token, "/git/commits", { method: "POST", data: {
    message, tree: tree.sha, parents: [head.sha],
  } });
  await github(token, `/git/refs/heads/${branch}`, { method: "PATCH", data: { sha: commit.sha, force: false } });
  return commit.sha;
}

export async function publishEntry(token, { rubrique, origine = rubrique, id, version, fiche, uploads = [] }) {
  if (![rubrique, origine].every(value => /^[a-z]+(?:-[a-z]+)*$/.test(value)) || !idPattern.test(id)) {
    throw error(400, "Identifiant de fiche invalide.");
  }
  const head = await branchHead(token);
  const current = await readEntry(token, origine, id, head.sha);
  if ((current?.version || "") !== (version || "")) {
    throw error(409, "La fiche a changé. Actualise-la avant de réessayer.");
  }
  if (!current && !fiche) throw error(404, "Cette fiche a déjà été retirée.");
  if (origine !== rubrique && await readEntry(token, rubrique, id, head.sha)) {
    throw error(409, "Une fiche de même identifiant existe déjà dans cette rubrique.");
  }

  const path = pathFor(rubrique, id);
  const item = { path, mode: "100644", type: "blob" };
  const content = fiche ? JSON.stringify(fiche, null, 2) + "\n" : null;
  const entries = [{
    ...item, ...(fiche ? { content } : { sha: null }),
  }];
  if (origine !== rubrique) entries.push({ ...item, path: pathFor(origine, id), sha: null });
  for (const upload of uploads) {
    const blob = await github(token, "/git/blobs", { method: "POST",
      data: { content: encodeBase64(upload.bytes), encoding: "base64" } });
    entries.push({ ...item, path: `contenu/medias/${upload.source}`, sha: blob.sha });
  }
  const keep = managedFiles(fiche, id);
  for (const old of new Set(managedFiles(current?.fiche, id))) {
    if (!keep.includes(old)) entries.push({ ...item, path: old, sha: null });
  }
  const action = fiche ? (current ? "Modifier" : "Ajouter") : "Retirer";
  const revision = await publishTree(token, head, entries, `${action} une fiche du portfolio (${rubrique})`);
  return { id, revision, version: fiche ? await gitBlobId(content) : null };
}

export async function publishOrder(token, { rubrique, ids, version }) {
  const orderedIds = new Set(ids);
  if (!/^[a-z]+(?:-[a-z]+)*$/.test(rubrique) || rubrique === "livre-d-or" ||
      ids.length < 2 || orderedIds.size !== ids.length || !ids.every(id => idPattern.test(id))) {
    throw error(400, "Ordre des fiches invalide.");
  }
  const head = await branchHead(token);
  const path = `contenu/ordre/${rubrique}.json`;
  const [current, entries] = await Promise.all([
    github(token, `/contents/${path}?ref=${head.sha}`, { optional: true }),
    github(token, `/contents/contenu/fiches/${rubrique}?ref=${head.sha}`, { optional: true }),
  ]);
  const currentIds = (entries || []).filter(file => file.type === "file" && file.name.endsWith(".json"))
    .map(file => file.name.slice(0, -5)).filter(id => idPattern.test(id));
  if ((current?.sha ?? null) !== version || currentIds.length !== ids.length ||
      !currentIds.every(id => orderedIds.has(id))) {
    throw error(409, "Cette rubrique a changé. Recharge l’Espace Tyler une fois le site mis à jour, puis réessaie.");
  }
  const content = JSON.stringify(ids, null, 2) + "\n";
  const nextVersion = await gitBlobId(content);
  await publishTree(token, head, [{ path, mode: "100644", type: "blob", content }],
    `Classer les fiches du portfolio (${rubrique})`);
  return nextVersion;
}

export async function readAccess(token = "") {
  const file = await github(token, accessRoute + "?ref=" + branch, { optional: true });
  return file && { value: decodeDocument(file.content), sha: file.sha };
}

export async function saveAccess(token, payload, previous) {
  const bytes = new TextEncoder().encode(JSON.stringify(payload, null, 2) + "\n");
  await github(token, accessRoute, {
    method: "PUT",
    data: {
      branch,
      message: previous ? "Renouveler l’accès de contribution" : "Activer la contribution au portfolio",
      content: encodeBase64(bytes),
      ...(previous ? { sha: previous.sha } : {}),
    },
  });
}

// Accès privé aux rapports de statistiques : uniquement un document chiffré.
const statsRoute = "/contents/contenu/acces-statistiques.json";

export async function readStatsAccess(token) {
  const file = await github(token, statsRoute + "?ref=" + branch, { optional: true });
  return file && { value: decodeDocument(file.content), sha: file.sha };
}

export async function saveStatsAccess(token, payload, previous) {
  const bytes = new TextEncoder().encode(JSON.stringify(payload, null, 2) + "\n");
  await github(token, statsRoute, {
    method: "PUT",
    data: {
      branch, message: "Configurer l’accès privé aux statistiques", content: encodeBase64(bytes),
      ...(previous ? { sha: previous.sha } : {}),
    },
  });
}
