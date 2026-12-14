const fs = require('fs');
const path = require('path');

function buildSimplePdf(title, lines) {
  const escapePdfText = (str) =>
    String(str).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

  const textOps = [
    'BT',
    '/F1 18 Tf',
    '50 750 Td',
    `(${escapePdfText(title)}) Tj`,
    '/F1 11 Tf',
    '0 -28 Td',
    ...lines.flatMap((line) => [`(${escapePdfText(line)}) Tj`, '0 -18 Td']),
    'ET',
  ].join('\n');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(textOps, 'utf8')} >>\nstream\n${textOps}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }

  const xrefStart = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}

const SAMPLE_PDF_SPECS = [
  {
    filename: 'sample-license.pdf',
    title: 'BBMP / BWSSB Water Tanker Trade License',
    lines: [
      'NeerLink Verified Supplier Document (Seed Sample)',
      'License Status: Active & Valid for Bengaluru Municipal Limits',
      'Issuing Authority: Bruhat Bengaluru Mahanagara Palike (BBMP)',
      'Compliance: Permitted for Potable & Domestic Tanker Transport',
    ],
  },
  {
    filename: 'sample-rc.pdf',
    title: 'Vehicle Registration & Fitness Certificate (RC)',
    lines: [
      'NeerLink Fleet Compliance Record (Seed Sample)',
      'Vehicle Class: Heavy Goods Vehicle - Stainless Steel Water Tanker',
      'Pollution & Fitness Check: Passed (Karnataka RTO)',
      'Sanitation Inspection: Food-Grade Inner Coating Verified',
    ],
  },
  {
    filename: 'cauvery-quality-report.pdf',
    title: 'NABL Water Quality Analysis Report — Cauvery Treated',
    lines: [
      'Supplier: Cauvery Pure Tankers',
      'Lab: Bengaluru NABL Water Testing Lab',
      'Source Type: Cauvery Treated | TDS: 185 ppm | pH: 7.2',
      'Microbiological Check: Coliform Absent | Result: SAFE FOR USE',
    ],
  },
  {
    filename: 'nandi-quality-report.pdf',
    title: 'NABL Water Quality Analysis Report — Cauvery Treated',
    lines: [
      'Supplier: Nandi Hydro Logistics',
      'Lab: AquaCheck Labs Bangalore',
      'Source Type: Cauvery Treated | TDS: 210 ppm | pH: 7.4',
      'Microbiological Check: Coliform Absent | Result: SAFE FOR USE',
    ],
  },
  {
    filename: 'yelahanka-ro-report.pdf',
    title: 'Water Quality Analysis Report — Borewell (RO Filtered)',
    lines: [
      'Supplier: Yelahanka Green Tankers',
      'Lab: Karnataka State Water Lab',
      'Source Type: Borewell | TDS: 340 ppm | pH: 7.1',
      'Hardness & Turbidity: Within BIS 10500 Acceptable Limits',
    ],
  },
  {
    filename: 'varthur-old-report.pdf',
    title: 'Water Quality Analysis Report — Expired (>30 Days)',
    lines: [
      'Supplier: Varthur Peak Waters',
      'Lab: East Zone Labs',
      'Source Type: Borewell | TDS: 620 ppm | pH: 7.8',
      'Status: EXPIRED REPORT (Older than 30 days - renewal required)',
    ],
  },
];

function ensureSamplePdfs() {
  const uploadDir = path.resolve(__dirname, '../../uploads');
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
  for (const spec of SAMPLE_PDF_SPECS) {
    const filePath = path.join(uploadDir, spec.filename);
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, buildSimplePdf(spec.title, spec.lines));
    }
  }
  return SAMPLE_PDF_SPECS.map((s) => s.filename);
}

module.exports = { ensureSamplePdfs, buildSimplePdf };
