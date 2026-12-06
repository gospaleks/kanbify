#!/usr/bin/env node
/*
 * Seeds the demo board the screenshots are taken from (docs/screenshots.md).
 *
 *   node scripts/screenshots/seed.mjs        (from frontend/)
 *
 * Reads scripts/screenshots/.env (ignored by git) or the environment:
 *
 *   KANBIFY_API           API origin, default https://kanbify-api.gospaleks.rs
 *   KANBIFY_APP           SPA origin for the printed links,
 *                         default https://kanbify.gospaleks.rs
 *   OWNER_EMAIL           the account the screenshots are taken as
 *   OWNER_PASSWORD
 *   DEMO_PASSWORD         shared by the three demo teammates
 *
 * The teammates are registered on the first run and logged in afterwards.
 * Every run deletes the previous demo board first, so the result is the same
 * each time; due dates are relative to the day it runs. Nothing else on the
 * owner's account is touched.
 */
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { io } from 'socket.io-client';

const here = dirname(fileURLToPath(import.meta.url));
if (existsSync(join(here, '.env'))) process.loadEnvFile(join(here, '.env'));

const API = process.env.KANBIFY_API ?? 'https://kanbify-api.gospaleks.rs';
const APP = process.env.KANBIFY_APP ?? 'https://kanbify.gospaleks.rs';
const BOARD_TITLE = 'Website relaunch';

for (const name of ['OWNER_EMAIL', 'OWNER_PASSWORD', 'DEMO_PASSWORD']) {
  if (!process.env[name]) {
    console.error(`${name} is not set (see the header of this file).`);
    process.exit(1);
  }
}

const TEAMMATES = {
  ana: {
    firstName: 'Ana',
    lastName: 'Jovanović',
    username: 'ana_jovanovic',
    email: 'ana.jovanovic@example.com',
  },
  marko: {
    firstName: 'Marko',
    lastName: 'Ilić',
    username: 'marko_ilic',
    email: 'marko.ilic@example.com',
  },
  jelena: {
    firstName: 'Jelena',
    lastName: 'Stanković',
    username: 'jelena_stankovic',
    email: 'jelena.stankovic@example.com',
  },
};

// ─── HTTP ─────────────────────────────────────────────────────────────────────

async function http(method, path, { token, body } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  return { status: res.status, data };
}

async function api(user, method, path, body) {
  const { status, data } = await http(method, path, {
    token: user.token,
    body,
  });
  if (status >= 400) {
    const reason = Array.isArray(data?.message)
      ? data.message.join('; ')
      : data?.message;
    throw new Error(`${method} ${path} → ${status} ${reason ?? ''}`);
  }
  return data;
}

async function login(email, password) {
  const { status, data } = await http('POST', '/auth/login', {
    body: { email, password },
  });
  return status === 200 ? { token: data.accessToken, ...data.user } : null;
}

async function teammate(profile) {
  const password = process.env.DEMO_PASSWORD;
  let user = await login(profile.email, password);
  if (!user) {
    const { status, data } = await http('POST', '/auth/register', {
      body: { ...profile, password },
    });
    if (status !== 201) {
      throw new Error(
        `register ${profile.username} → ${status} ${data?.message}`,
      );
    }
    console.log(`registered ${profile.username}`);
    user = await login(profile.email, password);
  }
  return user;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function inDays(days) {
  const date = new Date();
  date.setUTCHours(12, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString();
}

async function say(user, boardId, content) {
  const socket = io(`${API}/boards`, {
    auth: { token: user.token },
    transports: ['websocket'],
  });
  try {
    await new Promise((resolve, reject) => {
      socket.once('connect', resolve);
      socket.once('connect_error', reject);
    });
    const joined = await socket.emitWithAck('board:join', { boardId });
    if (!joined?.ok) throw new Error(`join: ${joined?.reason}`);
    const sent = await socket.emitWithAck('board:chatMessage', {
      boardId,
      content,
    });
    if (!sent?.ok) throw new Error(`chat: ${sent?.reason}`);
  } finally {
    socket.disconnect();
  }
}

// ─── Seed ─────────────────────────────────────────────────────────────────────

const owner = await login(process.env.OWNER_EMAIL, process.env.OWNER_PASSWORD);
if (!owner) throw new Error('The owner account could not log in.');
const ana = await teammate(TEAMMATES.ana);
const marko = await teammate(TEAMMATES.marko);
const jelena = await teammate(TEAMMATES.jelena);

// A previous run's board, as Ana (its creator and admin) sees it.
for (const board of await api(ana, 'GET', '/board')) {
  if (board.title === BOARD_TITLE) {
    await api(ana, 'DELETE', `/board/${board.id}`);
    console.log('deleted the previous demo board');
  }
}

const board = await api(ana, 'POST', '/board', {
  title: BOARD_TITLE,
  description:
    'New site for the studio: pages, copy, and a clean move from the old URLs.',
});
const b = `/board/${board.id}`;

// The owner is added as a member and then made an admin: two notifications.
for (const user of [marko, jelena, owner]) {
  await api(ana, 'POST', `${b}/members`, { userId: user.id, role: 'MEMBER' });
}
await api(ana, 'PATCH', `${b}/members/${owner.id}/role`, { role: 'ADMIN' });

const tags = {};
for (const name of ['Design', 'Frontend', 'Content', 'SEO', 'Bug']) {
  tags[name] = (await api(ana, 'POST', `${b}/tags`, { name })).id;
}

const columns = {};
for (const title of ['Backlog', 'In progress', 'Review', 'Done']) {
  columns[title] = (await api(ana, 'POST', `${b}/columns`, { title })).id;
}

async function card(author, column, fields) {
  const { tags: tagNames = [], assignee, due, ...rest } = fields;
  return api(author, 'POST', `${b}/columns/${columns[column]}/cards`, {
    ...rest,
    tagIds: tagNames.map((name) => tags[name]),
    ...(assignee && { assignedToId: assignee.id }),
    ...(due !== undefined && { dueDate: inDays(due) }),
  });
}

const move = (user, cardId, from, to, afterCardId = null) =>
  api(user, 'PATCH', `${b}/columns/${columns[from]}/cards/${cardId}/move`, {
    newColumnId: columns[to],
    afterCardId,
  });

// A new card lands at the top of its column, so each column is created
// bottom-first.

// Backlog
await card(marko, 'Backlog', {
  title: 'Add a cookie consent banner',
  tags: ['Frontend'],
  due: 21,
});
await card(jelena, 'Backlog', {
  title: 'Translate the case studies into Serbian',
  tags: ['Content'],
  assignee: jelena,
});
await card(jelena, 'Backlog', {
  title: 'Write meta descriptions for every page',
  tags: ['SEO', 'Content'],
  assignee: jelena,
  due: 25,
});
await card(ana, 'Backlog', {
  title: 'Set up redirects from the old URLs',
  tags: ['SEO'],
  assignee: owner,
  due: 18,
});

// In progress
await card(marko, 'In progress', {
  title: 'Compress the hero images',
  tags: ['Frontend'],
  assignee: marko,
});
await card(jelena, 'In progress', {
  title: 'Write the copy for the About page',
  tags: ['Content'],
  assignee: jelena,
  due: 6,
});
await card(ana, 'In progress', {
  title: 'Build the pricing page',
  description: 'Three plans side by side, with a yearly and monthly toggle.',
  tags: ['Frontend', 'Design'],
  assignee: owner,
  due: 4,
});

// Review
await card(jelena, 'Review', {
  title: 'Proofread the Services page',
  tags: ['Content'],
  assignee: ana,
  due: 3,
});
await card(marko, 'Review', {
  title: 'Fix the contact form on Safari',
  description: 'The submit button stays disabled after autofill on Safari 17.',
  tags: ['Bug', 'Frontend'],
  assignee: owner,
  due: 1,
});

// The card whose history is screenshotted: four people touch it, and it ends
// at the top of Review.
const nav = await card(ana, 'Backlog', {
  title: 'Fix the mobile menu',
  description:
    'The menu hides half the pages behind a second tap. One level, a sticky bar, and the contact button always in reach.',
  tags: ['Design', 'Frontend'],
  assignee: marko,
  due: 2,
});
await move(marko, nav.id, 'Backlog', 'In progress', null);
// The history shows a title change in full (a description only by its start).
await api(
  jelena,
  'PATCH',
  `${b}/columns/${columns['In progress']}/cards/${nav.id}`,
  {
    title: 'Redesign the navigation for mobile',
  },
);
await move(marko, nav.id, 'In progress', 'Review');
await api(ana, 'PATCH', `${b}/columns/${columns.Review}/cards/${nav.id}`, {
  assignedToId: owner.id,
});

// Done: each card is moved to the top, so the last one ends up first.
for (const [author, title, tagNames, assignee] of [
  [owner, 'Set up the staging environment', ['Frontend'], owner],
  [jelena, "Audit the old site's pages", ['SEO', 'Content'], jelena],
  [ana, 'Pick the new typeface', ['Design'], ana],
]) {
  const done = await card(author, 'Backlog', {
    title,
    tags: tagNames,
    assignee,
  });
  await move(author, done.id, 'Backlog', 'Done');
}

// The chat, in order, a moment apart.
for (const [user, line] of [
  [
    ana,
    'Morning! The mobile navigation is in Review. Aleksandar, can you take a look today?',
  ],
  [owner, "On it. I'll test it on my phone after lunch."],
  [
    marko,
    'Heads up: the contact form bug only happens on Safari 17. Steps are in the card.',
  ],
  [jelena, "About page copy is almost done, it'll be in Review by Friday."],
  [
    ana,
    'Great. If pricing is ready by Thursday, we send the staging link to the client.',
  ],
  [owner, 'Pricing is close, just waiting on the final plan names.'],
  [jelena, 'Sending them within the hour.'],
  [marko, 'Hero images are done: 1.8 MB down to 240 KB.'],
]) {
  await say(user, board.id, line);
  await sleep(400);
}

console.log(`seeded "${BOARD_TITLE}"`);
console.log(`  board: ${APP}/boards/${board.id}`);
console.log(`  card:  ${APP}/boards/${board.id}?cardId=${nav.id}`);
