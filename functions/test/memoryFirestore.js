// FieldPath.documentId() é um objeto do SDK, não um campo de data().
const DOCUMENT_ID = "__name__";
function queryField(field) {
  if (typeof field === "string") return field;
  if (typeof field?.isEqual === "function" &&
      typeof field.constructor?.documentId === "function" &&
      field.isEqual(field.constructor.documentId())) return DOCUMENT_ID;
  throw Error("FieldPath não suportado pelo simulador.");
}
const queryValue = (doc, field) => field === DOCUMENT_ID ? doc.id : doc.data()[field];
const compare = (a,b) => a < b ? -1 : a > b ? 1 : 0;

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
    const makeQuery = (options = {}) => ({
      doc(id) { return db.doc(path + "/" + id); },
      async listDocuments() {
        const prefix=path+"/";
        return [...new Set([...db.docs.keys()].filter(p=>p.startsWith(prefix)).map(p=>p.slice(prefix.length).split("/")[0]))].map(id=>db.doc(prefix+id));
      },
      where(field, operator, value) {
        return makeQuery({...options,filters:[...(options.filters||[]),{field:queryField(field),operator,value}]});
      },
      orderBy(field, direction = "asc") {
        return makeQuery({...options,field:queryField(field),direction});
      },
      startAfter(cursor) { return makeQuery({...options,cursor}); },
      limit(max) { return makeQuery({...options,max}); },
      async get() {
        let docs=[...db.docs.keys()].filter(p=>p.startsWith(path+"/")&&p.slice(path.length+1).indexOf("/")<0).map(p=>db.snapshot(p));
        for(const filter of options.filters||[]){
          docs=docs.filter(doc=>{
            const value=queryValue(doc,filter.field);
            if(filter.operator==="==")return value===filter.value;
            if(filter.operator==="array-contains")return Array.isArray(value)&&value.includes(filter.value);
            if(filter.operator===">=")return value>=filter.value;
            if(filter.operator==="<=")return value<=filter.value;
            if(filter.operator===">")return value>filter.value;
            if(filter.operator==="<")return value<filter.value;
            throw Error("Operador de consulta não suportado: "+filter.operator);
          });
        }
        const field=options.field||DOCUMENT_ID;
        const direction=options.direction==="desc"?-1:1;
        const order=(a,b)=>(compare(queryValue(a,field),queryValue(b,field))||compare(a.id,b.id))*direction;
        docs=docs.filter(doc=>queryValue(doc,field)!==undefined).sort(order);
        if(options.cursor!==undefined){
          const cursor=options.cursor;
          // O PDV e o backup usam o ID como string; o RH usa DocumentSnapshot.
          if(typeof cursor==="string" || typeof cursor==="number"){
            docs=docs.filter(doc=>compare(queryValue(doc,field),cursor)*direction>0);
          }else if(typeof cursor?.id==="string" && typeof cursor?.data==="function"){
            docs=docs.filter(doc=>order(doc,cursor)>0);
          }else throw Error("Cursor não suportado pelo simulador.");
        }
        if(options.max!==undefined)docs=docs.slice(0,options.max);
        return {docs,size:docs.length,empty:!docs.length};
      },
    });
    return makeQuery();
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

