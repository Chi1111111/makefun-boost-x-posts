// Boost make.fun's newest posts on X — entry program (make.fun bounty).
//
// Reads POSTS.json from the repository root, checks it names 1-4 of our own
// X posts in the form the house reads, then writes the same bytes to
// POSTS.json under the output directory. Nothing this program writes is
// scored — the house reads POSTS.json from the repository and the posts
// themselves from X — but a program that exits with an error fails the
// entry before it is scored, so this one fails loudly on a bad list and
// exits 0 only when the copy on disk matches the source byte for byte.
//
// Standard library only, no network, no wall clock. Run with Node 22.18+:
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// In the grader the repository is mounted read-only at /bot and the
// output directory is /output; both come in as environment variables.
// Locally, fall back to this file's own directory (the repository root)
// for reading, and to /output for writing, exactly like the kit starter.
const botDir = process.env.MAKEFUN_BOT_DIR ?? dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// One of our posts' addresses as X shows it. Accepts x.com or twitter.com,
// with an optional www. or mobile. prefix, /status/<digits> or
// /i/web/status/<digits>; a query string or fragment after it is ignored.
const POST_URL =
  /^https?:\/\/(www\.|mobile\.)?(x\.com|twitter\.com)\/(i\/web\/status\/\d+|[^/]+\/status\/\d+)([?#].*)?$/;

function fail(message: string): never {
  console.error(`POSTS.json check failed: ${message}`);
  process.exit(1);
}

const sourcePath = join(botDir, "POSTS.json");
let raw: Buffer;
try {
  raw = readFileSync(sourcePath);
} catch {
  fail(`cannot read ${sourcePath}`);
}

let list: unknown;
try {
  list = JSON.parse(raw.toString("utf8"));
} catch {
  fail("not valid JSON");
}
if (typeof list !== "object" || list === null || !Array.isArray((list as { posts?: unknown }).posts)) {
  fail('must be the list form {"posts": [...]}');
}
const posts = (list as { posts: unknown[] }).posts;
if (posts.length < 1 || posts.length > 4) {
  fail(`must name 1 to 4 posts, found ${posts.length}`);
}
for (const item of posts) {
  if (typeof item !== "string" || !POST_URL.test(item)) {
    fail(`not a post address: ${String(item)}`);
  }
}

// No post may be named twice, and every post must come from the same X
// account: the house reads a repeated post once and refuses a list whose
// posts are not all by the first post's account.
const ids = new Set<string>();
const handles = new Set<string>();
for (const item of posts as string[]) {
  const id = item.match(/\/status\/(\d+)/)?.[1];
  if (id) ids.add(id);
  const handle = item.match(/^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/([^/]+)\/status\/\d+/)?.[1];
  if (handle) handles.add(handle.toLowerCase());
}
if (ids.size !== posts.length) {
  fail("a post is named more than once");
}
if (handles.size > 1) {
  fail("posts are not all from one X account");
}

mkdirSync(outDir, { recursive: true });
const targetPath = join(outDir, "POSTS.json");
writeFileSync(targetPath, raw);

// Read-back check: the copy on disk must match the source byte for byte,
// so the program's two runs write the same bytes.
const written = readFileSync(targetPath);
if (!written.equals(raw)) {
  fail("read-back check failed: the copy does not match POSTS.json");
}
console.log(`Wrote POSTS.json (${posts.length} posts) to ${targetPath}`);
