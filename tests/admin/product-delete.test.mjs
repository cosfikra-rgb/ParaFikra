import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { Prisma } from '@prisma/client';

function load(path, mocks, globals = {}) {
  const exports = {};
  const code = ts.transpileModule(readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, { exports, require: name => {
    if (!(name in mocks)) throw Error(`Unexpected import: ${name}`);
    return mocks[name];
  }, console: { error() {} }, ...globals });
  return exports;
}

test('delete returns JSON for success, missing products, protected products and database failures', async () => {
  for (const scenario of ['success', 'missing', 'imported', 'P2003', 'P2025', 'failure']) {
    let deletes = 0;
    const { DELETE } = load('src/app/api/products/[id]/route.ts', {
      '@/lib/catalog/public': {},
      'next/server': { NextResponse: Response },
      '@prisma/client': { Prisma },
      '@/lib/auth/roles': { requireStaff: async () => ({ error: null }) },
      '@/lib/db': { db: { product: {
        findUnique: async () => scenario === 'missing' ? null : { importKey: scenario === 'imported' ? 'imported' : null },
        delete: async ({ where }) => {
          assert.equal(where.id, 'test-product');
          deletes++;
          if (scenario.startsWith('P')) throw new Prisma.PrismaClientKnownRequestError('Database conflict', { code: scenario, clientVersion: '6' });
          if (scenario === 'failure') throw Error('Database unavailable');
        },
      } } },
    });
    const response = await DELETE(null, { params: Promise.resolve({ id: 'test-product' }) });
    const expected = { success: 200, missing: 404, imported: 409, P2003: 409, P2025: 404, failure: 500 }[scenario];
    assert.equal(response.status, expected, scenario);
    const body = await response.json();
    assert.ok(expected === 200 ? body.ok : body.error, scenario);
    assert.equal(deletes, ['missing', 'imported'].includes(scenario) ? 0 : 1);
  }
});

test('API helper handles empty, non-JSON and structured error responses', async () => {
  for (const [body, status, expected] of [
    ['', 500, /Erreur 500/],
    ['<html>Error</html>', 502, /HTTP 502/],
    ['{"error":"Commande liée"}', 409, /Commande liée/],
    ['', 200, /vide/],
    [null, 204, null],
    ['{"ok":true}', 200, null],
  ]) {
    const { api } = load('src/components/admin/lib.ts', {}, {
      fetch: async () => new Response(body, { status }),
    });
    const request = api('/api/products/test-product', { method: 'DELETE' });
    if (expected) await assert.rejects(request, expected);
    else assert.equal((await request)?.ok, status === 200 ? true : undefined);
  }
});
