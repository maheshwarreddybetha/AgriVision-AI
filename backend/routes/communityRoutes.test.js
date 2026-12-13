const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  validatePostInput,
  validateReplyInput,
  filterPosts,
  buildMongoFilter,
  applyUpvote,
  applyReply,
  applySolve,
  createMemoryStore,
  registerCommunityRoutes,
} = require("./communityRoutes");

test("validation requires title, description, valid crop", () => {
  assert.ok(validatePostInput({}).errors.length >= 3);
  assert.ok(validatePostInput({ title: "t", description: "d", crop: "quinoa" }).errors.length);
  assert.equal(validatePostInput({ title: "t", description: "d", crop: "Rice" }).errors.length, 0);
  assert.equal(validatePostInput({ title: "t", description: "d", crop: "chili" }).crop, "chilli");
  assert.equal(validatePostInput({ title: "t", description: "d", crop: "wheat" }).crop, "wheat");
  assert.equal(validatePostInput({ title: "t", description: "d", crop: "corn" }).crop, "maize");
  assert.equal(validatePostInput({ title: "t", description: "d", crop: "peanut" }).crop, "groundnut");
  assert.equal(validatePostInput({ title: "t", description: "d", crop: "arhar" }).crop, "tur");
  assert.equal(validatePostInput({ title: "t", description: "d", crop: "sugar cane" }).crop, "sugarcane");
  assert.ok(validateReplyInput({}).errors.length);
  assert.ok(validateReplyInput({ text: "x", role: "admin" }).errors.length);
  assert.equal(validateReplyInput({ text: "x" }).role, "farmer");
});

const sample = [
  { id: "1", crop: "rice", title: "Yellow leaves", description: "paddy issue", authorName: "Ravi", isSolved: false, createdAt: "2026-01-02T00:00:00Z" },
  { id: "2", crop: "cotton", title: "Boll drop", description: "cotton issue", authorName: "Sita", isSolved: true, createdAt: "2026-01-03T00:00:00Z" },
];

test("filtering by crop/search/solved, newest first", () => {
  assert.deepEqual(filterPosts(sample, {}).map((p) => p.id), ["2", "1"]);
  assert.deepEqual(filterPosts(sample, { crop: "rice" }).map((p) => p.id), ["1"]);
  assert.deepEqual(filterPosts(sample, { search: "yellow" }).map((p) => p.id), ["1"]);
  assert.deepEqual(filterPosts(sample, { solved: "true" }).map((p) => p.id), ["2"]);
  assert.deepEqual(filterPosts(sample, { solved: "false" }).map((p) => p.id), ["1"]);
  assert.equal(buildMongoFilter({ crop: "rice", solved: "true" }).isSolved, true);
});

test("upvote/reply/solve logic", () => {
  const post = { upvotes: 0, isSolved: false, replies: [] };
  applyUpvote(post);
  assert.equal(post.upvotes, 1);
  const r1 = applyReply(post, { authorName: "A", role: "expert", text: "hi" });
  const r2 = applyReply(post, { authorName: "B", role: "farmer", text: "ok" });
  assert.equal(post.replies.length, 2);
  applySolve(post, r2._id);
  assert.equal(post.isSolved, true);
  assert.equal(post.replies.find((r) => r._id === r2._id).isAcceptedAnswer, true);
  assert.equal(post.replies.find((r) => r._id === r1._id).isAcceptedAnswer, false);
});

function harness() {
  const routes = new Map();
  const app = {
    get: (p, ...h) => routes.set(`GET ${p}`, h),
    post: (p, ...h) => routes.set(`POST ${p}`, h),
    patch: (p, ...h) => routes.set(`PATCH ${p}`, h),
  };
  registerCommunityRoutes(app, { store: createMemoryStore() });
  return async (method, route, { params = {}, body = {}, query = {} } = {}) => {
    const handlers = routes.get(`${method} ${route}`);
    assert.ok(handlers, `Missing ${method} ${route}`);
    let statusCode = 200, payload;
    const res = {
      status(c) { statusCode = c; return this; },
      json(v) { payload = v; return this; },
    };
    await handlers[handlers.length - 1]({ params, body, query }, res);
    return { statusCode, payload };
  };
}

test("REST flow: create -> reply -> upvote -> solve -> list filter", async () => {
  const call = harness();
  const bad = await call("POST", "/api/community", { body: { title: "x" } });
  assert.equal(bad.statusCode, 400);

  const created = await call("POST", "/api/community", {
    body: { authorName: "Ravi", crop: "rice", title: "Yellow leaves", description: "help" },
  });
  assert.equal(created.statusCode, 201);
  const id = created.payload.post.id;

  const replied = await call("POST", "/api/community/:id/replies", {
    params: { id },
    body: { authorName: "Expert", role: "expert", text: "Use nitrogen" },
  });
  assert.equal(replied.statusCode, 201);
  const replyId = replied.payload.post.replies[0].id;

  const up = await call("PATCH", "/api/community/:id/upvote", { params: { id } });
  assert.equal(up.payload.post.upvotes, 1);

  const solved = await call("PATCH", "/api/community/:id/solve", {
    params: { id },
    body: { acceptedReplyId: replyId },
  });
  assert.equal(solved.payload.post.isSolved, true);
  assert.equal(solved.payload.post.replies[0].isAcceptedAnswer, true);

  const list = await call("GET", "/api/community", { query: { crop: "rice", solved: "true" } });
  assert.equal(list.payload.posts.length, 1);

  const missing = await call("PATCH", "/api/community/:id/upvote", { params: { id: "nope" } });
  assert.equal(missing.statusCode, 404);
});
