/** Dublê transacional: aborta escritas em falhas e serializa concorrência. */
export class MemoryFirestore {
  constructor() {
    this.docs = new Map();
    this.queue = Promise.resolve();
  }
  doc(path) {
    const db = this;
    return {
      path,
      id: path.split("/").at(-1),
      get: async () => db.snapshot(path),
      collection(name) {
        return db.collection(path + "/" + name);
      },
    };
  }
  collection(path) {
    const db = this;
    const q = {
      doc(id) {
        return db.doc(path + "/" + id);
      },
      orderBy() {
        return q;
      },
      limit(n) {
        q.max = n;
        return q;
      },
      async get() {
        const docs = [...db.docs.keys()]
          .filter(
            (p) =>
              p.startsWith(path + "/") &&
              p.slice(path.length + 1).indexOf("/") < 0,
          )
          .slice(0, q.max || 100)
          .map((p) => db.snapshot(p));
        return { docs, size: docs.length, empty: !docs.length };
      },
    };
    return q;
  }
  snapshot(path) {
    const value = this.docs.get(path);
    return {
      ref: this.doc(path),
      id: path.split("/").at(-1),
      exists: value !== undefined,
      data: () => structuredClone(value),
    };
  }
  seed(path, value) {
    this.docs.set(path, structuredClone(value));
  }
  batch() {
    const writes = [],
      db = this;
    return {
      set(ref, data, opts) {
        writes.push([ref, data, opts]);
      },
      async commit() {
        for (const [r, d, o] of writes) db.apply(r, d, o);
      },
    };
  }
  apply(ref, data, opts) {
    const old = this.docs.get(ref.path) || {},
      result = opts?.merge ? { ...old } : {};
    for (const [k, v] of Object.entries(data))
      result[k] =
        v?.constructor.name === "NumericIncrementTransform"
          ? (old[k] || 0) + v.operand
          : v?.constructor.name === "ServerTimestampTransform"
            ? new Date()
            : structuredClone(v);
    this.docs.set(ref.path, result);
  }
  async runTransaction(fn) {
    const previous = this.queue;
    let unlock;
    this.queue = new Promise((r) => {
      unlock = r;
    });
    await previous;
    const writes = [];
    let written = false;
    const tx = {
      get: async (r) => {
        if (written) throw Error("Firestore exige leituras antes das escritas");
        return r.path ? this.snapshot(r.path) : r.get();
      },
      set: (...args) => {
        written = true;
        writes.push(["set", ...args]);
      },
      create: (...args) => {
        written = true;
        writes.push(["create", ...args]);
      },
      update: (r, d) => {
        written = true;
        writes.push(["set", r, d, { merge: true }]);
      },
      delete: (r) => {
        written = true;
        writes.push(["delete", r]);
      },
    };
    try {
      const result = await fn(tx);
      for (const [op, r, d, o] of writes) {
        if (op === "create" && this.docs.has(r.path))
          throw Error("already exists");
        if (op === "delete") this.docs.delete(r.path);
        else this.apply(r, d, o);
      }
      return result;
    } finally {
      unlock();
    }
  }
}
