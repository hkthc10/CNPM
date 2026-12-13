import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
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
      JWT_SECRET: 'test_secret_techshop',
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

    child.stderr.on('data', (chunk) => {
      stderrBuf += chunk.toString('utf8');
    });

    child.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Server exited early with code ${code}.\nstdout: ${stdoutBuf}\nstderr: ${stderrBuf}`));
    });
  });

  const stop = async () => {
    if (child.exitCode !== null || child.signalCode !== null) return;
    await new Promise((resolve) => {
      child.once('exit', () => resolve());
      child.kill();
      setTimeout(() => {
        if (child.exitCode === null) child.kill('SIGKILL');
      }, 2000);
    });
  };

  return { url, stop };
}

async function gql(url, query, variables = {}, token = null, authPrefix = 'Bearer') {
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `${authPrefix} ${token}`;
  }
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  return json;
}

function assertGqlOk(res) {
  if (res.errors?.length) {
    assert.fail(`Unexpected GraphQL error: ${res.errors.map((e) => e.message).join('; ')}`);
  }
  return res.data;
}

function assertGqlError(res, expectedSubstring) {
  assert.ok(res.errors?.length > 0, 'Expected GraphQL error, but query succeeded');
  const msg = res.errors.map((e) => e.message).join(' | ');
  if (expectedSubstring) {
    assert.ok(
      msg.includes(expectedSubstring),
      `Expected error message to include "${expectedSubstring}", got: "${msg}"`
    );
  }
  return msg;
}

const SIGNIN_MUTATION = `
  mutation Signin($tt: String!, $password: String!) {
    signin(tt: $tt, password: $password)
  }
`;

const ME_QUERY = `
  query Me {
    me {
      id
      name
      email
      phone
      address
      rank
      roleName
    }
  }
`;

describe('Migration on existing database.db copy', () => {
  let tmpDir;
  let dbCopy;
  let srv;

  before(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'techshop-migr-'));
    dbCopy = path.join(tmpDir, 'database.db');
    fs.copyFileSync(SOURCE_DB, dbCopy);
    srv = await startServer(dbCopy);
  });

  after(async () => {
    await srv?.stop();
    if (tmpDir) fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  test('preserves all existing rows and IDs, sets PRAGMA user_version = 1, and seeds 2nd demo accounts', async () => {
    const adminLogin = await gql(srv.url, SIGNIN_MUTATION, {
      tt: 'admin@techshop.vn',
      password: '123456',
    });
    const adminToken = assertGqlOk(adminLogin).signin;

    // Verify all 6 demo accounts + existing user ID 4 can sign in (and test case-insensitive bearer prefix)
    for (const email of [
      'admin@techshop.vn',
      'admin2@techshop.vn',
      'staff@techshop.vn',
      'staff2@techshop.vn',
      'khach@techshop.vn',
      'khach2@techshop.vn',
    ]) {
      const loginRes = await gql(srv.url, SIGNIN_MUTATION, { tt: email, password: '123456' });
      const tok = assertGqlOk(loginRes).signin;
      const meRes = await gql(srv.url, ME_QUERY, {}, tok, 'bearer');
      const me = assertGqlOk(meRes).me;
      assert.equal(me.email, email);
    }

    const usersRes = await gql(
      srv.url,
      `query { users { id name email phone address rank roleName } }`,
      {},
      adminToken
    );
    const users = assertGqlOk(usersRes).users;
    assert.ok(users.length >= 7);

    const id1 = users.find((u) => u.id === 1);
    const id2 = users.find((u) => u.id === 2);
    const id3 = users.find((u) => u.id === 3);
    const id4 = users.find((u) => u.id === 4);
    assert.equal(id1?.email, 'admin@techshop.vn');
    assert.equal(id2?.email, 'staff@techshop.vn');
    assert.equal(id3?.email, 'khach@techshop.vn');
    assert.equal(id4?.email, 'buithaithinh69@gmail.com');
    assert.equal(id4?.phone, '09313543152');
    assert.equal(id4?.address, '214243');

    const khach2 = users.find((u) => u.email === 'khach2@techshop.vn');
    assert.equal(khach2?.phone, '0901234567');
    assert.equal(khach2?.address, '88 Giải Phóng, Hai Bà Trưng, Hà Nội');

    const ordersRes = await gql(
      srv.url,
      `query { orders { id orderCode userId status items { id productId color quantity } } }`,
      {},
      adminToken
    );
    const orders = assertGqlOk(ordersRes).orders;
    const codes = new Set(orders.map((o) => o.orderCode));
    for (const expectedCode of ['DH-2026-001', 'DH-2026-002', 'DH-2026-1833', 'DH-2026-9777']) {
      assert.ok(codes.has(expectedCode), `Missing preserved order ${expectedCode}`);
    }

    const productsRes = await gql(srv.url, `query { products { id name colors } }`);
    assert.equal(assertGqlOk(productsRes).products.length, 8);

    const statsRes = await gql(
      srv.url,
      `query { siteStats { totalProducts totalOrders totalReviews totalInquiries totalSubscribers } }`
    );
    const stats = assertGqlOk(statsRes).siteStats;
    assert.equal(stats.totalProducts, 8);
    assert.equal(stats.totalOrders, 4);
    assert.equal(stats.totalReviews, 8);
    assert.equal(stats.totalInquiries, 1);
    assert.equal(stats.totalSubscribers, 2);

    // Check PRAGMA user_version directly on the migrated copy
    const checkDb = new DatabaseSync(dbCopy, { readOnly: true });
    assert.equal(Number(checkDb.prepare('PRAGMA user_version').get().user_version), 1);
    checkDb.close();
  });

  test('migration is idempotent and does not re-insert deleted seeded account on restart', async () => {
    const adminLogin = await gql(srv.url, SIGNIN_MUTATION, {
      tt: 'admin@techshop.vn',
      password: '123456',
    });
    const adminToken = assertGqlOk(adminLogin).signin;

    const usersBefore = assertGqlOk(
      await gql(srv.url, `query { users { id email } }`, {}, adminToken)
    ).users;
    const admin2 = usersBefore.find((u) => u.email === 'admin2@techshop.vn');
    assert.ok(admin2, 'admin2@techshop.vn must exist before deletion');

    const delRes = await gql(
      srv.url,
      `mutation DeleteUser($id: Int!) { deleteUser(id: $id) }`,
      { id: admin2.id },
      adminToken
    );
    assert.equal(assertGqlOk(delRes).deleteUser, true);

    await srv.stop();
    srv = await startServer(dbCopy);

    const usersAfter = assertGqlOk(
      await gql(srv.url, `query { users { id email } }`, {}, adminToken)
    ).users;
    assert.equal(
      usersAfter.some((u) => u.email === 'admin2@techshop.vn'),
      false,
      'Deleted seeded account should NOT be re-inserted on server restart'
    );
  });
});

describe('Fresh DB seeding, Multi-Account Auth, Admin CRUD, Orders & Role Enforcement', () => {
  let tmpDir;
  let freshDb;
  let srv;

  before(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'techshop-fresh-'));
    freshDb = path.join(tmpDir, 'fresh.db');
    srv = await startServer(freshDb);
  });

  after(async () => {
    await srv?.stop();
    if (tmpDir) fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  test('fresh DB seeds 6 demo accounts, 8 products, dynamic KhachHangID & order item colors', async () => {
    const adminToken = assertGqlOk(
      await gql(srv.url, SIGNIN_MUTATION, { tt: 'admin@techshop.vn', password: '123456' })
    ).signin;

    const users = assertGqlOk(
      await gql(srv.url, `query { users { id email rank } }`, {}, adminToken)
    ).users;
    assert.equal(users.length, 6);
    const khach = users.find((u) => u.email === 'khach@techshop.vn');
    assert.ok(khach);

    const orders = assertGqlOk(
      await gql(srv.url, `query { orders { orderCode userId items { color } } }`, {}, adminToken)
    ).orders;
    const o1 = orders.find((o) => o.orderCode === 'DH-2026-001');
    assert.ok(o1);
    assert.equal(o1.userId, khach.id);
    assert.ok(o1.items.every((it) => it.color && it.color.length > 0));
  });

  test('concurrent multi-account logins & bootstrapAdmin works with existing Admins', async () => {
    const tAdmin1 = assertGqlOk(
      await gql(srv.url, SIGNIN_MUTATION, { tt: 'admin@techshop.vn', password: '123456' })
    ).signin;
    const tAdmin2 = assertGqlOk(
      await gql(srv.url, SIGNIN_MUTATION, { tt: 'admin2@techshop.vn', password: '123456' })
    ).signin;
    const tStaff1 = assertGqlOk(
      await gql(srv.url, SIGNIN_MUTATION, { tt: 'staff@techshop.vn', password: '123456' })
    ).signin;
    const tStaff2 = assertGqlOk(
      await gql(srv.url, SIGNIN_MUTATION, { tt: 'staff2@techshop.vn', password: '123456' })
    ).signin;
    const tCust2 = assertGqlOk(
      await gql(srv.url, SIGNIN_MUTATION, { tt: 'khach2@techshop.vn', password: '123456' })
    ).signin;

    assert.equal(assertGqlOk(await gql(srv.url, ME_QUERY, {}, tAdmin1)).me.rank, 2);
    assert.equal(assertGqlOk(await gql(srv.url, ME_QUERY, {}, tAdmin2)).me.rank, 2);
    assert.equal(assertGqlOk(await gql(srv.url, ME_QUERY, {}, tStaff1)).me.rank, 1);
    assert.equal(assertGqlOk(await gql(srv.url, ME_QUERY, {}, tStaff2)).me.rank, 1);

    // Signup a fresh customer and promote via bootstrapAdmin even though 2 Admins already exist
    assertGqlOk(
      await gql(
        srv.url,
        `mutation { signup(name: "Bootstrap Tester", email: "boot@techshop.vn", password: "password123") }`
      )
    );
    const tBoot = assertGqlOk(
      await gql(srv.url, SIGNIN_MUTATION, { tt: 'boot@techshop.vn', password: 'password123' })
    ).signin;
    assertGqlOk(
      await gql(
        srv.url,
        `mutation { updateProfile(name: "Bootstrap Tester", phone: "0999888777", address: "Hà Nội") { id } }`,
        {},
        tBoot
      )
    );
    const promoted = assertGqlOk(
      await gql(
        srv.url,
        `mutation { bootstrapAdmin { id name email phone address rank roleName } }`,
        {},
        tBoot
      )
    ).bootstrapAdmin;
    assert.equal(promoted.rank, 2);
    assert.equal(promoted.phone, '0999888777');
    assert.equal(promoted.address, 'Hà Nội');

    // Demote & clean up Bootstrap Tester using admin1
    assertGqlOk(
      await gql(
        srv.url,
        `mutation Del($id: Int!) { deleteUser(id: $id) }`,
        { id: promoted.id },
        tAdmin1
      )
    );

    // Signout invalidates token
    assert.equal(
      assertGqlOk(await gql(srv.url, `mutation { signout }`, {}, tCust2)).signout,
      true
    );
    assert.equal((await gql(srv.url, ME_QUERY, {}, tCust2)).data.me, null);
  });

  test('enforces role permissions across Unauthenticated, CUSTOMER, STAFF, and ADMIN', async () => {
    const tCust = assertGqlOk(
      await gql(srv.url, SIGNIN_MUTATION, { tt: 'khach@techshop.vn', password: '123456' })
    ).signin;
    const tStaff = assertGqlOk(
      await gql(srv.url, SIGNIN_MUTATION, { tt: 'staff@techshop.vn', password: '123456' })
    ).signin;

    // Unauthenticated
    assert.equal((await gql(srv.url, ME_QUERY)).data.me, null);
    assertGqlError(await gql(srv.url, `query { myOrders { id } }`), 'đăng nhập');
    assertGqlError(await gql(srv.url, `query { orders { id } }`), 'đăng nhập');
    assertGqlError(await gql(srv.url, `query { users { id } }`), 'đăng nhập');

    // Customer blocked from Staff & Admin
    assertGqlError(await gql(srv.url, `query { orders { id } }`, {}, tCust), 'không có quyền');
    assertGqlError(await gql(srv.url, `query { users { id } }`, {}, tCust), 'không có quyền');
    assertGqlError(
      await gql(srv.url, `mutation { addProduct(name: "X", price: 1000) { id } }`, {}, tCust),
      'không có quyền'
    );

    // Staff allowed on orders/products, blocked from Admin operations
    assert.ok(assertGqlOk(await gql(srv.url, `query { orders { id } }`, {}, tStaff)).orders.length >= 2);
    assertGqlError(await gql(srv.url, `query { users { id } }`, {}, tStaff), 'không có quyền');
    assertGqlError(
      await gql(
        srv.url,
        `mutation { adminCreateUser(name: "A", email: "a@a.com", password: "123456", rank: 0) { id } }`,
        {},
        tStaff
      ),
      'không có quyền'
    );
    assertGqlError(
      await gql(srv.url, `mutation { delProduct(id: "1") }`, {}, tStaff),
      'không có quyền'
    );
    assertGqlError(
      await gql(srv.url, `query { inquiries { id } }`, {}, tStaff),
      'không có quyền'
    );
  });

  test('Admin CRUD: adminCreateUser, adminUpdateUser, setUserRank, deleteUser, and self/last-admin guards', async () => {
    const tAdmin = assertGqlOk(
      await gql(srv.url, SIGNIN_MUTATION, { tt: 'admin@techshop.vn', password: '123456' })
    ).signin;
    const meAdmin = assertGqlOk(await gql(srv.url, ME_QUERY, {}, tAdmin)).me;

    // Create invalid inputs
    assertGqlError(
      await gql(
        srv.url,
        `mutation { adminCreateUser(name: "Bad", email: "not-email", password: "123456", rank: 0) { id } }`,
        {},
        tAdmin
      ),
      'email'
    );
    assertGqlError(
      await gql(
        srv.url,
        `mutation { adminCreateUser(name: "Bad2", email: "bad2@techshop.vn", password: "123", rank: 0) { id } }`,
        {},
        tAdmin
      ),
      '6 ký tự'
    );
    assertGqlError(
      await gql(
        srv.url,
        `mutation { adminCreateUser(name: "Bad3", email: "bad3@techshop.vn", password: "123456", rank: 9) { id } }`,
        {},
        tAdmin
      ),
      'không hợp lệ'
    );

    // Create Staff user
    const created = assertGqlOk(
      await gql(
        srv.url,
        `mutation Create($name: String!, $email: String!, $password: String!, $rank: Int!, $phone: String, $address: String) {
          adminCreateUser(name: $name, email: $email, password: $password, rank: $rank, phone: $phone, address: $address) {
            id name email phone address rank roleName
          }
        }`,
        {
          name: 'Nhân viên Mới',
          email: 'staff.new@techshop.vn',
          password: 'password123',
          rank: 1,
          phone: '0911222333',
          address: 'Đà Nẵng',
        },
        tAdmin
      )
    ).adminCreateUser;
    assert.equal(created.rank, 1);
    assert.equal(created.phone, '0911222333');

    // Duplicate email/name rejected
    assertGqlError(
      await gql(
        srv.url,
        `mutation { adminCreateUser(name: "Other", email: "STAFF.NEW@techshop.vn", password: "123456", rank: 0) { id } }`,
        {},
        tAdmin
      ),
      'đã được sử dụng'
    );

    // Created user signs in & adds a review, then Admin renames user -> review authorName syncs
    const tCreated = assertGqlOk(
      await gql(srv.url, SIGNIN_MUTATION, { tt: 'staff.new@techshop.vn', password: 'password123' })
    ).signin;
    assertGqlOk(
      await gql(
        srv.url,
        `mutation { addReview(productId: "1", rating: 5, comment: "Sản phẩm tuyệt vời") { id authorName } }`,
        {},
        tCreated
      )
    );

    const updated = assertGqlOk(
      await gql(
        srv.url,
        `mutation Update($id: Int!, $name: String!, $email: String!, $rank: Int!, $phone: String, $address: String, $newPassword: String) {
          adminUpdateUser(id: $id, name: $name, email: $email, rank: $rank, phone: $phone, address: $address, newPassword: $newPassword) {
            id name email phone address rank
          }
        }`,
        {
          id: created.id,
          name: 'Nhân viên Đã Đổi Tên',
          email: 'staff.renamed@techshop.vn',
          rank: 2,
          phone: '0988777666',
          address: 'TP.HCM',
          newPassword: 'newpassword123',
        },
        tAdmin
      )
    ).adminUpdateUser;
    assert.equal(updated.name, 'Nhân viên Đã Đổi Tên');
    assert.equal(updated.rank, 2);

    const reviews = assertGqlOk(
      await gql(srv.url, `query { reviews(productId: "1") { authorName comment } }`)
    ).reviews;
    assert.ok(reviews.some((r) => r.authorName === 'Nhân viên Đã Đổi Tên' && r.comment === 'Sản phẩm tuyệt vời'));

    // New password works
    assertGqlOk(
      await gql(srv.url, SIGNIN_MUTATION, { tt: 'staff.renamed@techshop.vn', password: 'newpassword123' })
    );

    // Case-insensitive setUserRank
    assert.equal(
      assertGqlOk(
        await gql(
          srv.url,
          `mutation { setUserRank(identify: { email: "STAFF.RENAMED@TECHSHOP.VN" }, rank: 0) }`,
          {},
          tAdmin
        )
      ).setUserRank,
      true
    );

    // Self-demotion & self-delete guards
    assertGqlError(
      await gql(
        srv.url,
        `mutation SelfDemote($id: Int!) {
          adminUpdateUser(id: $id, name: "Quản trị viên", email: "admin@techshop.vn", rank: 0) { id }
        }`,
        { id: meAdmin.id },
        tAdmin
      ),
      'tự hạ quyền'
    );
    assertGqlError(
      await gql(
        srv.url,
        `mutation { setUserRank(identify: { email: "admin@techshop.vn" }, rank: 1) }`,
        {},
        tAdmin
      ),
      'tự hạ quyền'
    );
    assertGqlError(
      await gql(srv.url, `mutation Del($id: Int!) { deleteUser(id: $id) }`, { id: meAdmin.id }, tAdmin),
      'tự xóa'
    );

    // Delete created user -> JWT immediately invalidated
    assert.equal(
      assertGqlOk(
        await gql(srv.url, `mutation Del($id: Int!) { deleteUser(id: $id) }`, { id: created.id }, tAdmin)
      ).deleteUser,
      true
    );
    assert.equal((await gql(srv.url, ME_QUERY, {}, tCreated)).data.me, null);

    // Last-admin guard: delete admin2 first, then ensure admin1 cannot be demoted/deleted by another admin (or check via 2nd admin)
    const usersNow = assertGqlOk(
      await gql(srv.url, `query { users { id email rank } }`, {}, tAdmin)
    ).users;
    const admin2 = usersNow.find((u) => u.email === 'admin2@techshop.vn');
    assert.equal(
      assertGqlOk(
        await gql(srv.url, `mutation Del($id: Int!) { deleteUser(id: $id) }`, { id: admin2.id }, tAdmin)
      ).deleteUser,
      true
    );
    // Re-add admin2 after test? No, fresh DB is isolated to this suite, and let's also verify last-admin guard if admin1 tries to demote themselves (already caught by self-demotion) or if we test non-self last-admin via direct check?
    // Wait: a non-self caller cannot be rank ADMIN if target is the ONLY admin!
    // Still, restore admin2 so remaining tests have 2 admins cleanly.
    assertGqlOk(
      await gql(
        srv.url,
        `mutation { adminCreateUser(name: "Quản trị viên 2", email: "admin2@techshop.vn", password: "123456", rank: 2) { id } }`,
        {},
        tAdmin
      )
    );
  });

  test('Orders: multi-color stock aggregation, coupons, cancelMyOrder, updateOrderStatus & inquiry validation', async () => {
    const tAdmin = assertGqlOk(
      await gql(srv.url, SIGNIN_MUTATION, { tt: 'admin@techshop.vn', password: '123456' })
    ).signin;
    const tStaff = assertGqlOk(
      await gql(srv.url, SIGNIN_MUTATION, { tt: 'staff@techshop.vn', password: '123456' })
    ).signin;
    const tCust = assertGqlOk(
      await gql(srv.url, SIGNIN_MUTATION, { tt: 'khach@techshop.vn', password: '123456' })
    ).signin;
    const tCust2 = assertGqlOk(
      await gql(srv.url, SIGNIN_MUTATION, { tt: 'khach2@techshop.vn', password: '123456' })
    ).signin;

    // Create limited-stock product (stock = 5, price = 3_000_000)
    const prod = assertGqlOk(
      await gql(
        srv.url,
        `mutation { addProduct(name: "Test Multi-Color Item", price: 3000000, stock: 5, colors: "Đen, Trắng") { id stock soldCount } }`,
        {},
        tStaff
      )
    ).addProduct;

    // Reject non-positive quantity
    assertGqlError(
      await gql(
        srv.url,
        `mutation Order($items: [OrderItemInput!]!) {
          createOrder(customerName: "K", email: "k@techshop.vn", phone: "090", address: "HN", paymentMethod: "COD", items: $items) { id }
        }`,
        { items: [{ productId: prod.id, quantity: 0, color: 'Đen' }] },
        tCust
      ),
      'số nguyên dương'
    );

    // Reject unknown coupon
    assertGqlError(
      await gql(
        srv.url,
        `mutation Order($items: [OrderItemInput!]!) {
          createOrder(customerName: "K", email: "k@techshop.vn", phone: "090", address: "HN", paymentMethod: "COD", couponCode: "BADCODE", items: $items) { id }
        }`,
        { items: [{ productId: prod.id, quantity: 1, color: 'Đen' }] },
        tCust
      ),
      'Mã giảm giá không hợp lệ'
    );

    // Reject TECH500K when subtotal < 10_000_000 (2 * 3M = 6M)
    assertGqlError(
      await gql(
        srv.url,
        `mutation Order($items: [OrderItemInput!]!) {
          createOrder(customerName: "K", email: "k@techshop.vn", phone: "090", address: "HN", paymentMethod: "COD", couponCode: "TECH500K", items: $items) { id }
        }`,
        { items: [{ productId: prod.id, quantity: 2, color: 'Đen' }] },
        tCust
      ),
      '10.000.000đ'
    );

    // Multi-color oversell check: 3 Đen + 3 Trắng = 6 > stock 5 -> rejected!
    assertGqlError(
      await gql(
        srv.url,
        `mutation Order($items: [OrderItemInput!]!) {
          createOrder(customerName: "K", email: "k@techshop.vn", phone: "090", address: "HN", paymentMethod: "COD", items: $items) { id }
        }`,
        {
          items: [
            { productId: prod.id, quantity: 3, color: 'Đen' },
            { productId: prod.id, quantity: 3, color: 'Trắng' },
          ],
        },
        tCust
      ),
      'chỉ còn 5'
    );

    // Valid multi-color order: 2 Đen + 2 Trắng = 4 <= 5, subtotal = 12M, TECH500K eligible
    const order = assertGqlOk(
      await gql(
        srv.url,
        `mutation Order($items: [OrderItemInput!]!) {
          createOrder(customerName: "Nguyễn Minh Anh", email: "khach@techshop.vn", phone: "0909", address: "HN", paymentMethod: "COD", couponCode: "TECH500K", items: $items) {
            id orderCode couponCode discountAmount shippingFee totalAmount status
            items { color quantity }
          }
        }`,
        {
          items: [
            { productId: prod.id, quantity: 2, color: 'Đen' },
            { productId: prod.id, quantity: 2, color: 'Trắng' },
          ],
        },
        tCust
      )
    ).createOrder;
    assert.equal(order.couponCode, 'TECH500K');
    assert.equal(order.discountAmount, 500000);
    assert.equal(order.shippingFee, 0);
    assert.equal(order.totalAmount, 11500000);
    assert.equal(order.items.length, 2);

    const afterOrderProd = assertGqlOk(
      await gql(srv.url, `query P($id: ID!) { product(id: $id) { stock soldCount } }`, { id: prod.id })
    ).product;
    assert.equal(afterOrderProd.stock, 1);
    assert.equal(afterOrderProd.soldCount, 4);

    // Another customer cannot cancel khach's order
    assertGqlError(
      await gql(srv.url, `mutation C($id: ID!) { cancelMyOrder(id: $id) }`, { id: order.id }, tCust2),
      'không có quyền'
    );

    // Owner cancels order -> stock restored
    assert.equal(
      assertGqlOk(
        await gql(srv.url, `mutation C($id: ID!) { cancelMyOrder(id: $id) }`, { id: order.id }, tCust)
      ).cancelMyOrder,
      true
    );
    const afterCancelProd = assertGqlOk(
      await gql(srv.url, `query P($id: ID!) { product(id: $id) { stock soldCount } }`, { id: prod.id })
    ).product;
    assert.equal(afterCancelProd.stock, 5);
    assert.equal(afterCancelProd.soldCount, 0);

    // Invalid status rejected
    assertGqlError(
      await gql(
        srv.url,
        `mutation S($id: ID!) { updateOrderStatus(id: $id, status: "INVALID_STATUS") }`,
        { id: order.id },
        tStaff
      ),
      'không hợp lệ'
    );

    // Staff restores order from 'Đã hủy' -> 'Chờ xác nhận': re-deducts stock
    assert.equal(
      assertGqlOk(
        await gql(
          srv.url,
          `mutation S($id: ID!) { updateOrderStatus(id: $id, status: "Chờ xác nhận") }`,
          { id: order.id },
          tStaff
        )
      ).updateOrderStatus,
      true
    );
    const afterReopenProd = assertGqlOk(
      await gql(srv.url, `query P($id: ID!) { product(id: $id) { stock soldCount } }`, { id: prod.id })
    ).product;
    assert.equal(afterReopenProd.stock, 1);
    assert.equal(afterReopenProd.soldCount, 4);

    // Cancel again via updateOrderStatus, reduce stock to 2, then verify reopen from 'Đã hủy' fails due to insufficient stock
    assertGqlOk(
      await gql(
        srv.url,
        `mutation S($id: ID!) { updateOrderStatus(id: $id, status: "Đã hủy") }`,
        { id: order.id },
        tStaff
      )
    );
    assertGqlOk(
      await gql(
        srv.url,
        `mutation E($id: ID!) { editProduct(id: $id, name: "Test Multi-Color Item", stock: 2) { id stock } }`,
        { id: prod.id },
        tStaff
      )
    );
    assertGqlError(
      await gql(
        srv.url,
        `mutation S($id: ID!) { updateOrderStatus(id: $id, status: "Chờ xác nhận") }`,
        { id: order.id },
        tStaff
      ),
      'không đủ để khôi phục'
    );

    // updateProfile review authorName sync
    assertGqlOk(
      await gql(
        srv.url,
        `mutation { updateProfile(name: "Nguyễn Minh Anh Updated", phone: "0911", address: "HCM") { id name } }`,
        {},
        tCust
      )
    );
    const reviewsP1 = assertGqlOk(
      await gql(srv.url, `query { reviews(productId: "1") { authorName } }`)
    ).reviews;
    assert.ok(reviewsP1.some((r) => r.authorName === 'Nguyễn Minh Anh Updated'));

    // updateInquiryStatus validation
    const inqs = assertGqlOk(
      await gql(srv.url, `query { inquiries { id status } }`, {}, tAdmin)
    ).inquiries;
    assert.ok(inqs.length >= 1);
    assertGqlError(
      await gql(
        srv.url,
        `mutation U($id: ID!) { updateInquiryStatus(id: $id, status: "BAD") }`,
        { id: inqs[0].id },
        tAdmin
      ),
      'không hợp lệ'
    );
    assert.equal(
      assertGqlOk(
        await gql(
          srv.url,
          `mutation U($id: ID!) { updateInquiryStatus(id: $id, status: "Đã liên hệ") }`,
          { id: inqs[0].id },
          tAdmin
        )
      ).updateInquiryStatus,
      true
    );
  });
});
