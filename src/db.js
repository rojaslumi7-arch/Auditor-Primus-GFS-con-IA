import { db } from './firebase.js';
import {
  doc, getDoc, setDoc, updateDoc, addDoc,
  collection, query, where, getDocs, serverTimestamp
} from 'firebase/firestore';

// ─── COMPANY ────────────────────────────────────────────────────────────────

export async function getOrCreateCompany(uid, email, displayName) {
  const ref = doc(db, 'companies', uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, {
      uid, companyId: uid, email,
      name: displayName || email,
      legal: '', rfc: '', address: '', city: '', state: '',
      contact: email,
      allowedEmails: [],
      subscription: { status: 'trial', expires: null },
      createdAt: serverTimestamp(),
    });
  }
  // ponytail: auto-registro con empresa propia (companyId == uid);
  // en Fase 2 el alta de miembros la controlará allowedEmails
  const memberRef = doc(db, 'companyMembers', uid);
  if (!(await getDoc(memberRef)).exists()) {
    await setDoc(memberRef, {
      companyId: uid,
      email,
      displayName: displayName || email,
      createdAt: serverTimestamp(),
    });
  }
  return (await getDoc(ref)).data();
}

// ponytail: cache por sesión; asume un solo usuario logueado por carga de página
let _companyId = null;
async function companyIdFor(uid) {
  if (!_companyId) {
    const snap = await getDoc(doc(db, 'companyMembers', uid));
    _companyId = snap.exists() ? snap.data().companyId : uid;
  }
  return _companyId;
}

export async function getCompanyProfile(uid) {
  const snap = await getDoc(doc(db, 'companies', uid));
  return snap.exists() ? snap.data() : null;
}

export async function updateCompanyProfile(uid, data) {
  // Las reglas de Firestore rechazan que un miembro toque estos campos
  const { uid: _u, companyId: _ci, createdAt: _c, allowedEmails: _a, subscription: _s, ...safeData } = data;
  await updateDoc(doc(db, 'companies', uid), { ...safeData, updatedAt: serverTimestamp() });
}

// ─── OPERATIONS ─────────────────────────────────────────────────────────────

export async function getUserOperations(uid) {
  const q = query(collection(db, 'operations'), where('companyId', '==', await companyIdFor(uid)));
  const snap = await getDocs(q);
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
}

export async function saveOperation(uid, opData) {
  const { id, ...data } = opData;
  if (id) {
    await updateDoc(doc(db, 'operations', id), { ...data, updatedAt: serverTimestamp() });
    return id;
  }
  const ref = await addDoc(collection(db, 'operations'), {
    ...data,
    ownerId: uid,
    companyId: await companyIdFor(uid),
    status: 'pending',
    score: null,
    lastAudit: null,
    moduleScores: {},
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

// ─── AUDITS ──────────────────────────────────────────────────────────────────

export async function getInProgressAudit(uid, operationId, moduleId) {
  const q = query(collection(db, 'audits'), where('companyId', '==', await companyIdFor(uid)));
  const snap = await getDocs(q);
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() }))
    .find(a => a.operationId === operationId && a.moduleId === moduleId && a.status === 'in_progress')
    || null;
}

export async function createAudit(uid, operationId, moduleId, totalQuestions) {
  const blank = { text: '', pdfName: null, skipped: false };
  const ref = await addDoc(collection(db, 'audits'), {
    ownerId: uid,
    companyId: await companyIdFor(uid),
    operationId,
    moduleId,
    status: 'in_progress',
    currentQuestion: 0,
    answers: Array(totalQuestions).fill(null).map(() => ({ ...blank })),
    feedbacks: Array(totalQuestions).fill(null),
    results: null,
    startedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateAuditProgress(auditId, { currentQuestion, answers, feedbacks }) {
  // Strip large pdfContent before saving — only store text + pdfName + skipped
  const safeAnswers = answers.map(a => ({
    text: a?.text || '',
    pdfName: a?.pdfName || null,
    skipped: a?.skipped || false,
  }));
  await updateDoc(doc(db, 'audits', auditId), {
    currentQuestion,
    answers: safeAnswers,
    feedbacks,
    updatedAt: serverTimestamp(),
  });
}

export async function completeAudit(auditId, results, operationId, moduleId, moduleScore) {
  await updateDoc(doc(db, 'audits', auditId), {
    status: 'completed',
    results,
    completedAt: serverTimestamp(),
  });
  // Update operation score and status
  const opRef = doc(db, 'operations', operationId);
  const opSnap = await getDoc(opRef);
  if (opSnap.exists()) {
    const prev = opSnap.data();
    const moduleScores = { ...(prev.moduleScores || {}), [moduleId]: moduleScore };
    const scores = Object.values(moduleScores).filter(s => s !== null && s !== undefined);
    const avgScore = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
    await updateDoc(opRef, {
      moduleScores,
      score: avgScore,
      status: 'done',
      lastAudit: new Date().toISOString().split('T')[0],
      updatedAt: serverTimestamp(),
    });
  }
}

// ─── ADMIN ───────────────────────────────────────────────────────────────────

export async function getAllCompanies() {
  const snap = await getDocs(collection(db, 'companies'));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function activateCompany(uid, mode, currentExpires) {
  const base = mode === 'renew' && currentExpires ? new Date(currentExpires) : new Date();
  const expires = new Date(base.getTime() + 365 * 86400000).toISOString().split('T')[0];
  await updateDoc(doc(db, 'companies', uid), {
    'subscription.status': 'active',
    'subscription.expires': expires,
    updatedAt: serverTimestamp(),
  });
  return expires;
}
