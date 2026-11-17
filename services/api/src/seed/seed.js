import { defaultSpendingRules } from '../consent/policy.js';
import { DAY_MS } from '../lib/format.js';
import { logger } from '../lib/logger.js';
import { LedgerError } from '../ledger/types.js';

// All records below are synthetic. No real student, institution or merchant is represented.

export const DEMO_INSTITUTION_ID = 'INST-DIT';

const institution = {
  id: DEMO_INSTITUTION_ID,
  name: 'Demo Institute of Technology',
  shortName: 'DIT',
  issuerDid: 'did:web:dit.demo.truspend.local',
  disbursementVpa: 'dit.learninggrant@demobank',
  sponsorName: 'Demo Learning Foundation',
};

const students = [
  {
    id: 'STU-1001',
    institutionId: DEMO_INSTITUTION_ID,
    givenName: 'Ananya',
    familyName: 'Rao',
    email: 'ananya.rao@students.dit.example',
    dateOfBirth: '2005-03-14',
    programme: 'B.Tech Computer Science',
    yearOfStudy: 2,
    enrolmentStatus: 'ACTIVE',
    learningGrantEligible: true,
    cgpa: 8.4,
    scholarshipCategory: 'Merit-cum-means',
  },
  {
    id: 'STU-1002',
    institutionId: DEMO_INSTITUTION_ID,
    givenName: 'Kabir',
    familyName: 'Mehta',
    email: 'kabir.mehta@students.dit.example',
    dateOfBirth: '2004-11-02',
    programme: 'B.Sc Data Science',
    yearOfStudy: 3,
    enrolmentStatus: 'ACTIVE',
    learningGrantEligible: true,
    cgpa: 7.9,
    scholarshipCategory: 'General',
  },
  {
    id: 'STU-1003',
    institutionId: DEMO_INSTITUTION_ID,
    givenName: 'Meera',
    familyName: 'Iyer',
    email: 'meera.iyer@students.dit.example',
    dateOfBirth: '2002-07-21',
    programme: 'M.Tech VLSI Design',
    yearOfStudy: 1,
    enrolmentStatus: 'ACTIVE',
    learningGrantEligible: false,
    cgpa: 8.9,
    scholarshipCategory: 'Research fellowship',
  },
];

const users = [
  {
    id: 'USR-ADMIN-DIT',
    username: 'admin.dit',
    displayName: 'Grants Office, DIT',
    role: 'institution_admin',
    institutionId: DEMO_INSTITUTION_ID,
  },
  {
    id: 'USR-STU-1001',
    username: 'ananya',
    displayName: 'Ananya Rao',
    role: 'student',
    institutionId: DEMO_INSTITUTION_ID,
    studentId: 'STU-1001',
  },
  {
    id: 'USR-STU-1002',
    username: 'kabir',
    displayName: 'Kabir Mehta',
    role: 'student',
    institutionId: DEMO_INSTITUTION_ID,
    studentId: 'STU-1002',
  },
  {
    id: 'USR-STU-1003',
    username: 'meera',
    displayName: 'Meera Iyer',
    role: 'student',
    institutionId: DEMO_INSTITUTION_ID,
    studentId: 'STU-1003',
  },
  {
    id: 'USR-AUDITOR-DLF',
    username: 'auditor',
    displayName: 'Programme Auditor',
    role: 'auditor',
    organisation: 'Demo Learning Foundation',
  },
];

function merchants(now) {
  const daysAgo = (days) => new Date(now.getTime() - days * DAY_MS).toISOString().slice(0, 10);
  return [
    {
      id: 'MER-LEARNSPHERE',
      name: 'LearnSphere Online Academy',
      vpa: 'learnsphere@demoupi',
      mcc: '8299',
      category: 'ONLINE_COURSE',
      verified: true,
      registeredOn: '2023-01-10',
      city: 'Bengaluru',
    },
    {
      id: 'MER-CODECRAFT',
      name: 'CodeCraft Bootcamp',
      vpa: 'codecraft@demoupi',
      mcc: '8249',
      category: 'ONLINE_COURSE',
      verified: true,
      registeredOn: '2022-06-01',
      city: 'Pune',
    },
    {
      id: 'MER-PAGETURNER',
      name: 'PageTurner Academic Books',
      vpa: 'pageturner@demoupi',
      mcc: '5942',
      category: 'BOOKS',
      verified: true,
      registeredOn: '2019-08-20',
      city: 'Chennai',
    },
    {
      id: 'MER-CERTIFYNOW',
      name: 'CertifyNow Assessments',
      vpa: 'certifynow@demoupi',
      mcc: '8299',
      category: 'CERTIFICATION',
      verified: true,
      registeredOn: '2021-11-05',
      city: 'Hyderabad',
    },
    {
      id: 'MER-EXAMBOARD',
      name: 'National Testing Board (Demo)',
      vpa: 'examboard@demoupi',
      mcc: '8220',
      category: 'EXAM_FEE',
      verified: true,
      registeredOn: '2018-04-01',
      city: 'New Delhi',
    },
    {
      id: 'MER-STUDYMART',
      name: 'StudyMart Stationery & Lab Kits',
      vpa: 'studymart@demoupi',
      mcc: '5943',
      category: 'LEARNING_RESOURCES',
      verified: true,
      registeredOn: '2020-02-14',
      city: 'Mumbai',
    },
    {
      id: 'MER-QUIZMASTER',
      name: 'QuizMaster Test Series',
      vpa: 'quizmaster@demoupi',
      mcc: '8299',
      category: 'ONLINE_COURSE',
      verified: true,
      registeredOn: '2021-03-30',
      city: 'Kolkata',
    },
    {
      id: 'MER-SKILLUP',
      name: 'SkillUp Edu Hub',
      vpa: 'skillup.edu@demoupi',
      mcc: '8299',
      category: 'ONLINE_COURSE',
      verified: false,
      registeredOn: daysAgo(12),
      city: 'Noida',
    },
    {
      id: 'MER-GADGETGALAXY',
      name: 'Gadget Galaxy Electronics',
      vpa: 'gadgetgalaxy@demoupi',
      mcc: '5732',
      category: 'ELECTRONICS',
      verified: true,
      registeredOn: '2017-09-12',
      city: 'Bengaluru',
    },
    {
      id: 'MER-CAMPUSCAFE',
      name: 'Campus Café',
      vpa: 'campuscafe@demoupi',
      mcc: '5812',
      category: 'FOOD_DINING',
      verified: true,
      registeredOn: '2020-07-01',
      city: 'Pune',
    },
    {
      id: 'MER-LUCKYSTAR',
      name: 'LuckyStar Gaming',
      vpa: 'luckystar@demoupi',
      mcc: '7995',
      category: 'GAMING_BETTING',
      verified: false,
      registeredOn: daysAgo(40),
      city: 'Goa',
    },
  ];
}

/** Loads the synthetic demo world and records its trust anchors on the ledger. */
export async function seedDemoData(ctx) {
  const now = ctx.clock();
  await ctx.store.insert('institutions', institution);
  for (const s of students) await ctx.store.insert('students', s);
  for (const u of users) await ctx.store.insert('users', u);
  for (const m of merchants(now)) await ctx.store.insert('merchants', m);

  // The issuer registry on DRUNIX is the trust anchor every verifier uses.
  // A shared network may already hold the issuer (from an earlier run); rotate it if the key changed.
  const issuer = await ctx.issuer.identity(institution.id);
  const registered = await ctx.ledger.query('GetIssuer', issuer.did).catch((err) => {
    if (err instanceof LedgerError && err.code === 'NOT_FOUND') return null;
    throw err;
  });
  if (registered?.status === 'ACTIVE' && registered.publicKeyJwk.x !== issuer.publicKeyJwk.x) {
    await ctx.ledger.submit('RevokeIssuer', { did: issuer.did, reason: 'Issuer signing key rotated' });
  }
  if (registered?.status !== 'ACTIVE' || registered.publicKeyJwk.x !== issuer.publicKeyJwk.x) {
    await ctx.ledger.submit('RegisterIssuer', { did: issuer.did, name: issuer.name, publicKeyJwk: issuer.publicKeyJwk, bbsPublicKeyMultibase: issuer.bbsPublicKeyMultibase });
  }

  // The registrar issues each student an eligibility credential into their wallet.
  for (const s of students) {
    const { record, verifiableCredential } = await ctx.issuer.issueEligibilityCredential(s.id, await ctx.wallet.holder(s.id));
    await ctx.wallet.receive(s.id, record.id, verifiableCredential);
  }

  // One grant awaiting the student's eligibility proof, so the student journey can start straight away.
  const admin = users[0];
  await ctx.grants.createGrant(admin, {
    studentId: 'STU-1001',
    programName: 'Learning Grant 2026',
    amountPaise: 10_000_00,
    validityMonths: 6,
    rules: defaultSpendingRules(),
  });
  logger.info('Seeded synthetic demo data', { institutions: 1, students: students.length, merchants: merchants(now).length });
}
