process.env.NODE_ENV = 'test';
process.env.USE_IN_MEMORY_DB = 'true';
process.env.JWT_ACCESS_SECRET = 'test_access_secret_12345';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_12345';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const { seedDatabase } = require('../src/seed/seedData');
const { Order, QualityReport, SupplierProfile, TankerListing, Zone, AuditLog, User, Notification, Complaint } = require('../src/models');
const { expirePendingOrders, flagExpiredQualityReports } = require('../src/jobs/cronJobs');

describe('NeerLink Backend API (F1-F10 & RBAC)', () => {
  let citizenToken;
  let supplierToken;
  let officialToken;
  let adminToken;
  let whitefieldZone;

  beforeAll(async () => {
    await connectDB();
    await seedDatabase({ clearExisting: true });

    const [citRes, supRes, offRes, admRes, zonesRes] = await Promise.all([
      request(app).post('/api/v1/auth/login').send({ email: 'citizen@neerlink.in', password: 'Demo@123' }),
      request(app).post('/api/v1/auth/login').send({ email: 'supplier@neerlink.in', password: 'Demo@123' }),
      request(app).post('/api/v1/auth/login').send({ email: 'official@neerlink.in', password: 'Demo@123' }),
      request(app).post('/api/v1/auth/login').send({ email: 'admin@neerlink.in', password: 'Demo@123' }),
      request(app).get('/api/v1/zones'),
    ]);

    citizenToken = citRes.body.data.accessToken;
    supplierToken = supRes.body.data.accessToken;
    officialToken = offRes.body.data.accessToken;
    adminToken = admRes.body.data.accessToken;
    whitefieldZone = zonesRes.body.data.find((z) => z.name === 'Whitefield');
  });

  afterAll(async () => {
    await disconnectDB();
  });

  test('readiness succeeds against the connected test database', async () => {
    const result = await request(app).get('/api/v1/ready').expect(200);
    expect(result.body.data.status).toBe('ready');
  });

  describe('F1: Auth, JWT, Rate Limiting & RBAC', () => {
    test('rejects self-registration as OFFICIAL or ADMIN with 403', async () => {
      const res = await request(app).post('/api/v1/auth/register').send({
        name: 'Hacker',
        email: 'hacker@neerlink.in',
        password: 'Password123',
        role: 'OFFICIAL',
      });
      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    test('registers citizen, refreshes via httpOnly cookie, and logs out', async () => {
      const agent = request.agent(app);
      const regRes = await agent.post('/api/v1/auth/register').send({
        name: 'Test Resident',
        email: 'newresident@neerlink.in',
        password: 'Password123',
        role: 'CITIZEN',
      });
      expect(regRes.status).toBe(201);
      expect(regRes.body.data.accessToken).toBeTruthy();
      expect(regRes.headers['set-cookie'].some((c) => c.includes('neerlink_refresh'))).toBe(true);

      const refreshRes = await agent.post('/api/v1/auth/refresh');
      expect(refreshRes.status).toBe(200);
      expect(refreshRes.body.data.accessToken).toBeTruthy();

      const logoutRes = await agent.post('/api/v1/auth/logout');
      expect(logoutRes.status).toBe(200);

      const postLogoutRefresh = await agent.post('/api/v1/auth/refresh');
      expect(postLogoutRefresh.status).toBe(401);
    });

    test('registers supplier with spaced phone number, normalizes phone, and rejects duplicate/invalid registration', async () => {
      const supReg = await request(app).post('/api/v1/auth/register').send({
        name: 'deepikar',
        email: 'supplier.regtest@neerlink.in',
        password: 'Password123',
        phone: '93900 75457',
        role: 'SUPPLIER',
      });
      expect(supReg.status).toBe(201);
      expect(supReg.body.data.user.role).toBe('SUPPLIER');
      expect(supReg.body.data.user.phone).toBe('9390075457');
      expect(supReg.body.data.accessToken).toBeTruthy();

      // Duplicate email -> 409
      const dupRes = await request(app).post('/api/v1/auth/register').send({
        name: 'deepikar',
        email: 'supplier.regtest@neerlink.in',
        password: 'Password123',
        phone: '93900 75457',
        role: 'SUPPLIER',
      });
      expect(dupRes.status).toBe(409);
      expect(dupRes.body.message).toContain('already exists');

      // Invalid phone -> 400
      const badPhone = await request(app).post('/api/v1/auth/register').send({
        name: 'Bad Phone User',
        email: 'badphone@neerlink.in',
        password: 'Password123',
        phone: '123',
        role: 'CITIZEN',
      });
      expect(badPhone.status).toBe(400);
      expect(badPhone.body.message).toContain('10 to 15 digits');
    });

    test('allows CORS preflight and registration from Vercel production origin', async () => {
      const origin = 'https://neerlink-client.vercel.app';
      const optRes = await request(app)
        .options('/api/v1/auth/register')
        .set('Origin', origin)
        .set('Access-Control-Request-Method', 'POST')
        .set('Access-Control-Request-Headers', 'content-type');
      expect(optRes.status).toBe(204);
      expect(optRes.headers['access-control-allow-origin']).toBe(origin);
      expect(optRes.headers['access-control-allow-credentials']).toBe('true');

      const regRes = await request(app)
        .post('/api/v1/auth/register')
        .set('Origin', origin)
        .send({
          name: 'Vercel Resident',
          email: 'vercel.resident@neerlink.in',
          password: 'Password123',
          phone: '98801 12233',
          role: 'CITIZEN',
        });
      expect(regRes.status).toBe(201);
      expect(regRes.headers['access-control-allow-origin']).toBe(origin);
      expect(regRes.body.data.user.role).toBe('CITIZEN');
    });

    test('validates selectedRole on login for all 4 roles and blocks role mismatch with 403', async () => {
      const roleCases = [
        { email: 'citizen@neerlink.in', role: 'CITIZEN' },
        { email: 'supplier@neerlink.in', role: 'SUPPLIER' },
        { email: 'official@neerlink.in', role: 'OFFICIAL' },
        { email: 'admin@neerlink.in', role: 'ADMIN' },
      ];

      for (const tc of roleCases) {
        const okRes = await request(app).post('/api/v1/auth/login').send({
          email: tc.email,
          password: 'Demo@123',
          selectedRole: tc.role,
        });
        expect(okRes.status).toBe(200);
        expect(okRes.body.data.user.role).toBe(tc.role);
        expect(okRes.body.data.accessToken).toBeTruthy();
      }

      // Citizen credentials with Admin selected -> 403 and no token/cookie
      const mismatchRes = await request(app).post('/api/v1/auth/login').send({
        email: 'citizen@neerlink.in',
        password: 'Demo@123',
        selectedRole: 'ADMIN',
      });
      expect(mismatchRes.status).toBe(403);
      expect(mismatchRes.body.success).toBe(false);
      expect(mismatchRes.body.message).toContain('You selected Admin, but these credentials belong to a Citizen account');
      expect(mismatchRes.body.data).toBeNull();
      expect(mismatchRes.headers['set-cookie']).toBeUndefined();

      // Wrong password with valid role -> 401
      const wrongPwd = await request(app).post('/api/v1/auth/login').send({
        email: 'admin@neerlink.in',
        password: 'WrongPassword1',
        selectedRole: 'ADMIN',
      });
      expect(wrongPwd.status).toBe(401);
    });

    test('returns 401 on expired or missing token', async () => {
      const expiredToken = jwt.sign(
        { sub: '000000000000000000000000', role: 'CITIZEN' },
        process.env.JWT_ACCESS_SECRET,
        { expiresIn: '-10s' }
      );
      const res1 = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${expiredToken}`);
      expect(res1.status).toBe(401);

      const res2 = await request(app).get('/api/v1/orders/mine');
      expect(res2.status).toBe(401);
    });

    test('returns 429 after 5 failed logins in one minute', async () => {
      const testIp = '10.10.10.42';
      for (let i = 0; i < 5; i += 1) {
        const res = await request(app)
          .post('/api/v1/auth/login')
          .set('X-Forwarded-For', testIp)
          .send({
            email: 'ratelimit@neerlink.in',
            password: 'wrong',
          });
        expect(res.status).toBe(401);
      }
      const blocked = await request(app)
        .post('/api/v1/auth/login')
        .set('X-Forwarded-For', testIp)
        .send({
          email: 'ratelimit@neerlink.in',
          password: 'wrong',
        });
      expect(blocked.status).toBe(429);
    });

    test('enforces RBAC across Citizen, Supplier, Official, and Admin routes', async () => {
      // Citizen calling Supplier-only route -> 403
      const r1 = await request(app)
        .post('/api/v1/listings')
        .set('Authorization', `Bearer ${citizenToken}`)
        .send({ capacityLitres: 6000, price: 850 });
      expect(r1.status).toBe(403);

      // Citizen calling Official analytics -> 403
      const r2 = await request(app)
        .get('/api/v1/analytics/overview')
        .set('Authorization', `Bearer ${citizenToken}`);
      expect(r2.status).toBe(403);

      // Supplier calling Citizen-only booking -> 403
      const r3 = await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${supplierToken}`)
        .send({});
      expect(r3.status).toBe(403);

      // Official calling Admin-only audit logs -> 403
      const r4 = await request(app)
        .get('/api/v1/admin/audit-logs')
        .set('Authorization', `Bearer ${officialToken}`);
      expect(r4.status).toBe(403);

      // Admin accessing audit logs -> 200
      const r5 = await request(app)
        .get('/api/v1/admin/audit-logs')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(r5.status).toBe(200);
    });
  });

  describe('F2 & F3: Supplier Verification & Search Filters', () => {
    test('citizen search only returns VERIFIED suppliers in the requested zone', async () => {
      const res = await request(app).get(`/api/v1/suppliers?zone=${whitefieldZone._id}&sort=price_asc`);
      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThan(0);
      for (const s of res.body.data) {
        expect(s.status).toBe('VERIFIED');
      }
      const prices = res.body.data.map((s) => s.minListingPrice);
      expect(prices).toEqual([...prices].sort((a, b) => a - b));
    });

    test('official can verify a pending supplier and record audit log', async () => {
      const pending = await SupplierProfile.findOne({ status: 'PENDING' });
      const res = await request(app)
        .patch(`/api/v1/suppliers/${pending._id}/verify`)
        .set('Authorization', `Bearer ${officialToken}`)
        .send({ status: 'VERIFIED' });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('VERIFIED');

      const audit = await AuditLog.findOne({ targetId: pending._id, action: 'SUPPLIER_VERIFIED' });
      expect(audit).toBeTruthy();
    });
  });

  test('notification reads update only the current user and preserve the unread count', async () => {
    const citizen = await User.findOne({ email: 'citizen@neerlink.in' });
    const supplier = await User.findOne({ email: 'supplier@neerlink.in' });
    const [first, second, other] = await Notification.create([
      { user: citizen._id, message: 'First test notice' },
      { user: citizen._id, message: 'Second test notice' },
      { user: supplier._id, message: 'Supplier test notice' },
    ]);
    const inbox = '/api/v1/notifications';
    const auth = 'Bearer ' + citizenToken;
    const list = async () => (await request(app).get(inbox).set('Authorization', auth).expect(200)).body.data;
    const before = await list();
    expect(before.unreadCount).toBeGreaterThanOrEqual(2);
    expect(before.items.map(item => item._id)).not.toContain(other.id);
    const mark = id => request(app).patch(inbox + '/' + id + '/read').set('Authorization', auth);
    await mark(other.id).expect(403);
    await mark(first.id).expect(200);
    await mark(first.id).expect(200);
    expect((await list()).unreadCount).toBe(before.unreadCount - 1);
    await request(app).patch(inbox + '/read-all').set('Authorization', auth).expect(200);
    expect((await list()).unreadCount).toBe(0);
    expect((await Notification.findById(second.id)).isRead).toBe(true);
    expect((await Notification.findById(other.id)).isRead).toBe(false);
  });

  describe('F4: Booking Flow, Price Lock & Auto-Expiry', () => {
    test('locks booking price even if supplier raises listing price afterward, and completes workflow', async () => {
      const supplier = await SupplierProfile.findOne({ businessName: 'Cauvery Pure Tankers' });
      const listing = await TankerListing.findOne({ supplier: supplier._id, capacityLitres: 12000 });
      const originalPrice = listing.price;

      const bookRes = await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${citizenToken}`)
        .send({
          listingId: listing._id,
          zoneId: whitefieldZone._id,
          address: 'Tower B, Prestige Shantiniketan, Whitefield',
          slotDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
          slotTime: '10:00 AM - 12:00 PM',
        });

      expect(bookRes.status).toBe(201);
      const orderId = bookRes.body.data._id;
      expect(bookRes.body.data.lockedPrice).toBe(originalPrice);

      // Supplier increases listing price
      await request(app)
        .patch(`/api/v1/listings/${listing._id}`)
        .set('Authorization', `Bearer ${supplierToken}`)
        .send({ price: originalPrice + 500 });

      const fetchedOrder = await Order.findById(orderId);
      expect(fetchedOrder.lockedPrice).toBe(originalPrice);

      await request(app)
        .patch('/api/v1/orders/' + orderId + '/status')
        .set('Authorization', 'Bearer ' + supplierToken)
        .send({ status: 'DELIVERED' })
        .expect(400);
      expect((await Order.findById(orderId)).status).toBe('REQUESTED');

      // Supplier accepts -> on the way -> delivered
      for (const nextStatus of ['ACCEPTED', 'ON_THE_WAY', 'DELIVERED']) {
        const stRes = await request(app)
          .patch(`/api/v1/orders/${orderId}/status`)
          .set('Authorization', `Bearer ${supplierToken}`)
          .send({ status: nextStatus });
        expect(stRes.status).toBe(200);
        expect(stRes.body.data.status).toBe(nextStatus);
      }

      // Only the citizen can confirm a delivered order as completed
      await request(app)
        .patch(`/api/v1/orders/${orderId}/status`)
        .set('Authorization', `Bearer ${supplierToken}`)
        .send({ status: 'COMPLETED' })
        .expect(400);
      const supplierPay = await request(app)
        .patch(`/api/v1/orders/${orderId}/pay`)
        .set('Authorization', `Bearer ${supplierToken}`)
        .expect(200);
      expect(supplierPay.body.data.status).toBe('DELIVERED');
      expect(supplierPay.body.data.paymentStatus).toBe('PAID');

      const confirmRes = await request(app)
        .patch(`/api/v1/orders/${orderId}/status`)
        .set('Authorization', `Bearer ${citizenToken}`)
        .send({ status: 'COMPLETED' });
      expect(confirmRes.status).toBe(200);
      expect(confirmRes.body.data.status).toBe('COMPLETED');

      // Citizen rates once and complains once
      const revRes = await request(app)
        .post('/api/v1/reviews')
        .set('Authorization', `Bearer ${citizenToken}`)
        .send({
          orderId,
          serviceRating: 5,
          timeRating: 4,
          qualityRating: 5,
          comment: 'Great service!',
        });
      expect(revRes.status).toBe(201);

      const dupRevRes = await request(app)
        .post('/api/v1/reviews')
        .set('Authorization', `Bearer ${citizenToken}`)
        .send({
          orderId,
          serviceRating: 5,
          timeRating: 5,
          qualityRating: 5,
        });
      expect(dupRevRes.status).toBe(409);

      const compRes = await request(app)
        .post('/api/v1/complaints')
        .set('Authorization', `Bearer ${citizenToken}`)
        .send({
          orderId,
          category: 'LATE',
          description: 'Tanker arrived 45 minutes late at the gate.',
        });
      expect(compRes.status).toBe(201);
      await request(app)
        .post('/api/v1/complaints')
        .set('Authorization', 'Bearer ' + citizenToken)
        .send({ orderId, category: 'LATE', description: 'Duplicate submission for this delivery.' })
        .expect(409);
      expect(await Complaint.countDocuments({ order: orderId })).toBe(1);

      // Supplier cannot resolve complaint -> 403
      const supResolve = await request(app)
        .patch(`/api/v1/complaints/${compRes.body.data._id}`)
        .set('Authorization', `Bearer ${supplierToken}`)
        .send({ status: 'RESOLVED' });
      expect(supResolve.status).toBe(403);

      // Official resolves complaint -> 200
      const offResolve = await request(app)
        .patch(`/api/v1/complaints/${compRes.body.data._id}`)
        .set('Authorization', `Bearer ${officialToken}`)
        .send({ status: 'RESOLVED', resolutionNote: 'Supplier warned for delay.' });
      expect(offResolve.status).toBe(200);
      expect(offResolve.body.data.status).toBe('RESOLVED');
    });

    test('auto-expires REQUESTED orders older than 30 minutes via cron job helper', async () => {
      const order = await Order.findOne({ status: 'REQUESTED' });
      order.expiresAt = new Date(Date.now() - 60 * 1000);
      await order.save();

      await expirePendingOrders();
      const refreshed = await Order.findById(order._id);
      expect(refreshed.status).toBe('EXPIRED');
    });
  });

  describe('F5 & F6: Price Cap Re-evaluation & Quality Report Expiry', () => {
    test('updating zone price cap instantly re-evaluates listings in that zone', async () => {
      const res = await request(app)
        .put(`/api/v1/zones/${whitefieldZone._id}/price-caps`)
        .set('Authorization', `Bearer ${officialToken}`)
        .send({
          priceCaps: [
            { capacityLitres: 6000, maxPrice: 700 },
            { capacityLitres: 12000, maxPrice: 1200 },
            { capacityLitres: 15000, maxPrice: 1600 },
          ],
        });
      expect(res.status).toBe(200);
      expect(res.body.data.reevaluation.reevaluatedListings).toBeGreaterThan(0);

      const zone = await Zone.findById(whitefieldZone._id);
      expect(zone.priceCaps.find((c) => c.capacityLitres === 6000).maxPrice).toBe(700);
    });

    test('marks quality reports older than 30 days as expired', async () => {
      const supplier = await SupplierProfile.findOne({});
      const oldReport = await QualityReport.create({
        supplier: supplier._id,
        sourceType: 'Cauvery treated',
        testDate: new Date(Date.now() - 35 * 24 * 60 * 60 * 1000),
        fileUrl: '/uploads/old-test.pdf',
        isExpired: false,
      });

      await flagExpiredQualityReports();
      const updated = await QualityReport.findById(oldReport._id);
      expect(updated.isExpired).toBe(true);
    });
  });
});
