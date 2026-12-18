const form = document.querySelector('#application-form');
const canvas = document.querySelector('#signature-pad');
const hint = document.querySelector('#sign-hint');
const status = document.querySelector('#status-message');
const printButton = document.querySelector('#print-button');
const ctx = canvas.getContext('2d');
let drawing = false;
let hasSignature = false;
let saved = false;

const toolChoices = [...form.querySelectorAll('[name="programmingTools"]')];
const toolOther = form.elements.programmingOther;
const relationship = form.elements.guardianRelationship;
const relationshipOther = form.elements.relationshipOther;

function updateChoiceFields() {
  const tools = toolChoices.filter(choice => choice.checked).map(choice => choice.value);
  const needsToolOther = tools.includes('อื่น ๆ');
  const needsRelationshipOther = relationship.value === 'อื่น ๆ';
  document.querySelector('#programming-other-label').hidden = !needsToolOther;
  document.querySelector('#relationship-other-label').hidden = !needsRelationshipOther;
  toolOther.required = needsToolOther;
  relationshipOther.required = needsRelationshipOther;
  if (!needsToolOther) toolOther.value = '';
  if (!needsRelationshipOther) relationshipOther.value = '';
  toolChoices[0].setCustomValidity(tools.length ? '' : 'กรุณาเลือกภาษาและเครื่องมืออย่างน้อย 1 ข้อ');
}
toolChoices.forEach(choice => choice.addEventListener('change', () => {
  if (choice.checked) {
    toolChoices.forEach(other => {
      if (other !== choice && (choice.value === 'ไม่เคยเขียนโปรแกรม' || other.value === 'ไม่เคยเขียนโปรแกรม')) other.checked = false;
    });
  }
  updateChoiceFields();
}));
relationship.addEventListener('change', updateChoiceFields);
updateChoiceFields();

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const previous = hasSignature ? canvas.toDataURL() : null;
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#173d5d';
  if (previous) {
    const image = new Image();
    image.onload = () => ctx.drawImage(image, 0, 0, rect.width, rect.height);
    image.src = previous;
  }
}
function point(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}
canvas.addEventListener('pointerdown', event => {
  drawing = true;
  if (saved) { saved = false; printButton.disabled = true; }
  canvas.setPointerCapture(event.pointerId);
  const p = point(event);
  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + 0.1, p.y + 0.1); ctx.stroke();
  hasSignature = true; hint.hidden = true;
});
canvas.addEventListener('pointermove', event => {
  if (!drawing) return;
  const p = point(event); ctx.lineTo(p.x, p.y); ctx.stroke();
});
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(name => canvas.addEventListener(name, () => { drawing = false; }));
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

document.querySelector('#clear-signature').addEventListener('click', () => {
  ctx.clearRect(0, 0, canvas.width, canvas.height); hasSignature = false; hint.hidden = false; saved = false; printButton.disabled = true;
});
function updatePrintDocument(data) {
  const student = `${data.studentFirstName} ${data.studentLastName}`;
  const guardian = `${data.guardianFirstName} ${data.guardianLastName}`;
  document.querySelector('#p-student').textContent = student;
  document.querySelector('#p-guardian').textContent = guardian;
  document.querySelector('#p-grade').textContent = `${data.grade}/${data.classRoom}`;
  document.querySelector('#p-role').textContent = data.role;
  document.querySelector('#p-student-phone').textContent = data.studentPhone;
  document.querySelector('#p-guardian-phone').textContent = data.guardianPhone;
  document.querySelector('#p-relationship').textContent = data.guardianRelationship === 'อื่น ๆ' ? data.relationshipOther : data.guardianRelationship;
  document.querySelector('#p-experience').textContent = data.roboticsExperience;
  document.querySelector('#p-availability').textContent = data.practiceAvailability;
  document.querySelector('#p-tools').textContent = data.programmingTools.map(tool => tool === 'อื่น ๆ' ? data.programmingOther : tool).join(', ');
  document.querySelector('#p-guardian-sign').textContent = guardian;
  document.querySelector('#p-signature').src = data.signature;
}
form.addEventListener('input', () => { if (saved) { saved = false; printButton.disabled = true; } });
form.addEventListener('submit', async event => {
  event.preventDefault(); status.className = 'status'; status.textContent = '';
  if (!hasSignature) { status.classList.add('error'); status.textContent = 'กรุณาให้ผู้ปกครองลงชื่อในช่องลายเซ็น'; return; }
  const fd = new FormData(form);
  const data = Object.fromEntries(fd.entries());
  data.programmingTools = fd.getAll('programmingTools');
  data.signature = canvas.toDataURL('image/png');
  const button = form.querySelector('.submit-button'); button.disabled = true;
  try {
    const response = await fetch('/api/applications', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(data) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || 'ส่งใบสมัครไม่สำเร็จ');
    updatePrintDocument(data); saved = true; printButton.disabled = false;
    status.classList.add('success'); status.textContent = `ส่งใบสมัครเรียบร้อยแล้ว เลขที่ ${result.id} — กดปุ่มพิมพ์เพื่อบันทึกเป็น PDF`;
  } catch (error) {
    status.classList.add('error'); status.textContent = error.message || 'ไม่สามารถเชื่อมต่อระบบได้ กรุณาลองใหม่';
  } finally { button.disabled = false; }
});
printButton.addEventListener('click', () => { if (saved) window.print(); });
