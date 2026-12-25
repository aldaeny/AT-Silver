import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ORDER_TRANSITIONS } from '../src/lib/commerce.js';

const readMigration = (name) =>
  readFileSync(new URL(`../supabase/migrations/${name}`, import.meta.url), 'utf8');

const files = [
  '202612260900_categories_coupons_audit.sql',
  '202612270000_rate_limits_and_inventory.sql',
  '202612270001_place_order_dedupe.sql',
  '202612270002_order_lifecycle.sql',
  '202612270003_rpc_rate_limits.sql',
  '202612280000_return_requests.sql',
  '202612290000_coupon_first_order.sql',
];

test('pending migrations stay in a valid dependency order', () => {
  assert.deepEqual([...files].sort(), files);
});

test('configuration and audit migration defines required columns, tables and RLS', () => {
  const sql = readMigration(files[0]);
  for (const fragment of [
    'name_en text',
    'description_ar text',
    'image_url text',
    'starts_at timestamptz',
    'max_discount_iqd bigint',
    'per_customer_limit integer',
    'delivery_note text',
    'create table if not exists public.admin_activity_logs',
    'enable row level security',
    'admins read activity logs',
    'revoke all on table public.admin_activity_logs from anon, authenticated',
    'create or replace function public.log_admin_event',
  ]) {
    assert.ok(sql.includes(fragment), `missing fragment: ${fragment}`);
  }
  assert.ok(sql.includes("v_prev - 'phone' - 'customer_name' - 'address'"));
});

test('rate limits and inventory migration define isolated tables and trigger', () => {
  const sql = readMigration(files[1]);
  for (const fragment of [
    'create table if not exists public.rpc_rate_limits',
    'create or replace function public.enforce_rate_limit',
    'create table if not exists public.inventory_movements',
    'products_inventory_log',
    'admins read inventory movements',
    'revoke all on table public.inventory_movements from anon, authenticated',
  ]) {
    assert.ok(sql.includes(fragment), `missing fragment: ${fragment}`);
  }
});

test('place_order migration aggregates duplicates and enforces coupon limits', () => {
  const sql = readMigration(files[2]);
  for (const fragment of [
    "perform public.enforce_rate_limit('place_order', p_phone, 10, 600)",
    'group by 1',
    'order by 1',
    'v_coupon.starts_at',
    'v_coupon.max_discount_iqd',
    'v_coupon.per_customer_limit',
    "status not in ('cancelled','returned')",
    "set_config('app.inventory_reason'",
    'for update',
  ]) {
    assert.ok(sql.includes(fragment), `missing fragment: ${fragment}`);
  }
});

test('order lifecycle migration adds returned status and transition guard', () => {
  const sql = readMigration(files[3]);
  for (const fragment of [
    "'returned'",
    'create or replace function public.validate_order_status_transition',
    'before update of status on public.orders',
    "new.status in ('cancelled','returned')",
  ]) {
    assert.ok(sql.includes(fragment), `missing fragment: ${fragment}`);
  }
});

test('RPC rate limit migration wraps coupon validation and tracking without stable modifier', () => {
  const sql = readMigration(files[4]);
  assert.ok(sql.includes("enforce_rate_limit('check_coupon'"));
  assert.ok(sql.includes("enforce_rate_limit('track_order'"));
  assert.ok(sql.includes('create or replace function public.track_order'));
  assert.ok(!/create or replace function public\.track_order[\s\S]*?\bstable\b/.test(sql));
});

test('pending migrations are non-destructive and idempotent', () => {
  for (const name of files) {
    const sql = readMigration(name);
    assert.doesNotMatch(sql, /\bdrop\s+table\b/i, `${name} must not drop tables`);
    assert.doesNotMatch(sql, /\btruncate\b/i, `${name} must not truncate tables`);
    assert.doesNotMatch(sql, /\bdelete\s+from\b/i, `${name} must not delete rows`);
    assert.doesNotMatch(sql, /\bdrop\s+column\b/i, `${name} must not drop columns`);
    assert.doesNotMatch(sql, /add\s+column(?!\s+if\s+not\s+exists)/i, `${name} add column needs IF NOT EXISTS`);
    assert.doesNotMatch(sql, /create\s+table(?!\s+if\s+not\s+exists)/i, `${name} create table needs IF NOT EXISTS`);
    assert.doesNotMatch(sql, /create\s+(?:unique\s+)?index(?!\s+if\s+not\s+exists)/i, `${name} index needs IF NOT EXISTS`);
    assert.doesNotMatch(sql, /drop\s+(?:policy|trigger|constraint)(?!\s+if\s+exists)/i, `${name} drop needs IF EXISTS`);
    const dollarQuotes = (sql.match(/\$\$/g) || []).length;
    assert.equal(dollarQuotes % 2, 0, `${name} must have balanced $$ function bodies`);
  }
});

test('security definer functions pin search_path and revoke privileged execution', () => {
  const all = files.map((name) => ({ name, sql: readMigration(name) }));
  for (const { name, sql } of all) {
    const blocks = sql.split(/security definer/i);
    for (let i = 1; i < blocks.length; i += 1) {
      const next = blocks[i].slice(0, 160);
      assert.match(next, /set search_path\s*=\s*public\s*,\s*pg_temp/i, `${name}: security definer function must set search_path`);
    }
  }
  const audit = readMigration(files[0]);
  assert.ok(audit.includes('if v_actor is null or not public.is_store_admin() then'));
  assert.ok(audit.includes('revoke all on function public.log_admin_event'));
  assert.ok(audit.includes('grant execute on function public.log_admin_event'));
  const rate = readMigration(files[1]);
  assert.ok(rate.includes('revoke all on function public.enforce_rate_limit'));
  const place = readMigration(files[2]);
  assert.ok(place.includes('revoke all on function public.place_order'));
  assert.ok(place.includes('grant execute on function public.place_order'));
  const rpc = readMigration(files[4]);
  assert.ok(rpc.includes('revoke all on function public.check_coupon'));
  assert.ok(rpc.includes('grant execute on function public.check_coupon'));
  assert.ok(rpc.includes('revoke all on function public.track_order'));
});

test('return requests migration defines private customer table with admin management', () => {
  const sql = readMigration('202612280000_return_requests.sql');
  for (const fragment of [
    'create table if not exists public.return_requests',
    'enable row level security',
    'customers create own return requests',
    'customers read own return requests',
    'admins manage return requests',
    'grant select, insert, update on public.return_requests to authenticated',
    'revoke all on table public.return_requests from anon',
    'revoke execute on function public.log_admin_event',
  ]) {
    assert.ok(sql.includes(fragment), `missing fragment: ${fragment}`);
  }
});

test('first-order coupon migration adds column and enforces the rule on the server', () => {
  const sql = readMigration('202612290000_coupon_first_order.sql');
  for (const fragment of [
    'add column if not exists first_order_only boolean not null default false',
    'v_coupon.first_order_only',
    "status <> 'cancelled'",
    'هذا الكود مخصص للطلب الأول فقط',
    'revoke all on function public.check_coupon',
    'grant execute on function public.check_coupon',
    'revoke all on function public.place_order',
    'grant execute on function public.place_order',
  ]) {
    assert.ok(sql.includes(fragment), `missing fragment: ${fragment}`);
  }
});

test('order lifecycle SQL transition guard matches shared commerce rules', () => {
  const sql = readMigration(files[3]);
  const sqlPairs = new Set();
  const pattern = /old\.status = '(\w+)' and new\.status(?:\s+in\s*\(([^)]+)\)| = '(\w+)')/g;
  for (const match of sql.matchAll(pattern)) {
    const from = match[1];
    if (match[2]) {
      for (const target of match[2].matchAll(/'(\w+)'/g)) sqlPairs.add(`${from}->${target[1]}`);
    } else if (match[3]) {
      sqlPairs.add(`${from}->${match[3]}`);
    }
  }
  const jsPairs = new Set(
    Object.entries(ORDER_TRANSITIONS).flatMap(([from, targets]) => targets.map((to) => `${from}->${to}`)),
  );
  assert.deepEqual([...sqlPairs].sort(), [...jsPairs].sort());
});
