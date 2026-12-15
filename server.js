const express = require('express');
const { Pool } = require('pg');
const path = require('path');

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.PGSSL === 'disable' ? false : { rejectUnauthorized: false } })
  : null;

app.get('/api/health', async (_req, res) => {
  if (!pool) return res.status(503).json({ ok: false, message: 'DATABASE_URL is not configured' });
  try { await pool.query('SELECT 1'); res.json({ ok: true }); }
  catch { res.status(503).json({ ok: false, message: 'Database is temporarily unavailable' }); }
});

app.post('/api/applications', async (req, res) => {
  if (!pool) return res.status(503).json({ message: 'ระบบรับสมัครยังไม่ได้เชื่อมต่อฐานข้อมูล กรุณาติดต่อโรงเรียน' });
  const d = req.body || {};
  const keys = ['studentFirstName','studentLastName','studentPhone','grade','guardianFirstName','guardianLastName','guardianPhone','role','signature'];
  if (keys.some(k => typeof d[k] !== 'string' || !d[k].trim())) return res.status(400).json({ message: 'กรุณากรอกข้อมูลให้ครบและลงชื่อผู้ปกครอง' });
  const phone = /^[0-9+() -]{8,20}$/;
  if (!phone.test(d.studentPhone) || !phone.test(d.guardianPhone)) return res.status(400).json({ message: 'กรุณาตรวจสอบหมายเลขโทรศัพท์' });
  if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(d.signature) || d.signature.length > 800000) return res.status(400).json({ message: 'กรุณาลงชื่อผู้ปกครองในช่องลายเซ็น' });
  try {
    const result = await pool.query(
      `INSERT INTO applications (student_first_name, student_last_name, student_phone, grade, guardian_first_name, guardian_last_name, guardian_phone, role, guardian_signature_data_url)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id, submitted_at`,
      [d.studentFirstName.trim(), d.studentLastName.trim(), d.studentPhone.trim(), d.grade.trim(), d.guardianFirstName.trim(), d.guardianLastName.trim(), d.guardianPhone.trim(), d.role.trim(), d.signature]
    );
    res.status(201).json({ ok: true, id: result.rows[0].id, submittedAt: result.rows[0].submitted_at });
  } catch (error) {
    console.error('Application insert failed:', error.message);
    res.status(500).json({ message: 'บันทึกใบสมัครไม่สำเร็จ กรุณาลองใหม่อีกครั้ง' });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`HRN Robotics form listening on port ${port}`));
