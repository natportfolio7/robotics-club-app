const express = require('express');
const { Pool } = require('pg');
const path = require('path');
const fs = require('fs');

const choices = {
  grade: ['ม.1', 'ม.2', 'ม.3', 'ม.4', 'ม.5'],
  role: ['สายเขียนโปรแกรม (Programmer)', 'สายฮาร์ดแวร์และโครงสร้าง (Hardware & Builder)', 'สายออกแบบและนำเสนอ (Designer & Presenter)'],
  roboticsExperience: ['ยังไม่มีประสบการณ์', 'เคยเรียนเบื้องต้น', 'เคยทำโครงงาน', 'เคยแข่งขัน'],
  practiceAvailability: ['พร้อมทุกครั้ง', 'พร้อมบางครั้ง', 'ต้องพูดคุยเพิ่มเติม'],
  guardianRelationship: ['บิดา', 'มารดา', 'ผู้ปกครองตามกฎหมาย', 'อื่น ๆ'],
  programmingTools: ['Scratch', 'Python', 'Arduino (C/C++)', 'micro:bit / MakeCode', 'LEGO SPIKE', 'MIT App Inventor', 'C / C++', 'Java', 'JavaScript', 'อื่น ๆ', 'ไม่เคยเขียนโปรแกรม']
};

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
  const keys = ['studentFirstName','studentLastName','studentPhone','grade','classRoom','guardianFirstName','guardianLastName','guardianPhone','guardianRelationship','role','roboticsExperience','practiceAvailability','signature'];
  if (keys.some(k => typeof d[k] !== 'string' || !d[k].trim())) return res.status(400).json({ message: 'กรุณากรอกข้อมูลให้ครบและลงชื่อผู้ปกครอง' });
  if (['studentFirstName','studentLastName','guardianFirstName','guardianLastName'].some(k => d[k].length > 100) || d.classRoom.length > 20) return res.status(400).json({ message: 'กรุณาตรวจสอบความยาวของข้อมูล' });
  if (['grade','role','roboticsExperience','practiceAvailability','guardianRelationship'].some(k => !choices[k].includes(d[k]))) return res.status(400).json({ message: 'กรุณาเลือกข้อมูลจากตัวเลือกที่กำหนด' });
  const tools = d.programmingTools;
  if (!Array.isArray(tools) || !tools.length || tools.length > choices.programmingTools.length || new Set(tools).size !== tools.length || tools.some(tool => !choices.programmingTools.includes(tool)) || (tools.includes('ไม่เคยเขียนโปรแกรม') && tools.length > 1)) return res.status(400).json({ message: 'กรุณาเลือกภาษาและเครื่องมือที่เคยใช้' });
  const validOther = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 100;
  if ((tools.includes('อื่น ๆ') && !validOther(d.programmingOther)) || (d.guardianRelationship === 'อื่น ๆ' && !validOther(d.relationshipOther))) return res.status(400).json({ message: 'กรุณาระบุรายละเอียดของตัวเลือกอื่น ๆ' });
  const phone = /^[0-9+() -]{8,20}$/;
  if (!phone.test(d.studentPhone) || !phone.test(d.guardianPhone)) return res.status(400).json({ message: 'กรุณาตรวจสอบหมายเลขโทรศัพท์' });
  if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(d.signature) || d.signature.length > 800000) return res.status(400).json({ message: 'กรุณาลงชื่อผู้ปกครองในช่องลายเซ็น' });
  try {
    const result = await pool.query(
      `INSERT INTO applications (student_first_name, student_last_name, student_phone, grade, guardian_first_name, guardian_last_name, guardian_phone, role, guardian_signature_data_url, class_room, guardian_relationship, relationship_other, robotics_experience, practice_availability, programming_tools, programming_other)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING id, submitted_at`,
      [d.studentFirstName.trim(), d.studentLastName.trim(), d.studentPhone.trim(), d.grade, d.guardianFirstName.trim(), d.guardianLastName.trim(), d.guardianPhone.trim(), d.role, d.signature, d.classRoom.trim(), d.guardianRelationship, d.guardianRelationship === 'อื่น ๆ' ? d.relationshipOther.trim() : null, d.roboticsExperience, d.practiceAvailability, tools, tools.includes('อื่น ๆ') ? d.programmingOther.trim() : null]
    );
    res.status(201).json({ ok: true, id: result.rows[0].id, submittedAt: result.rows[0].submitted_at });
  } catch (error) {
    console.error('Application insert failed:', error.message);
    res.status(500).json({ message: 'บันทึกใบสมัครไม่สำเร็จ กรุณาลองใหม่อีกครั้ง' });
  }
});

const port = process.env.PORT || 3000;
async function start() {
  if (pool) {
    try {
      await pool.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
    } catch (error) {
      console.error('Database schema update failed:', error.message);
      await pool.end();
      process.exitCode = 1;
      return;
    }
  }
  app.listen(port, () => console.log(`HRN Robotics form listening on port ${port}`));
}
start();
