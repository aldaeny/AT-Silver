import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const readMigration = (name) =>
  readFileSync(new URL(`../supabase/migrations/${name}`, import.meta.url), 'utf8');

const files = [
  '202612260900_categories_coupons_audit.sql',
  '202612270000_rate_limits_and_inventory.sql',
  '202612270001_place_order_dedupe.sql',
  '202612270002_order_lifecycle.sql',
  '202612270003_rpc_rate_limits.sql',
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
