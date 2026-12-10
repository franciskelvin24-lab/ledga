const V1_KEYS = ["ledga.platform.v1", "solva.mock.v1", "solva.session", "solva.workspace", "solva.workspaces", "solva.notifRead"];
const BACKUP = "ledga.browser-backup.v1";
const DESTINATION = "ledga.platform.v2";
const MARKER = "ledga.migration.v2";
const KINDS = ["debts", "incomes", "expenses", "repayments", "receivables", "payables", "budgets", "goals"];

const clone = (value) => JSON.parse(JSON.stringify(value));
const uid = () => globalThis.crypto?.randomUUID?.() || `record-${Date.now()}-${Math.random().toString(16).slice(2)}`;
const text = (value) => String(value || "").toLowerCase();

const isExplicitTestRecord = (record) => {
  if (record.isTestData === true || record.testRecord === true) {
    const label = text([record.name, record.source, record.lender, record.customer, record.supplier, record.debtName].filter(Boolean).join(" "));
    if (label.includes("demo") || label.includes("test")) return true;
  }
  return record.isTestData === true || record.migrationStatus === "demonstration";
};

const classifyRecord = (record, kind) => {
  const label = text([record.name, record.source, record.lender, record.customer, record.supplier, record.debtName].filter(Boolean).join(" "));
  if (record.migrationStatus === "requires_review") {
    return { isTestData: false, migrationStatus: "requires_review",
      migrationWarnings: [
        "Legacy migration marked this record as test data without explicit test metadata.",
        "Record is preserved and requires manual review."
      ] };
  }
  const explicitTest = isExplicitTestRecord(record);
  // Records changed by the old migration may have testRecord=true without an explicit
  // Demo/Test label. Keep them visible and flag them for manual review instead of hiding them.
  const legacyAmbiguousTest = record.testRecord === true && record.migrationStatus !== "demonstration" &&
    !label.includes("demo") && !label.includes("test");
  if (legacyAmbiguousTest) {
    return { isTestData: false, migrationStatus: "requires_review",
      migrationWarnings: ["Legacy migration marked this record as test data without explicit test metadata."] };
  }
  if (explicitTest) {
    return { isTestData: true, migrationStatus: "demonstration",
      migrationWarnings: [] };
  }
  return { isTestData: false, migrationStatus: "migrated", migrationWarnings: [] };
};

const countMockRecords = (mock) => Object.values(mock).reduce((total, bucket) =>
  total + KINDS.reduce((subtotal, kind) => subtotal + (Array.isArray(bucket[kind]) ? bucket[kind].length : 0), 0), 0);

export const runAutomaticMigration = () => {
  try {
    const sources = {};
    V1_KEYS.forEach((key) => {
      const value = localStorage.getItem(key);
      if (value !== null) sources[key] = value;
    });
    if (!sources["ledga.platform.v1"] && !sources["solva.mock.v1"]) {
      const existing = (() => {
        try { return JSON.parse(localStorage.getItem(DESTINATION) || "null"); } catch { return null; }
      })();
      if (existing) return { ok: true, alreadyMigrated: true, report: existing.migration || null };
      return { ok: false, reason: "No LEDGA V1 browser data is available in this origin." };
    }

    if (!localStorage.getItem(BACKUP)) {
      const backup = {
        at: new Date().toISOString(),
        sources,
        counts: Object.fromEntries(Object.entries(sources).map(([key, value]) => [key,
          key === "ledga.platform.v1" || key === "solva.mock.v1" ? (() => {
            try {
              const data = JSON.parse(value);
              return key === "solva.mock.v1" ? countMockRecords(data) : Object.keys(data).length;
            } catch { return 0; }
          })() : 1]))
      };
      localStorage.setItem(BACKUP, JSON.stringify(backup));
    }

    let platform = {};
    let mock = {};
    try { platform = JSON.parse(sources["ledga.platform.v1"] || "{}"); } catch {
      return { ok: false, reason: "Platform V1 data is unreadable." };
    }
    try { mock = JSON.parse(sources["solva.mock.v1"] || "{}"); } catch { mock = {}; }

    let v2 = clone(platform);
    try {
      const destination = JSON.parse(localStorage.getItem(DESTINATION) || "null");
      if (destination) v2 = destination;
    } catch { /* retain platform snapshot */ }

    v2 = clone({
      users: [], events: [], notifications: [], payments: [], subscriptions: [], support: [], audit: [],
      planConfig: {}, planChanges: [], healthHistory: {}, teams: {}, ledger: [], statements: [],
      reconciliation: [], quarantine: [], migration: {}, ...v2
    });
    v2.ledger ??= [];
    v2.statements ??= [];
    v2.reconciliation ??= [];
    v2.quarantine ??= [];

    let originalRecordCount = countMockRecords(mock);
    let existingDestinationCount = v2.ledger.length;
    let successfullyMigrated = 0;
    let duplicateCount = 0;
    let failedCount = 0;
    let quarantinedCount = 0;
    let requiresReviewCount = 0;
    const duplicateDetails = [];
    const seenSourceIds = new Set();

    Object.entries(mock).forEach(([workspaceId, bucket]) => {
      KINDS.forEach((kind) => {
        (bucket[kind] || []).forEach((record) => {
          try {
            if (!record || typeof record !== "object") throw new Error("Record is not an object.");
            const stableId = record.migrationSourceId || `v1:${kind}:${record.id || uid()}`;
            const sourceKey = `v1-ledger:${kind}:${record.id || stableId}`;
            const classification = classifyRecord(record, kind);
            const migrated = clone(record);

            migrated.ownerEmail = (record.ownerEmail || "").toLowerCase();
            migrated.workspaceId = workspaceId;
            migrated.recordType = kind;
            migrated.currency = record.currency || "NGN";
            migrated.createdAt = record.createdAt || record.at || new Date().toISOString();
            migrated.sourceModule = record.sourceModule || kind;
            migrated.status = record.status || "confirmed";
            migrated.isTestData = classification.isTestData;
            migrated.testRecord = classification.isTestData;
            migrated.migrationStatus = classification.migrationStatus;
            migrated.migrationSource = "solva.mock.v1";
            migrated.migrationSourceId = stableId;
            migrated.migrationBatchId = record.migrationBatchId || "v2-automatic";
            migrated.migrationWarnings = [
              ...(record.migrationWarnings || []),
              ...classification.migrationWarnings
            ].filter((warning, index, all) => all.indexOf(warning) === index);

            if (seenSourceIds.has(stableId)) {
              duplicateCount++;
              duplicateDetails.push({
                migrationSourceId: stableId,
                kind,
                workspaceId,
                reason: "Duplicate source ID within the migration batch",
                status: "kept_separate",
                action: "No destination record was overwritten"
              });
              return;
            }
            seenSourceIds.add(stableId);

            if (!Array.isArray(bucket[kind])) return;
            const sourceIndex = bucket[kind].findIndex((item) => item === record);
            if (sourceIndex >= 0) bucket[kind][sourceIndex] = migrated;

            if (classification.migrationStatus === "requires_review") requiresReviewCount++;

            if (!v2.ledger.some((entry) => entry.sourceKey === sourceKey)) {
              v2.ledger.push({
                transactionId: uid(),
                ownerEmail: migrated.ownerEmail,
                workspaceType: workspaceId === "business" ? "business" : "personal",
                workspaceId,
                transactionDate: record.date || record.dueDate || record.nextDate || record.deadline || record.createdAt || new Date().toISOString(),
                createdAt: migrated.createdAt,
                description: record.name || record.source || record.lender || record.customer || record.supplier || record.debtName || kind,
                category: record.category || kind,
                transactionType: kind === "incomes" ? "income" : kind === "expenses" ? "expense" : kind,
                amount: Number(record.amount ?? record.balance ?? record.target ?? 0),
                currency: "NGN",
                paymentMethod: "Not recorded",
                sourceModule: kind,
                confirmationStatus: "confirmed",
                isTestData: classification.isTestData,
                testRecord: classification.isTestData,
                migrationStatus: classification.migrationStatus,
                migrationSourceId: stableId,
                sourceKey,
                audit: [{ at: new Date().toISOString(), action: "migrated", actor: "migration",
                  details: "Migrated without overwriting an existing destination record" }]
              });
              successfullyMigrated++;
            } else {
              duplicateCount++;
              duplicateDetails.push({
                migrationSourceId: stableId,
                kind,
                workspaceId,
                reason: "Matching source ledger key already exists",
                status: "kept_separate",
                action: "Existing destination record was not overwritten"
              });
            }
          } catch (error) {
            failedCount++;
            quarantinedCount++;
            v2.quarantine.push({
              id: uid(),
              ownerEmail: (record?.ownerEmail || "").toLowerCase(),
              workspaceId,
              source: "solva.mock.v1",
              sourceModule: kind,
              sourceRecord: record,
              reason: error.message || "Migration validation failed.",
              status: "quarantined",
              migrationStatus: "quarantine",
              createdAt: new Date().toISOString()
            });
          }
        });
      });
    });

    v2.migration = {
      at: new Date().toISOString(),
      status: "complete",
      sourceKeys: V1_KEYS.filter((key) => sources[key] !== undefined),
      destinationKey: DESTINATION,
      backupKey: BACKUP,
      originalRecordCount,
      existingDestinationCount,
      successfullyMigrated,
      migratedFinancialCount: successfullyMigrated,
      duplicateRecords: duplicateCount,
      duplicateCount,
      duplicateDetails,
      failedRecords: failedCount,
      quarantinedCount,
      requiresReviewCount,
      migratedLedgerCount: v2.ledger.length
    };

    try { localStorage.setItem("solva.mock.v1", JSON.stringify(mock)); } catch { /* backup remains authoritative */ }
    localStorage.setItem(DESTINATION, JSON.stringify(v2));
    localStorage.setItem(MARKER, "complete");
    localStorage.setItem("ledga.activeDataStore", DESTINATION);
    localStorage.setItem("ledga.lastMigrationReport", JSON.stringify({ ok: true, report: v2.migration }));
    return { ok: true, alreadyMigrated: false, report: v2.migration };
  } catch (error) {
    return { ok: false, reason: error.message || "Migration failed before activation." };
  }
};
