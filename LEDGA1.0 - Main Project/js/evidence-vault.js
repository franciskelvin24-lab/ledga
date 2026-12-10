const DB_NAME = "ledga-evidence";
const STORE = "documents";
const DB_VERSION = 1;

const openDB = () => new Promise((resolve, reject) => {
  const request = indexedDB.open(DB_NAME, DB_VERSION);
  request.onupgradeneeded = () => {
    const db = request.result;
    if (!db.objectStoreNames.contains(STORE)) {
      db.createObjectStore(STORE, { keyPath: "id" });
    }
  };
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error || new Error("IndexedDB is unavailable."));
});

const sessionEmail = () => {
  try { return JSON.parse(localStorage.getItem("solva.session"))?.user?.email?.toLowerCase() || ""; }
  catch { return ""; }
};

const currentWorkspace = () => {
  try {
    const enabled = JSON.parse(localStorage.getItem("solva.workspaces") || '["personal"]');
    const active = localStorage.getItem("solva.workspace");
    return enabled.includes(active) ? active : "personal";
  } catch { return "personal"; }
};

export const evidenceVault = {
  async add(file, { recordType = "General", recordId = "", description = "" } = {}) {
    if (!file) throw new Error("Choose a file.");
    if (file.size > 10 * 1024 * 1024) throw new Error("Documents must be 10 MB or smaller.");
    const allowed = /^(image\/|application\/pdf|text\/csv|application\/vnd\.ms-excel|application\/vnd\.openxmlformats)/i;
    if (!allowed.test(file.type) && !/\.(csv|pdf|jpg|jpeg|png|xls|xlsx)$/i.test(file.name)) {
      throw new Error("Unsupported evidence file type.");
    }
    const db = await openDB();
    const document = {
      id: globalThis.crypto?.randomUUID?.() || `doc-${Date.now()}`,
      ownerEmail: sessionEmail(),
      workspaceId: currentWorkspace(),
      recordType,
      recordId,
      description: description.trim(),
      name: file.name,
      type: file.type || "application/octet-stream",
      size: file.size,
      blob: file,
      createdAt: new Date().toISOString()
    };
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, "readwrite");
      transaction.objectStore(STORE).put(document);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error || new Error("Could not save document."));
    });
    return document;
  },

  async list(query = "") {
    const db = await openDB();
    const owner = sessionEmail();
    const workspace = currentWorkspace();
    const rows = await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, "readonly");
      const request = transaction.objectStore(STORE).getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error || new Error("Could not load documents."));
    });
    const term = query.trim().toLowerCase();
    return rows.filter((row) =>
      row.ownerEmail === owner &&
      row.workspaceId === workspace &&
      (!term || [row.name, row.description, row.recordType, row.recordId].join(" ").toLowerCase().includes(term))
    ).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async remove(id) {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, "readwrite");
      transaction.objectStore(STORE).delete(id);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error || new Error("Could not remove document."));
    });
  },

  preview(document) {
    return document.blob ? URL.createObjectURL(document.blob) : "";
  }
};
