import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_DIR = path.resolve(__dirname, '..');
const SOURCE_DB = path.join(BACKEND_DIR, 'database.db');

async function startServer(dbFile) {
  const child = spawn(process.execPath, ['index.js'], {
    cwd: BACKEND_DIR,
    env: {
      ...process.env,
      PORT: '0',
      DB_FILE: dbFile,
      JWT_SECRET: 'challenger_regression_secret',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const url = await new Promise((resolve, reject) => {
    let stdoutBuf = '';
    let stderrBuf = '';
    const timer = setTimeout(() => {
      reject(new Error(`Server startup timeout.\nstdout: ${stdoutBuf}\nstderr: ${stderrBuf}`));
    }, 15000);

    child.stdout.on('data', (chunk) => {
      stdoutBuf += chunk.toString('utf8');
      const match = stdoutBuf.match(/TechShop GraphQL Server chạy tại:\s*(http:\/\/[^\s]+)/);
      if (match) {
        clearTimeout(timer);
        resolve(match[1]);
      }
    });
    child.stderr.on('data', (chunk) => { stderrBuf += chunk.toString('utf8'); });
    child.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Server exited early (${code}).\nstdout: ${stdoutBuf}\nstderr: ${stderrBuf}`));
    });
  });

  const stop = async () => {
    if (child.exitCode !== null || child.signalCode !== null) return;
    await new Promise((resolve) => {
      child.once('exit', () => resolve());
      child.kill();
      setTimeout(() => { if (child.exitCode === null) child.kill('SIGKILL'); }, 2000);
    });
  };
  return { url, stop };
}

async function gql(url, query, variables = {}, token = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ query, variables }),
  });
  return res.json();
}

const SIGNIN_MUTATION = `mutation Signin($tt: String!, $password: String!) { signin(tt: $tt, password: $password) }`;
const ME_QUERY = `query { me { id name email rank roleName } }`;

describe('Challenger Concurrency, Race, Boundary & Fuzzing Regression Tests', () => {
  let tmpDir;
  let dbCopy;
  let srv;

  before(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'techshop-challenger-'));
    dbCopy = path.join(tmpDir, 'database.db');
    fs.copyFileSync(SOURCE_DB, dbCopy);
    srv = await startServer(dbCopy);
  });

  after(async () => {
    await srv?.stop();
    if (tmpDir) fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  test('concurrent multi-color createOrder requests do not oversell limited stock', async () => {
    const tAdmin = (await gql(srv.url, SIGNIN_MUTATION, { tt: 'admin@techshop.vn', password: '123456' })).data.signin;
    const tAdmin2 = (await gql(srv.url, SIGNIN_MUTATION, { tt: 'admin2@techshop.vn', password: '123456' })).data.signin;
    const tStaff = (await gql(srv.url, SIGNIN_MUTATION, { tt: 'staff@techshop.vn', password: '123456' })).data.signin;
    const tCust = (await gql(srv.url, SIGNIN_MUTATION, { tt: 'khach@techshop.vn', password: '123456' })).data.signin;
    const tCust2 = (await gql(srv.url, SIGNIN_MUTATION, { tt: 'khach2@techshop.vn', password: '123456' })).data.signin;

    const prod = (
      await gql(
        srv.url,
        `mutation { addProduct(name: "Race Stock Item", price: 1000000, stock: 5, colors: "Đen, Bạc") { id stock } }`,
        {},
        tStaff
      )
    ).data.addProduct;

    const orderMut = `mutation O($items: [OrderItemInput!]!) {
      createOrder(customerName: "Racer", email: "racer@techshop.vn", phone: "0901234567", address: "HN", paymentMethod: "COD", items: $items) {
        id orderCode
      }
    }`;

    const tokens = [tCust, tCust2, tStaff, tAdmin, tAdmin2, tCust, tCust2, tStaff, tAdmin, tAdmin2];
    const responses = await Promise.all(
      tokens.map((tok) =>
        gql(
          srv.url,
          orderMut,
          {
            items: [
              { productId: prod.id, quantity: 1, color: 'Đen' },
              { productId: prod.id, quantity: 1, color: 'Bạc' },
            ],
          },
          tok
        )
      )
    );

    const successes = responses.filter((r) => !r.errors?.length);
    const failures = responses.filter((r) => r.errors?.length > 0);
    assert.equal(successes.length, 2);
    assert.equal(failures.length, 8);
    assert.equal(new Set(successes.map((s) => s.data.createOrder.orderCode)).size, 2);

    const prodAfter = (await gql(srv.url, `query P($id: ID!) { product(id: $id) { stock soldCount } }`, { id: prod.id })).data.product;
    assert.equal(prodAfter.stock, 1);
    assert.equal(prodAfter.soldCount, 4);

    await gql(srv.url, `mutation D($id: ID!) { delProduct(id: $id) }`, { id: prod.id }, tAdmin);
  });

  test('concurrent multi-tab GraphQL requests across all 6 role accounts preserve identity & isolation', async () => {
    const accounts = [
      { email: 'admin@techshop.vn', rank: 2 },
      { email: 'admin2@techshop.vn', rank: 2 },
      { email: 'staff@techshop.vn', rank: 1 },
      { email: 'staff2@techshop.vn', rank: 1 },
      { email: 'khach@techshop.vn', rank: 0 },
      { email: 'khach2@techshop.vn', rank: 0 },
    ];
    const tokens = await Promise.all(
      accounts.map(async (a) => (await gql(srv.url, SIGNIN_MUTATION, { tt: a.email, password: '123456' })).data.signin)
    );
    const meResults = await Promise.all(tokens.map((tok) => gql(srv.url, ME_QUERY, {}, tok)));
    accounts.forEach((acc, idx) => {
      assert.equal(meResults[idx].errors, undefined);
      assert.equal(meResults[idx].data.me.email, acc.email);
      assert.equal(meResults[idx].data.me.rank, acc.rank);
    });
  });

  test('boundary, SQL-injection, Unicode, malformed JWT, and cross-user authorization checks', async () => {
    const tAdmin = (await gql(srv.url, SIGNIN_MUTATION, { tt: 'admin@techshop.vn', password: '123456' })).data.signin;
    const tAdmin2 = (await gql(srv.url, SIGNIN_MUTATION, { tt: 'admin2@techshop.vn', password: '123456' })).data.signin;
    const tStaff = (await gql(srv.url, SIGNIN_MUTATION, { tt: 'staff@techshop.vn', password: '123456' })).data.signin;
    const tCust = (await gql(srv.url, SIGNIN_MUTATION, { tt: 'khach@techshop.vn', password: '123456' })).data.signin;
    const tCust2 = (await gql(srv.url, SIGNIN_MUTATION, { tt: 'khach2@techshop.vn', password: '123456' })).data.signin;

    // Whitespace-only signup & SQLi signin
    const wsRes = await gql(srv.url, `mutation { signup(name: "   ", email: "   ", password: "      ") }`);
    assert.ok(wsRes.errors?.length > 0);
    const sqliRes = await gql(srv.url, SIGNIN_MUTATION, { tt: "' OR 1=1 --", password: "' OR '1'='1" });
    assert.ok(sqliRes.errors?.length > 0);

    // Malformed JWT rejected
    const badJwtRes = await gql(srv.url, `query { users { id } }`, {}, 'not.a.valid.jwt');
    assert.ok(badJwtRes.errors?.length > 0);

    // Vietnamese diacritics + 5000-char description
    const longProd = await gql(
      srv.url,
      `mutation A($name: String!, $desc: String) { addProduct(name: $name, description: $desc, price: 100000, stock: 2) { id name } }`,
      { name: 'Sản phẩm Tiếng Việt ăâêôơưđ', desc: 'Á'.repeat(5000) },
      tStaff
    );
    assert.equal(longProd.errors, undefined);
    await gql(srv.url, `mutation D($id: ID!) { delProduct(id: $id) }`, { id: longProd.data.addProduct.id }, tAdmin);

    // Cross-user cancelMyOrder blocked
    const order = (
      await gql(
        srv.url,
        `mutation { createOrder(customerName: "K1", email: "khach@techshop.vn", phone: "0901234567", address: "HN", paymentMethod: "COD", items: [{ productId: "1", quantity: 1, color: "Bạc" }]) { id } }`,
        {},
        tCust
      )
    ).data.createOrder;
    const crossCancel = await gql(srv.url, `mutation C($id: ID!) { cancelMyOrder(id: $id) }`, { id: order.id }, tCust2);
    assert.ok(crossCancel.errors?.length > 0);
    await gql(srv.url, `mutation C($id: ID!) { cancelMyOrder(id: $id) }`, { id: order.id }, tCust);

    // Mutual concurrent admin deletion leaves exactly 1 admin
    const users = (await gql(srv.url, `query { users { id email rank } }`, {}, tAdmin)).data.users;
    const a1 = users.find((u) => u.email === 'admin@techshop.vn');
    const a2 = users.find((u) => u.email === 'admin2@techshop.vn');
    const [d1, d2] = await Promise.all([
      gql(srv.url, `mutation D($id: Int!) { deleteUser(id: $id) }`, { id: a2.id }, tAdmin),
      gql(srv.url, `mutation D($id: Int!) { deleteUser(id: $id) }`, { id: a1.id }, tAdmin2),
    ]);
    assert.notEqual(Boolean(d1.errors?.length), Boolean(d2.errors?.length));
    const survivorTok = !d1.errors?.length ? tAdmin : tAdmin2;
    const adminsAfter = (await gql(srv.url, `query { users { id rank } }`, {}, survivorTok)).data.users.filter((u) => u.rank === 2);
    assert.equal(adminsAfter.length, 1);
  });
});
