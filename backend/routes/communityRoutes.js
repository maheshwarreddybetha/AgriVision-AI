const crypto = require("crypto");
const CommunityPost = require("../models/CommunityPost");

const CROPS = CommunityPost.CROPS;
const ROLES = CommunityPost.ROLES;
const TITLE_MAX = 200;
const DESC_MAX = 5000;

function trimStr(v, max) {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

const CROP_ALIASES = {
  chili: "chilli",
  chilly: "chilli",
  paddy: "rice",
  corn: "maize",
  peanut: "groundnut",
  arhar: "tur",
  tuvar: "tur",
  "red gram": "tur",
  redgram: "tur",
  "sugar cane": "sugarcane",
};

function normalizeCrop(v) {
  const c = typeof v === "string" ? v.trim().toLowerCase() : "";
  if (CROP_ALIASES[c]) return CROP_ALIASES[c];
  return CROPS.includes(c) ? c : "";
}

function validatePostInput(body) {
  const errors = [];
  const crop = normalizeCrop(body?.crop);
  if (!crop) errors.push("crop must be one of: " + CROPS.join(", "));
  if (!trimStr(body?.title, TITLE_MAX)) errors.push("title is required");
  if (!trimStr(body?.description, DESC_MAX))
    errors.push("description is required");
  return { errors, crop };
}

function validateReplyInput(body) {
  const errors = [];
  const role = typeof body?.role === "string" && body.role ? body.role : "farmer";
  if (!ROLES.includes(role)) errors.push("role must be farmer or expert");
  if (!trimStr(body?.text, 4000)) errors.push("text is required");
  return { errors, role };
}

function toPlain(post) {
  if (!post) return post;
  const obj = typeof post.toObject === "function" ? post.toObject() : { ...post };
  return {
    id: String(obj._id || obj.id),
    authorName: obj.authorName || "",
    authorLocation: {
      state: obj.authorLocation?.state || "",
      district: obj.authorLocation?.district || "",
      mandal: obj.authorLocation?.mandal || "",
    },
    crop: obj.crop || "other",
    title: obj.title || "",
    description: obj.description || "",
    imageDataUrl: obj.imageDataUrl || "",
    isSolved: Boolean(obj.isSolved),
    upvotes: Number(obj.upvotes || 0),
    replies: (Array.isArray(obj.replies) ? obj.replies : []).map((r) => ({
      id: r._id ? String(r._id) : r.id,
      authorName: r.authorName || "",
      role: r.role || "farmer",
      text: r.text || "",
      isAcceptedAnswer: Boolean(r.isAcceptedAnswer),
      createdAt: r.createdAt ? new Date(r.createdAt).toISOString() : new Date().toISOString(),
    })),
    createdAt: obj.createdAt ? new Date(obj.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: obj.updatedAt ? new Date(obj.updatedAt).toISOString() : new Date().toISOString(),
  };
}

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildMongoFilter({ crop, search, solved }) {
  const f = {};
  const c = normalizeCrop(crop);
  if (c) f.crop = c;
  if (typeof solved === "string" && solved !== "") {
    if (solved === "true") f.isSolved = true;
    else if (solved === "false") f.isSolved = false;
  }
  const q = typeof search === "string" ? search.trim() : "";
  if (q) {
    const rx = new RegExp(escapeRegex(q.slice(0, 100)), "i");
    f.$or = [{ title: rx }, { description: rx }, { authorName: rx }];
  }
  return f;
}

function filterPosts(posts, { crop, search, solved }) {
  const c = normalizeCrop(crop);
  const q = typeof search === "string" ? search.trim().toLowerCase() : "";
  return posts
    .filter((p) => !c || p.crop === c)
    .filter(
      (p) =>
        solved === undefined ||
        solved === "" ||
        (solved === "true" ? p.isSolved : solved === "false" ? !p.isSolved : true)
    )
    .filter(
      (p) =>
        !q ||
        [p.title, p.description, p.authorName]
          .join(" ")
          .toLowerCase()
          .includes(q)
    )
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function applyUpvote(post) {
  post.upvotes = Number(post.upvotes || 0) + 1;
  return post;
}

function applyReply(post, { authorName, role, text }) {
  const reply = {
    _id: crypto.randomUUID(),
    authorName: trimStr(authorName, 120) || "Farmer",
    role: ROLES.includes(role) ? role : "farmer",
    text: trimStr(text, 4000),
    isAcceptedAnswer: false,
    createdAt: new Date(),
  };
  post.replies = [...(post.replies || []), reply];
  return reply;
}

function applySolve(post, acceptedReplyId) {
  post.isSolved = true;
  const target = acceptedReplyId ? String(acceptedReplyId) : "";
  post.replies = (post.replies || []).map((r) => ({
    ...r,
    isAcceptedAnswer: target ? String(r._id || r.id) === target : false,
  }));
  return post;
}

// ---------- in-memory fallback store ----------
function createMemoryStore(seed = []) {
  const posts = seed.map((p) => ({ ...p }));
  const findPlain = (id) => posts.find((p) => String(p.id) === String(id));
  return {
    source: "memory",
    async list({ crop, search, solved }) {
      return filterPosts(posts.map(toPlain), { crop, search, solved });
    },
    async create(doc) {
      const now = new Date();
      const post = {
        id: crypto.randomUUID(),
        upvotes: 0, isSolved: false, replies: [],
        createdAt: now, updatedAt: now, ...doc,
      };
      posts.unshift(post);
      return toPlain(post);
    },
    async get(id) { const p = findPlain(id); return p ? toPlain(p) : null; },
    async addReply(id, reply) {
      const p = findPlain(id); if (!p) return null;
      applyReply(p, reply); p.updatedAt = new Date(); return toPlain(p);
    },
    async upvote(id) {
      const p = findPlain(id); if (!p) return null;
      applyUpvote(p); p.updatedAt = new Date(); return toPlain(p);
    },
    async solve(id, acceptedReplyId) {
      const p = findPlain(id); if (!p) return null;
      applySolve(p, acceptedReplyId); p.updatedAt = new Date(); return toPlain(p);
    },
  };
}

// ---------- mongo store ----------
function createMongoStore(mongooseImpl, Model) {
  const ready = async () => {
    if (mongooseImpl.connection.readyState === 1) return true;
    const uri = process.env.MONGODB_URI;
    if (!uri) return false;
    try {
      const timeout = (ms) =>
        new Promise((_, rej) => setTimeout(() => rej(new Error("mongo timeout")), ms));
      await Promise.race([
        mongooseImpl.connect(uri, { serverSelectionTimeoutMS: 2000 }),
        timeout(2500),
      ]);
      return mongooseImpl.connection.readyState === 1;
    } catch { return false; }
  };
  const guard = async () => { if (!(await ready())) throw new Error("mongo unavailable"); };
  return {
    source: "mongo",
    async list(q) {
      await guard();
      const docs = await Model.find(buildMongoFilter(q)).sort({ createdAt: -1 }).lean();
      return docs.map(toPlain);
    },
    async create(doc) {
      await guard();
      return toPlain(await Model.create(doc));
    },
    async get(id) {
      await guard();
      const d = await Model.findById(id).catch(() => null);
      return d ? toPlain(d) : null;
    },
    async addReply(id, reply) {
      await guard();
      const d = await Model.findById(id).catch(() => null);
      if (!d) return null;
      applyReply(d, reply); await d.save(); return toPlain(d);
    },
    async upvote(id) {
      await guard();
      const d = await Model.findByIdAndUpdate(id, { $inc: { upvotes: 1 } }, { new: true }).catch(() => null);
      return d ? toPlain(d) : null;
    },
    async solve(id, acceptedReplyId) {
      await guard();
      const d = await Model.findById(id).catch(() => null);
      if (!d) return null;
      applySolve(d, acceptedReplyId); await d.save(); return toPlain(d);
    },
  };
}

function registerCommunityRoutes(app, { store } = {}) {
  const memory = createMemoryStore();
  let mongo = null;
  try { mongo = createMongoStore(require("mongoose"), CommunityPost); } catch { mongo = null; }
  const primary = store || mongo || memory;

  async function withFallback(fn) {
    try {
      return { result: await fn(primary), source: primary.source, fallback: false };
    } catch (err) {
      if (primary === memory) throw err;
      return { result: await fn(memory), source: "memory", fallback: true };
    }
  }

  const fail = (res, status, message) =>
    res.status(status).json({ success: false, message });

  app.get("/api/community", async (req, res) => {
    try {
      const q = { crop: req.query?.crop, search: req.query?.search, solved: req.query?.solved };
      const { result, source, fallback } = await withFallback((s) => s.list(q));
      return res.json({ success: true, source, fallback, posts: result });
    } catch (err) {
      console.error("community list error:", err);
      return fail(res, 500, "Could not load community posts.");
    }
  });

  app.post("/api/community", async (req, res) => {
    const body = req.body || {};
    const { errors, crop } = validatePostInput(body);
    if (errors.length) return fail(res, 400, errors.join("; "));
    const doc = {
      authorName: trimStr(body.authorName, 120) || "Farmer",
      authorLocation: {
        state: trimStr(body.authorLocation?.state, 100),
        district: trimStr(body.authorLocation?.district, 100),
        mandal: trimStr(body.authorLocation?.mandal, 100),
      },
      crop,
      title: trimStr(body.title, TITLE_MAX),
      description: trimStr(body.description, DESC_MAX),
      imageDataUrl: typeof body.imageDataUrl === "string" ? body.imageDataUrl.slice(0, 2000000) : "",
    };
    try {
      const { result, source, fallback } = await withFallback((s) => s.create(doc));
      return res.status(201).json({ success: true, source, fallback, post: result });
    } catch (err) {
      console.error("community create error:", err);
      return fail(res, 500, "Could not create the post.");
    }
  });

  app.post("/api/community/:id/replies", async (req, res) => {
    const body = req.body || {};
    const { errors, role } = validateReplyInput(body);
    if (errors.length) return fail(res, 400, errors.join("; "));
    const reply = {
      authorName: trimStr(body.authorName, 120) || "Farmer",
      role,
      text: trimStr(body.text, 4000),
    };
    try {
      const { result, source, fallback } = await withFallback((s) => s.addReply(req.params.id, reply));
      if (!result) return fail(res, 404, "Post not found.");
      return res.status(201).json({ success: true, source, fallback, post: result });
    } catch (err) {
      console.error("community reply error:", err);
      return fail(res, 500, "Could not add the reply.");
    }
  });

  app.patch("/api/community/:id/upvote", async (req, res) => {
    try {
      const { result, source, fallback } = await withFallback((s) => s.upvote(req.params.id));
      if (!result) return fail(res, 404, "Post not found.");
      return res.json({ success: true, source, fallback, post: result });
    } catch (err) {
      console.error("community upvote error:", err);
      return fail(res, 500, "Could not upvote the post.");
    }
  });

  app.patch("/api/community/:id/solve", async (req, res) => {
    try {
      const { result, source, fallback } = await withFallback((s) =>
        s.solve(req.params.id, req.body?.acceptedReplyId)
      );
      if (!result) return fail(res, 404, "Post not found.");
      return res.json({ success: true, source, fallback, post: result });
    } catch (err) {
      console.error("community solve error:", err);
      return fail(res, 500, "Could not mark the post as solved.");
    }
  });
}

module.exports = {
  CROPS, ROLES, validatePostInput, validateReplyInput, filterPosts,
  buildMongoFilter, toPlain, applyUpvote, applyReply, applySolve,
  createMemoryStore, createMongoStore, registerCommunityRoutes,
};
