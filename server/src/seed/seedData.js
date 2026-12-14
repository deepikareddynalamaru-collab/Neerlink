const {
  User,
  Zone,
  SupplierProfile,
  TankerListing,
  Order,
  QualityReport,
  Review,
  Complaint,
  Notification,
  AuditLog,
} = require('../models');
const { evaluateListingAcrossZones } = require('../utils/priceUtils');
const { ensureSamplePdfs } = require('./samplePdfs');

const BANGALORE_ZONES = [
  {
    name: 'Whitefield',
    ward: 'Ward 84 - Hagadur',
    coordinates: [77.7499, 12.9698],
    radiusKm: 5.5,
    priceCaps: [
      { capacityLitres: 6000, maxPrice: 900 },
      { capacityLitres: 12000, maxPrice: 1500 },
      { capacityLitres: 15000, maxPrice: 1850 },
    ],
  },
  {
    name: 'Bellandur',
    ward: 'Ward 150 - Bellandur',
    coordinates: [77.6762, 12.926],
    radiusKm: 4.5,
    priceCaps: [
      { capacityLitres: 6000, maxPrice: 900 },
      { capacityLitres: 12000, maxPrice: 1550 },
      { capacityLitres: 15000, maxPrice: 1900 },
    ],
  },
  {
    name: 'HSR Layout',
    ward: 'Ward 174 - HSR Layout',
    coordinates: [77.6412, 12.9116],
    radiusKm: 4.0,
    priceCaps: [
      { capacityLitres: 6000, maxPrice: 850 },
      { capacityLitres: 12000, maxPrice: 1450 },
      { capacityLitres: 15000, maxPrice: 1800 },
    ],
  },
  {
    name: 'Yelahanka',
    ward: 'Ward 4 - Yelahanka Satellite Town',
    coordinates: [77.5963, 13.1007],
    radiusKm: 6.0,
    priceCaps: [
      { capacityLitres: 6000, maxPrice: 800 },
      { capacityLitres: 12000, maxPrice: 1400 },
      { capacityLitres: 15000, maxPrice: 1750 },
    ],
  },
  {
    name: 'Electronic City',
    ward: 'Ward 192 - Begur / E-City',
    coordinates: [77.677, 12.8452],
    radiusKm: 6.0,
    priceCaps: [
      { capacityLitres: 6000, maxPrice: 850 },
      { capacityLitres: 12000, maxPrice: 1450 },
      { capacityLitres: 15000, maxPrice: 1800 },
    ],
  },
  {
    name: 'Jayanagar',
    ward: 'Ward 169 - Byrasandra',
    coordinates: [77.5838, 12.9308],
    radiusKm: 3.5,
    priceCaps: [
      { capacityLitres: 6000, maxPrice: 800 },
      { capacityLitres: 12000, maxPrice: 1350 },
      { capacityLitres: 15000, maxPrice: 1700 },
    ],
  },
  {
    name: 'Hebbal',
    ward: 'Ward 21 - Hebbal',
    coordinates: [77.597, 13.0354],
    radiusKm: 4.5,
    priceCaps: [
      { capacityLitres: 6000, maxPrice: 850 },
      { capacityLitres: 12000, maxPrice: 1450 },
      { capacityLitres: 15000, maxPrice: 1800 },
    ],
  },
  {
    name: 'KR Puram',
    ward: 'Ward 52 - KR Puram',
    coordinates: [77.6959, 13.0012],
    radiusKm: 5.0,
    priceCaps: [
      { capacityLitres: 6000, maxPrice: 850 },
      { capacityLitres: 12000, maxPrice: 1500 },
      { capacityLitres: 15000, maxPrice: 1850 },
    ],
  },
];

async function seedDatabase({ clearExisting = true } = {}) {
  ensureSamplePdfs();

  if (clearExisting) {
    await Promise.all([
      AuditLog.deleteMany({}),
      Notification.deleteMany({}),
      Complaint.deleteMany({}),
      Review.deleteMany({}),
      QualityReport.deleteMany({}),
      Order.deleteMany({}),
      TankerListing.deleteMany({}),
      SupplierProfile.deleteMany({}),
      Zone.deleteMany({}),
      User.deleteMany({}),
    ]);
  }

  const passwordHash = await User.hashPassword('Demo@123');

  // 1. Zones (8 Bangalore zones)
  const zones = await Zone.insertMany(
    BANGALORE_ZONES.map((z) => ({
      name: z.name,
      ward: z.ward,
      center: { type: 'Point', coordinates: z.coordinates },
      radiusKm: z.radiusKm,
      priceCaps: z.priceCaps,
    }))
  );
  const zoneByName = Object.fromEntries(zones.map((z) => [z.name, z]));

  // 2. Users: 1 Admin, 2 Officials, 10 Suppliers, 20 Citizens
  const admin = await User.create({
    name: 'Ananya Rao (Platform Admin)',
    email: 'admin@neerlink.in',
    passwordHash,
    role: 'ADMIN',
    phone: '9845000001',
  });

  const officials = await User.insertMany([
    {
      name: 'Rajeshwari Kulkarni (BWSSB Ward Officer)',
      email: 'official@neerlink.in',
      passwordHash,
      role: 'OFFICIAL',
      phone: '9845000002',
    },
    {
      name: 'Suresh Gowda (BWSSB East Inspector)',
      email: 'official2@neerlink.in',
      passwordHash,
      role: 'OFFICIAL',
      phone: '9845000003',
    },
  ]);

  const supplierSpecs = [
    {
      name: 'Karthik Reddy',
      email: 'supplier@neerlink.in',
      phone: '9880111001',
      businessName: 'Cauvery Pure Tankers',
      vehicleNumber: 'KA-01-MN-4421',
      status: 'VERIFIED',
      zoneNames: ['Whitefield', 'KR Puram', 'Bellandur'],
      coordinates: [77.742, 12.968],
      violationCount: 0,
      isFlaggedForReview: false,
      listings: [
        { capacityLitres: 6000, price: 850, etaMinutes: 35, description: 'Food-grade stainless steel tanker' },
        { capacityLitres: 12000, price: 1400, etaMinutes: 40, description: 'Fast apartment bulk delivery' },
      ],
    },
    {
      name: 'Manjunath N',
      email: 'supplier2@neerlink.in',
      phone: '9880111002',
      businessName: 'Varthur Peak Waters',
      vehicleNumber: 'KA-53-AB-9902',
      status: 'VERIFIED',
      zoneNames: ['Whitefield', 'Bellandur'],
      coordinates: [77.756, 12.961],
      violationCount: 3,
      isFlaggedForReview: true,
      listings: [
        { capacityLitres: 6000, price: 1250, etaMinutes: 50, description: 'Express summer supply' },
        { capacityLitres: 12000, price: 2150, etaMinutes: 55, description: 'High-pressure pump included' },
      ],
    },
    {
      name: 'Venkatesh Murthy',
      email: 'supplier3@neerlink.in',
      phone: '9880111003',
      businessName: 'Nandi Hydro Logistics',
      vehicleNumber: 'KA-05-CD-3104',
      status: 'VERIFIED',
      zoneNames: ['HSR Layout', 'Bellandur', 'Jayanagar'],
      coordinates: [77.645, 12.915],
      violationCount: 0,
      isFlaggedForReview: false,
      listings: [
        { capacityLitres: 6000, price: 820, etaMinutes: 30, description: 'Treated water for societies' },
        { capacityLitres: 12000, price: 1450, etaMinutes: 35, description: 'GPS-tracked 12kL tanker' },
      ],
    },
    {
      name: 'Prakash Shetty',
      email: 'supplier4@neerlink.in',
      phone: '9880111004',
      businessName: 'Deccan Aqua Fleet',
      vehicleNumber: 'KA-03-EF-7712',
      status: 'VERIFIED',
      zoneNames: ['Whitefield', 'HSR Layout'],
      coordinates: [77.731, 12.974],
      violationCount: 1,
      isFlaggedForReview: false,
      listings: [
        { capacityLitres: 6000, price: 960, etaMinutes: 45, description: '24/7 borewell & treated supply' },
        { capacityLitres: 12000, price: 1600, etaMinutes: 45, description: 'Includes 50m hose pipe' },
      ],
    },
    {
      name: 'Imran Khan',
      email: 'supplier5@neerlink.in',
      phone: '9880111005',
      businessName: 'Yelahanka Green Tankers',
      vehicleNumber: 'KA-50-GH-2188',
      status: 'VERIFIED',
      zoneNames: ['Yelahanka', 'Hebbal'],
      coordinates: [77.598, 13.095],
      violationCount: 0,
      isFlaggedForReview: false,
      listings: [
        { capacityLitres: 6000, price: 780, etaMinutes: 30, description: 'RO-tested domestic water' },
        { capacityLitres: 12000, price: 1350, etaMinutes: 40, description: 'Apartment & villa supply' },
      ],
    },
    {
      name: 'Ramesh Babu',
      email: 'supplier6@neerlink.in',
      phone: '9880111006',
      businessName: 'E-City Reliable Waters',
      vehicleNumber: 'KA-51-JK-5520',
      status: 'VERIFIED',
      zoneNames: ['Electronic City', 'HSR Layout'],
      coordinates: [77.674, 12.849],
      violationCount: 0,
      isFlaggedForReview: false,
      listings: [
        { capacityLitres: 6000, price: 850, etaMinutes: 35, description: 'Prompt IT corridor delivery' },
        { capacityLitres: 12000, price: 1450, etaMinutes: 45, description: 'Clean tank, sealed valve' },
      ],
    },
    {
      name: 'Shankarappa K',
      email: 'supplier7@neerlink.in',
      phone: '9880111007',
      businessName: 'South Bengaluru Tankers',
      vehicleNumber: 'KA-05-LM-8841',
      status: 'VERIFIED',
      zoneNames: ['Jayanagar', 'Electronic City'],
      coordinates: [77.586, 12.928],
      violationCount: 0,
      isFlaggedForReview: false,
      listings: [
        { capacityLitres: 6000, price: 790, etaMinutes: 25, description: 'Same-hour delivery' },
        { capacityLitres: 15000, price: 1690, etaMinutes: 45, description: 'Large commercial & apartment tank' },
      ],
    },
    {
      name: 'Deepak Nair',
      email: 'supplier8@neerlink.in',
      phone: '9880111008',
      businessName: 'Hebbal Lakeview Supply',
      vehicleNumber: 'KA-04-NP-6132',
      status: 'VERIFIED',
      zoneNames: ['Hebbal', 'KR Puram', 'Yelahanka'],
      coordinates: [77.603, 13.032],
      violationCount: 2,
      isFlaggedForReview: false,
      listings: [
        { capacityLitres: 6000, price: 900, etaMinutes: 40, description: 'Borewell & tertiary water' },
        { capacityLitres: 12000, price: 1580, etaMinutes: 50, description: 'Bulk delivery' },
      ],
    },
    {
      name: 'Naveen Kumar',
      email: 'supplier9@neerlink.in',
      phone: '9880111009',
      businessName: 'KR Puram Metro Waters',
      vehicleNumber: 'KA-53-QR-1209',
      status: 'PENDING',
      zoneNames: ['KR Puram', 'Whitefield'],
      coordinates: [77.699, 13.005],
      violationCount: 0,
      isFlaggedForReview: false,
      listings: [
        { capacityLitres: 12000, price: 1450, etaMinutes: 45, description: 'Awaiting BWSSB approval' },
      ],
    },
    {
      name: 'Harish Gowda',
      email: 'supplier10@neerlink.in',
      phone: '9880111010',
      businessName: 'Apex Borewell Tankers',
      vehicleNumber: 'KA-01-ST-9988',
      status: 'SUSPENDED',
      suspensionReason: 'Repeated overcharging above BWSSB cap during peak summer',
      zoneNames: ['Bellandur', 'Whitefield'],
      coordinates: [77.681, 12.931],
      violationCount: 4,
      isFlaggedForReview: true,
      listings: [
        { capacityLitres: 12000, price: 2400, etaMinutes: 60, description: 'Suspended listing' },
      ],
    },
  ];

  const supplierProfiles = [];
  const allListings = [];

  for (const spec of supplierSpecs) {
    const user = await User.create({
      name: spec.name,
      email: spec.email,
      passwordHash,
      role: 'SUPPLIER',
      phone: spec.phone,
    });

    const specZones = spec.zoneNames.map((n) => zoneByName[n]);
    const profile = await SupplierProfile.create({
      user: user._id,
      businessName: spec.businessName,
      vehicleNumber: spec.vehicleNumber,
      phone: spec.phone,
      zones: specZones.map((z) => z._id),
      documents: [
        { name: 'BBMP_Trade_License.pdf', url: '/uploads/sample-license.pdf', mimeType: 'application/pdf' },
        { name: 'Vehicle_RC_Fitness.pdf', url: '/uploads/sample-rc.pdf', mimeType: 'application/pdf' },
      ],
      status: spec.status,
      suspensionReason: spec.suspensionReason || '',
      violationCount: spec.violationCount,
      isFlaggedForReview: spec.isFlaggedForReview,
      location: { type: 'Point', coordinates: spec.coordinates },
    });

    for (const lSpec of spec.listings) {
      const evalRes = evaluateListingAcrossZones(lSpec, specZones);
      const listing = await TankerListing.create({
        supplier: profile._id,
        capacityLitres: lSpec.capacityLitres,
        price: lSpec.price,
        etaMinutes: lSpec.etaMinutes,
        description: lSpec.description,
        isAvailable: spec.status !== 'SUSPENDED',
        isAboveCap: evalRes.isAboveCap,
        worstPriceBadge: evalRes.worstPriceBadge,
      });
      allListings.push({ listing, profile, specZones });
    }

    supplierProfiles.push({ profile, user, specZones });
  }

  // 20 Citizens
  const citizenNames = [
    'Aarav Sharma',
    'Divya Menon',
    'Rohan Deshmukh',
    'Sneha Iyer',
    'Vikram Hegde',
    'Pooja Nair',
    'Aditya Verma',
    'Meera Krishnan',
    'Siddharth Joshi',
    'Kavya Bhat',
    'Nikhil Patil',
    'Anjali Gupta',
    'Pranav Kulkarni',
    'Ritu Agarwal',
    'Varun Rao',
    'Shruti Kamath',
    'Kiran Murthy',
    'Neha Choudhary',
    'Arjun Shetty',
    'Swati Deshpande',
  ];

  const citizens = await User.insertMany(
    citizenNames.map((name, idx) => ({
      name,
      email: idx === 0 ? 'citizen@neerlink.in' : `citizen${idx + 1}@neerlink.in`,
      passwordHash,
      role: 'CITIZEN',
      phone: `9900200${String(idx + 1).padStart(3, '0')}`,
    }))
  );

  // 3+ Quality Reports (including fresh and expired >30 days)
  const daysAgo = (d) => new Date(Date.now() - d * 24 * 60 * 60 * 1000);
  await QualityReport.insertMany([
    {
      supplier: supplierProfiles[0].profile._id,
      sourceType: 'Cauvery treated',
      testDate: daysAgo(5),
      fileUrl: '/uploads/cauvery-quality-report.pdf',
      fileName: 'cauvery-lab-report.pdf',
      labName: 'Bengaluru NABL Water Testing Lab',
      tdsLevel: 185,
      phLevel: 7.2,
      isExpired: false,
    },
    {
      supplier: supplierProfiles[2].profile._id,
      sourceType: 'Cauvery treated',
      testDate: daysAgo(12),
      fileUrl: '/uploads/nandi-quality-report.pdf',
      fileName: 'nandi-water-test.pdf',
      labName: 'AquaCheck Labs Bangalore',
      tdsLevel: 210,
      phLevel: 7.4,
      isExpired: false,
    },
    {
      supplier: supplierProfiles[4].profile._id,
      sourceType: 'Borewell',
      testDate: daysAgo(8),
      fileUrl: '/uploads/yelahanka-ro-report.pdf',
      fileName: 'yelahanka-borewell-test.pdf',
      labName: 'Karnataka State Water Lab',
      tdsLevel: 340,
      phLevel: 7.1,
      isExpired: false,
    },
    {
      supplier: supplierProfiles[1].profile._id,
      sourceType: 'Borewell',
      testDate: daysAgo(45),
      fileUrl: '/uploads/varthur-old-report.pdf',
      fileName: 'varthur-expired-report.pdf',
      labName: 'East Zone Labs',
      tdsLevel: 620,
      phLevel: 7.8,
      isExpired: true,
      reminderSent: true,
    },
  ]);

  // 64 Orders across statuses & past 10 days
  const verifiedPairs = allListings.filter((x) => x.profile.status === 'VERIFIED');
  const orderStatusesPool = [
    'COMPLETED',
    'COMPLETED',
    'COMPLETED',
    'COMPLETED',
    'DELIVERED',
    'ON_THE_WAY',
    'ACCEPTED',
    'REQUESTED',
    'CANCELLED',
    'REJECTED',
    'EXPIRED',
  ];

  const createdOrders = [];
  for (let i = 0; i < 64; i += 1) {
    const pair = verifiedPairs[i % verifiedPairs.length];
    const zone = pair.specZones[i % pair.specZones.length];
    const citizen = citizens[i % citizens.length];
    const status = orderStatusesPool[i % orderStatusesPool.length];
    const createdAt = daysAgo(i % 10);
    const jitterLng = ((i % 7) - 3) * 0.004;
    const jitterLat = ((i % 5) - 2) * 0.004;

    const evalRes = evaluateListingAcrossZones(pair.listing, [zone]);
    const capItem = evalRes.zoneEvaluations[0];

    const order = await Order.create({
      orderCode: `NL-${1001 + i}`,
      citizen: citizen._id,
      supplier: pair.profile._id,
      listing: pair.listing._id,
      zone: zone._id,
      capacityLitres: pair.listing.capacityLitres,
      lockedPrice: pair.listing.price,
      zoneCapAtBooking: capItem?.maxPrice ?? null,
      priceBadgeAtBooking: capItem?.badge ?? 'GREEN',
      address: `Flat ${101 + i}, Prestige Residency, ${zone.name}, Bengaluru`,
      location: {
        type: 'Point',
        coordinates: [zone.center.coordinates[0] + jitterLng, zone.center.coordinates[1] + jitterLat],
      },
      slotDate: createdAt.toISOString().slice(0, 10),
      slotTime: i % 2 === 0 ? '09:00 AM - 11:00 AM' : '04:00 PM - 06:00 PM',
      notes: 'Call security gate on arrival',
      status,
      paymentStatus: status === 'COMPLETED' ? 'PAID' : 'PENDING',
      expiresAt: new Date(createdAt.getTime() + 30 * 60 * 1000),
      createdAt,
      updatedAt: createdAt,
      statusHistory: [
        {
          status: 'REQUESTED',
          note: 'Booking requested by citizen',
          updatedBy: citizen._id,
          timestamp: createdAt,
        },
        ...(status !== 'REQUESTED'
          ? [
              {
                status,
                note: `Order transitioned to ${status}`,
                timestamp: new Date(createdAt.getTime() + 20 * 60 * 1000),
              },
            ]
          : []),
      ],
    });
    createdOrders.push(order);
  }

  // 15+ Reviews on COMPLETED orders & update supplier ratings
  const completedOrders = createdOrders.filter((o) => o.status === 'COMPLETED');
  const reviewComments = [
    'Prompt delivery and clean tanker.',
    'Water quality was good, driver was polite.',
    'Arrived on time and billed exact locked price.',
    'Slightly delayed by traffic, otherwise decent.',
    'Very transparent pricing, will book again.',
  ];

  for (let i = 0; i < Math.min(18, completedOrders.length); i += 1) {
    const order = completedOrders[i];
    const isFlaggedSupplier =
      order.supplier.toString() === supplierProfiles[1].profile._id.toString();

    await Review.create({
      order: order._id,
      citizen: order.citizen,
      supplier: order.supplier,
      serviceRating: isFlaggedSupplier ? 2 : 4 + (i % 2),
      timeRating: isFlaggedSupplier ? 3 : 4 + ((i + 1) % 2),
      qualityRating: isFlaggedSupplier ? 2 : 5 - (i % 2),
      comment: reviewComments[i % reviewComments.length],
    });
  }

  for (const { profile } of supplierProfiles) {
    const stats = await Review.aggregate([
      { $match: { supplier: profile._id } },
      {
        $group: {
          _id: '$supplier',
          totalReviews: { $sum: 1 },
          avgService: { $avg: '$serviceRating' },
          avgTime: { $avg: '$timeRating' },
          avgQuality: { $avg: '$qualityRating' },
        },
      },
    ]);
    if (stats.length > 0) {
      const s = stats[0];
      await SupplierProfile.findByIdAndUpdate(profile._id, {
        totalReviews: s.totalReviews,
        avgServiceRating: Number(s.avgService.toFixed(2)),
        avgTimeRating: Number(s.avgTime.toFixed(2)),
        avgQualityRating: Number(s.avgQuality.toFixed(2)),
        avgRating: Number(((s.avgService + s.avgTime + s.avgQuality) / 3).toFixed(2)),
      });
    }
  }

  // 8 Complaints across categories and statuses
  const complaintSpecs = [
    { category: 'OVERCHARGED', status: 'OPEN', desc: 'Charged ₹2150 for 12000L in Whitefield above ₹1500 BWSSB cap.' },
    { category: 'LATE', status: 'IN_REVIEW', desc: 'Tanker arrived 2 hours past the booked morning slot.' },
    { category: 'QUALITY', status: 'OPEN', desc: 'Water appeared slightly turbid and had high TDS.' },
    { category: 'NO_SHOW', status: 'RESOLVED', desc: 'Driver cancelled last minute without prior notice.' },
    { category: 'OVERCHARGED', status: 'IN_REVIEW', desc: 'Demanded extra ₹300 for hose pipe on delivery.' },
    { category: 'QUALITY', status: 'RESOLVED', desc: 'Smell noticed in borewell supply; official inspected.' },
    { category: 'LATE', status: 'REJECTED', desc: 'Delayed due to heavy ORR traffic jam.' },
    { category: 'OVERCHARGED', status: 'OPEN', desc: 'Listed price far above official zone limit.' },
  ];

  for (let i = 0; i < complaintSpecs.length; i += 1) {
    const order = completedOrders[i];
    const spec = complaintSpecs[i];
    await Complaint.create({
      order: order._id,
      citizen: order.citizen,
      supplier: order.supplier,
      zone: order.zone,
      category: spec.category,
      description: spec.desc,
      status: spec.status,
      resolvedBy: ['RESOLVED', 'REJECTED'].includes(spec.status) ? officials[0]._id : null,
      resolutionNote:
        spec.status === 'RESOLVED'
          ? 'Penalty warning issued and citizen refunded excess amount.'
          : spec.status === 'REJECTED'
          ? 'Traffic delay verified via GPS logs.'
          : '',
      comments: [
        {
          author: officials[0]._id,
          authorName: officials[0].name,
          role: 'OFFICIAL',
          message: 'Logged with BWSSB ward monitoring desk.',
        },
      ],
    });
  }

  // Sample notifications & audit logs
  await Notification.insertMany([
    {
      user: citizens[0]._id,
      type: 'ORDER_UPDATE',
      message: 'Welcome to NeerLink! Compare verified Bangalore water tankers against BWSSB price caps.',
      isRead: false,
    },
    {
      user: supplierProfiles[0].user._id,
      type: 'VERIFICATION',
      message: 'Your supplier profile "Cauvery Pure Tankers" is VERIFIED.',
      isRead: false,
    },
    {
      user: supplierProfiles[1].user._id,
      type: 'PRICE_WARNING',
      message: 'Warning: Your listings exceed Whitefield & Bellandur caps (3 violations). Flagged for official review.',
      isRead: false,
    },
    {
      user: officials[0]._id,
      type: 'VERIFICATION',
      message: '1 new supplier ("KR Puram Metro Waters") is waiting in the verification queue.',
      isRead: false,
    },
  ]);

  await AuditLog.insertMany([
    {
      actor: officials[0]._id,
      action: 'SUPPLIER_VERIFIED',
      target: 'SupplierProfile',
      targetId: supplierProfiles[0].profile._id,
      meta: { businessName: 'Cauvery Pure Tankers' },
    },
    {
      actor: officials[0]._id,
      action: 'SUPPLIER_SUSPENDED',
      target: 'SupplierProfile',
      targetId: supplierProfiles[9].profile._id,
      meta: {
        businessName: 'Apex Borewell Tankers',
        reason: 'Repeated overcharging above BWSSB cap during peak summer',
      },
    },
    {
      actor: admin._id,
      action: 'PRICE_CAP_UPDATED',
      target: 'Zone',
      targetId: zoneByName.Whitefield._id,
      meta: { zoneName: 'Whitefield', cap12k: 1500 },
    },
  ]);

  return {
    zones: zones.length,
    users: await User.countDocuments(),
    suppliers: supplierProfiles.length,
    orders: createdOrders.length,
  };
}

module.exports = { seedDatabase };
