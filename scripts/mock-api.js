const http = require('http');

const DUREE_ACCESS_S = 20;
const MOT_DE_PASSE = 'password123';
const FRONT = 'http://localhost:4200';
const utilisateurs = {
  'alumni@uasz.sn': { id: '1', firstName: 'Awa', lastName: 'Diop', role: 'ALUMNI' },
  'etudiant@uasz.sn': { id: '2', firstName: 'Moussa', lastName: 'Ndiaye', role: 'ETUDIANT' },
  'enseignant@uasz.sn': { id: '3', firstName: 'Fatou', lastName: 'Sow', role: 'ENSEIGNANT' },
  'entreprise@uasz.sn': { id: '4', firstName: 'Ibou', lastName: 'Ba', role: 'ENTREPRISE', companyId: '11111111-1111-4111-8111-111111111111' },
  'admin@uasz.sn': { id: '5', firstName: 'Admin', lastName: 'UASZ', role: 'ADMINISTRATEUR' },
  'entreprise-attente@uasz.sn': { id: '6', firstName: 'Mariama', lastName: 'Sy', role: 'ENTREPRISE', companyId: '33333333-3333-4333-8333-333333333333' },
};


const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
};
const accessValides = new Map(); // token -> expiration (ms)
const accessEmails = new Map(); // token -> email (identifie l'utilisateur connecté / son rôle)
const refreshValides = new Map(); // token -> email
const jetonsConfirmation = new Map(); // token -> email
const jetonsReset = new Map(); // token -> email
let compteur = 0;
const { randomUUID } = require('crypto');

const envoyer = (res, statut, corps) => {
  res.writeHead(statut, { 'Content-Type': 'application/json', ...CORS });
  res.end(corps === undefined ? '' : JSON.stringify(corps));
};
const erreur = (res, statut, code, message) =>
  envoyer(res, statut, { code, message, timestamp: new Date().toISOString() });

function emettre(email) {
  const u = utilisateurs[email];
  const accessToken = `acc-${++compteur}`;
  const refreshToken = `ref-${++compteur}`;
  accessValides.set(accessToken, Date.now() + DUREE_ACCESS_S * 1000);
  accessEmails.set(accessToken, email); // à qui appartient le token

  refreshValides.set(refreshToken, email);
  const { motDePasse, ...publicUser } = u;
  return { accessToken, refreshToken, expiresIn: DUREE_ACCESS_S, user: { ...publicUser, email, status: 'ACTIF' } };
}
const entreprisesNonValidees = new Set(['entreprise-attente@uasz.sn']);

// --- Données de test de l'administration (utilisateurs, statistiques, entreprises) ---
const STATUTS = ['ACTIF', 'ACTIF', 'EN_ATTENTE', 'SUSPENDU', 'INACTIF'];
const ROLES = ['ALUMNI', 'ETUDIANT', 'ENSEIGNANT'];
const annuaire = [
  ...Object.entries(utilisateurs).map(([email, u]) => ({
    ...u, email, status: 'ACTIF', createdAt: '2026-10-01T09:00:00Z',
  })),
  ...Array.from({ length: 25 }, (_, i) => ({
    id: `u${i + 10}`, firstName: `Prénom${i + 1}`, lastName: `Nom${i + 1}`,
    email: `user${i + 1}@uasz.sn`, role: ROLES[i % ROLES.length], status: STATUTS[i % STATUTS.length],
    createdAt: '2026-10-15T09:00:00Z',
  })),
];
const entreprises = [
  // Fiches des deux comptes ENTREPRISE de test (ALUM-224) : leur id est le companyId du compte (en haut du fichier).
  { id: '11111111-1111-4111-8111-111111111111', ownerId: '4', name: 'Sonatel', sector: 'Télécoms',
    contactEmail: 'rh@sonatel.sn', isPartner: true, createdAt: '2026-09-01T09:00:00Z' },
  { id: '33333333-3333-4333-8333-333333333333', ownerId: '6', name: 'Casamance Digital', sector: 'Services numériques',
    contactEmail: 'contact@casamance-digital.sn', isPartner: false, createdAt: '2026-09-01T09:00:00Z' },
  ...Array.from({ length: 23 }, (_, i) => ({
    id: `c${i + 1}`, name: `Entreprise ${i + 1}`, sector: i % 2 ? 'Télécoms' : 'Banque',
    contactEmail: `contact${i + 1}@entreprise.sn`, isPartner: i % 3 === 0, createdAt: '2026-09-01T09:00:00Z',
  })),
];
// Rattache un compte ENTREPRISE à sa fiche, comme user-service (User.companyId), dans les deux listes du mock.
const rattacherCompte = (userId, companyId) => {
  for (const u of [...Object.values(utilisateurs), ...annuaire]) if (u.id === userId) u.companyId = companyId;
};
const rapportInsertion = [
  { graduationYear: 2023, specialty: 'Génie Logiciel', totalGraduates: 40, employedCount: 29, insertionRate: 72.5, averageMonthsToFirstJob: 4 },
  { graduationYear: 2023, specialty: 'Réseaux', totalGraduates: 30, employedCount: 18, insertionRate: 60, averageMonthsToFirstJob: 6 },
  { graduationYear: 2024, specialty: 'Génie Logiciel', totalGraduates: 45, employedCount: 36, insertionRate: 80, averageMonthsToFirstJob: 3 },
  { graduationYear: 2024, specialty: 'Réseaux', totalGraduates: 28, employedCount: 17, insertionRate: 60.7, averageMonthsToFirstJob: 5 },
  { graduationYear: 2022, specialty: 'Cybersécurité', totalGraduates: 12, employedCount: 0, insertionRate: 0, averageMonthsToFirstJob: null },
];
const parPage = (liste, url) => {
  const q = new URL(url, 'http://mock').searchParams;
  const page = Number(q.get('page') ?? 0);
  const size = Number(q.get('size') ?? 20);
  return { content: liste.slice(page * size, (page + 1) * size), totalElements: liste.length, page, size };
};
const jetonValide = (req) => {
  const expire = accessValides.get((req.headers.authorization || '').replace('Bearer ', ''));
  return !!expire && expire > Date.now();
};
// Compte de l'utilisateur connecté (jeton -> email -> compte), réutilisable par toutes les routes de la messagerie.
const utilisateurConnecte = (req) => utilisateurs[accessEmails.get((req.headers.authorization || '').replace('Bearer ', ''))];

// Routes de l'administration ; renvoie true si la requête a été traitée.
function routesAdmin(req, res, chemin, corps) {
  const estAdmin = /^\/v1\/(users|analytics|companies)(\/|$)/.test(chemin);
  if (!estAdmin || (req.method === 'GET' && /^\/v1\/users\/[^/]+$/.test(chemin))) return false;
  if (!jetonValide(req)) return erreur(res, 401, 'TOKEN_EXPIRED', 'Token expiré ou invalide.') ?? true;
  const q = new URL(req.url, 'http://mock').searchParams;

  if (req.method === 'GET' && chemin === '/v1/users') {
    const liste = annuaire.filter(
      (u) => (!q.get('role') || u.role === q.get('role')) && (!q.get('status') || u.status === q.get('status')),
    );
    return envoyer(res, 200, parPage(liste, req.url)) ?? true;
  }
  let m = chemin.match(/^\/v1\/users\/([^/]+)\/status$/);
  if (req.method === 'PATCH' && m) {
    const u = annuaire.find((x) => x.id === m[1]);
    if (!u) return erreur(res, 404, 'USER_NOT_FOUND', 'Utilisateur introuvable.') ?? true;
    u.status = corps.status;
    return envoyer(res, 200, u) ?? true;
  }
  m = chemin.match(/^\/v1\/users\/([^/]+)$/);
  if (req.method === 'DELETE' && m) {
    const i = annuaire.findIndex((x) => x.id === m[1]);
    if (i < 0) return erreur(res, 404, 'USER_NOT_FOUND', 'Utilisateur introuvable.') ?? true;
    annuaire.splice(i, 1);
    return envoyer(res, 204) ?? true;
  }

  if (req.method === 'GET' && chemin === '/v1/analytics/dashboard/stats') {
    return envoyer(res, 200, {
      alumniCount: 320, studentCount: 1450, companyCount: entreprises.length, insertionRate: 68.4,
      internshipCount: 87, jobOfferCount: 42, updatedAt: new Date().toISOString(),
    }) ?? true;
  }
  if (req.method === 'GET' && chemin === '/v1/analytics/reports/insertion') {
    const annee = q.get('graduationYear');
    const spec = q.get('specialty');
    if (annee && (!Number.isInteger(Number(annee)) || Number(annee) < 1990 || Number(annee) > 2100)) {
      return envoyer(res, 400, {
        code: 'INVALID_GRADUATION_YEAR',
        message: "L'année de diplôme doit être comprise entre 1990 et 2100.",
        timestamp: new Date().toISOString(),
      }) ?? true;
    }
    const norm = (s) => String(s).trim().replace(/\s+/g, ' ').toLowerCase();
    const reportData = rapportInsertion.filter(
      (r) => (!annee || r.graduationYear === Number(annee))
        && (!spec || !spec.trim() || norm(r.specialty) === norm(spec)),
    );
    const diplomes = reportData.reduce((s, r) => s + r.totalGraduates, 0);
    const emplois = reportData.reduce((s, r) => s + r.employedCount, 0);
    // taux global = total des en emploi / total des diplômés (règle du contrat 1.26.0)
    return envoyer(res, 200, { overallInsertionRate: diplomes ? Math.round((emplois * 1000) / diplomes) / 10 : 0, reportData }) ?? true;
  }
  if (req.method === 'GET' && chemin === '/v1/analytics/reports/skills-gap') {
    return envoyer(res, 200, {
      topRequiredSkills: ['Angular', 'Docker', 'SQL'],
      skillsGapAnalysis: [
        { skillName: 'Angular', demandPercentage: 80, supplyPercentage: 45, gap: 35 },
        { skillName: 'Docker', demandPercentage: 65, supplyPercentage: 20, gap: 45 },
        { skillName: 'SQL', demandPercentage: 70, supplyPercentage: 75, gap: -5 },
      ],
    }) ?? true;
  }

  if (req.method === 'GET' && chemin === '/v1/companies') {
    const requete = (q.get('query') || '').toLowerCase();
    const part = q.get('isPartner');
    const liste = entreprises.filter(
      (c) => c.name.toLowerCase().includes(requete) && (part === null || String(c.isPartner) === part),
    );
    return envoyer(res, 200, parPage(liste, req.url)) ?? true;
  }
  const moi = utilisateurConnecte(req);
  if (req.method === 'GET' && chemin === '/v1/companies/me') {
    if (moi?.role !== 'ENTREPRISE') return erreur(res, 403, 'FORBIDDEN', 'Réservé aux comptes entreprise.') ?? true;
    const c = entreprises.find((x) => x.ownerId === moi.id);
    if (!c) return erreur(res, 404, 'COMPANY_NOT_FOUND', "Vous n'avez pas encore de fiche entreprise") ?? true;
    return envoyer(res, 200, c) ?? true;
  }
  if (req.method === 'POST' && chemin === '/v1/companies') {
    if (!corps.name || !corps.sector || !corps.contactEmail)
      return erreur(res, 400, 'VALIDATION_ERROR', 'name, sector et contactEmail sont obligatoires.') ?? true;
    if (moi?.role === 'ENTREPRISE' && entreprises.some((c) => c.ownerId === moi.id))
      return erreur(res, 409, 'COMPANY_ALREADY_EXISTS', "Un compte ENTREPRISE ne gère qu'une seule fiche entreprise") ?? true;
    const c = {
      ...corps, id: randomUUID(), ownerId: moi?.id, isPartner: false, createdAt: new Date().toISOString(),
    };
    entreprises.unshift(c);
    nomsEntreprises[c.id] = c.name; // pour que les offres du mock retrouvent la fiche
    if (moi?.role === 'ENTREPRISE') rattacherCompte(moi.id, c.id);
    return envoyer(res, 201, c) ?? true;
  }
  m = chemin.match(/^\/v1\/companies\/([^/]+)\/owner$/);
  if (req.method === 'PUT' && m) {
    if (moi?.role !== 'ADMINISTRATEUR')
      return erreur(res, 403, 'FORBIDDEN', "Seul l'administrateur peut rattacher une fiche à un compte") ?? true;
    const c = entreprises.find((x) => x.id === m[1]);
    if (!c) return erreur(res, 404, 'COMPANY_NOT_FOUND', 'Entreprise introuvable.') ?? true;
    const compte = annuaire.find((u) => u.id === corps.ownerId);
    if (!compte) return erreur(res, 404, 'USER_NOT_FOUND', 'Compte introuvable.') ?? true;
    if (compte.role !== 'ENTREPRISE' || (compte.companyId && compte.companyId !== c.id))
      return erreur(res, 409, 'ACCOUNT_NOT_LINKABLE',
        "Ce compte n'est pas un compte ENTREPRISE ou est déjà rattaché à une autre fiche") ?? true;
    c.ownerId = compte.id;
    rattacherCompte(compte.id, c.id);
    return envoyer(res, 200, c) ?? true;
  }
  m = chemin.match(/^\/v1\/companies\/([^/]+)$/);
  if (m && (req.method === 'PUT' || req.method === 'GET')) {
    const c = entreprises.find((x) => x.id === m[1]);
    if (!c) return erreur(res, 404, 'COMPANY_NOT_FOUND', 'Entreprise introuvable.') ?? true;
    if (req.method === 'PUT') Object.assign(c, corps);
    return envoyer(res, 200, c) ?? true;
  }
  return false;
}

// --- Profils étudiants, Alumni, promotions, recommandations (données en mémoire, perdues à l'arrêt) ---
const SPECS = ['Génie Logiciel', 'Réseaux et Télécommunications', 'Informatique de Gestion', 'Intelligence Artificielle'];
const NOMS = [['Awa', 'Sarr'], ['Cheikh', 'Fall'], ['Fatou', 'Ba'], ['Ibrahima', 'Diallo'], ['Aminata', 'Gueye'], ['Omar', 'Sy'], ['Khady', 'Ndoye'], ['Mamadou', 'Faye'], ['Ndeye', 'Thiam'], ['Abdou', 'Mbaye'], ['Mariama', 'Cissé'], ['Pape', 'Sow']];
const COMPETENCES = ['Java', 'Spring Boot', 'Angular', 'Docker', 'SQL', 'Python', 'React', 'Linux', 'Réseaux', 'Kubernetes'];
const DISPOS = ['AVAILABLE_FOR_INTERNSHIP', 'AVAILABLE_FOR_JOB', 'AVAILABLE_IMMEDIATELY', 'NOT_AVAILABLE'];

const profilsEtudiants = {};
NOMS.forEach(([firstName, lastName], i) => {
  const id = `s${i + 1}`;
  profilsEtudiants[id] = {
    id, userId: id, firstName, lastName, email: `${firstName}.${lastName}@etu.uasz.sn`.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''),
    specialty: SPECS[i % SPECS.length], academicYear: 2024 + (i % 3),
    bio: i % 2 ? 'Étudiant motivé, à la recherche d’un stage de fin d’études.' : undefined,
    interests: ['Cloud', 'IA'].slice(0, (i % 2) + 1),
    skills: [COMPETENCES[i % 10], COMPETENCES[(i + 3) % 10], COMPETENCES[(i + 6) % 10]],
    availabilityStatus: DISPOS[i % 4], availabilityDate: i % 4 === 3 ? undefined : '2026-09-01',
  };
});
const cvsEtudiants = {
  s1: {
    id: 'cv-s1', studentId: 's1', title: 'Développeuse Java / Spring', template: 'MODERN_BLUE', language: 'Français',
    summary: 'Étudiante en génie logiciel, passionnée par les API et le cloud.', skills: ['Java', 'Spring Boot', 'Docker'],
    experiences: [{ companyName: 'Orange Sonatel', position: 'Stagiaire développeuse', startDate: '2025-07-01', endDate: '2025-09-30', description: 'API REST et déploiement Docker.' }],
    educations: [{ institution: 'UASZ', degree: 'Licence', fieldOfStudy: 'Génie Logiciel', startDate: '2022-10-01', endDate: '2025-07-01' }],
    languages: [{ language: 'Français', proficiency: 'Langue maternelle' }, { language: 'Anglais', proficiency: 'Avancé' }],
  },
};
function profilEtudiant(id) {
  if (!profilsEtudiants[id]) {
    const [email, u] = Object.entries(utilisateurs).find(([, v]) => v.id === id) ?? [];
    if (!u) return null;
    profilsEtudiants[id] = { id, userId: id, firstName: u.firstName, lastName: u.lastName, email, interests: [], skills: [], availabilityStatus: 'NOT_AVAILABLE' };
  }
  return profilsEtudiants[id];
}

const profilsAlumni = {};
const experiencesAlumni = {};
[['Awa', 'Diop'], ['Moussa', 'Kane'], ['Fatima', 'Ndiaye'], ['Samba', 'Wade'], ['Rokhaya', 'Seck'], ['Alioune', 'Badji'], ['Coumba', 'Diouf'], ['Babacar', 'Lo']].forEach(([firstName, lastName], i) => {
  const id = i === 0 ? '1' : `al${i}`;
  profilsAlumni[id] = {
    id, userId: id, firstName, lastName, email: `${firstName}.${lastName}@alumni.uasz.sn`.toLowerCase(), graduationYear: 2019 + (i % 5),
    specialty: SPECS[i % SPECS.length], currentCompany: `Entreprise ${(i % 6) + 1}`, currentPosition: ['Ingénieur logiciel', 'Administrateur réseaux', 'Data analyst', 'Chef de projet'][i % 4],
    linkedinUrl: i % 2 ? undefined : `https://www.linkedin.com/in/${firstName.toLowerCase()}-${lastName.toLowerCase()}`,
  };
  experiencesAlumni[id] = [
    { id: `e${id}-1`, companyName: profilsAlumni[id].currentCompany, position: profilsAlumni[id].currentPosition, startDate: '2023-02-01', isCurrent: true, description: 'Missions principales du poste actuel.' },
    { id: `e${id}-2`, companyName: 'Start-up locale', position: 'Stagiaire', startDate: '2021-07-01', endDate: '2021-12-31', isCurrent: false },
  ];
});
let compteurAlumni = 0;
const promotions = [
  { id: 'p1', academicYear: 2025, specialty: 'Génie Logiciel' },
  { id: 'p2', academicYear: 2025, specialty: 'Réseaux et Télécommunications' },
  { id: 'p3', academicYear: 2024, specialty: 'Génie Logiciel' },
];
const diplomesDe = (p) => Object.values(profilsEtudiants).filter((s) => s.academicYear === p.academicYear && s.specialty === p.specialty);
const vue = (p) => ({ ...p, graduateCount: diplomesDe(p).length });
const contient = (v, q) => (v ?? '').toString().toLowerCase().includes(q);

function routesAnnuaire(req, res, chemin, corps) {
  const m = chemin.match(/^\/v1\/(students|alumni|promotions)(?:\/([^/]+))?(?:\/([^/]+))?$/);
  if (!m) return false;
  if (!jetonValide(req)) return erreur(res, 401, 'TOKEN_EXPIRED', 'Token expiré ou invalide.') ?? true;
  const [, ressource, id, sous] = m;
  const q = new URL(req.url, 'http://mock').searchParams;
  const ok = (corpsReponse, statut = 200) => envoyer(res, statut, corpsReponse) ?? true;
  const absent = (msg) => erreur(res, 404, 'NOT_FOUND', msg) ?? true;
  const invalide = (msg) => erreur(res, 400, 'BAD_REQUEST', msg) ?? true;

  if (ressource === 'students') {
    if (!id && req.method === 'GET') {
      profilEtudiant('2');
      const texte = (q.get('query') || '').trim().toLowerCase();
      const liste = Object.values(profilsEtudiants).filter((s) =>
        (!texte || contient(s.firstName, texte) || contient(s.lastName, texte) || (s.skills ?? []).some((c) => contient(c, texte))) &&
        (!q.get('specialty') || (s.specialty ?? '').toLowerCase() === q.get('specialty').toLowerCase()) &&
        (!q.get('graduationYear') || s.academicYear === Number(q.get('graduationYear'))) &&
        (!q.get('availability') || s.availabilityStatus === q.get('availability')));
      return ok(parPage(liste, req.url));
    }
    const profil = id && profilEtudiant(id);
    if (!profil) return absent('Étudiant introuvable.');
    if (!sous && req.method === 'GET') return ok(profil);
    if (!sous && req.method === 'PUT') {
      if (corps.academicYear != null && (corps.academicYear < 2000 || corps.academicYear > 2100)) return invalide("L'année doit être comprise entre 2000 et 2100.");
      Object.assign(profil, { specialty: corps.specialty, academicYear: corps.academicYear, bio: corps.bio, interests: corps.interests ?? [], skills: corps.skills ?? [], availabilityStatus: corps.availabilityStatus ?? 'NOT_AVAILABLE', availabilityDate: corps.availabilityDate });
      return ok(profil);
    }
    if (sous === 'cv' && req.method === 'GET') return cvsEtudiants[id] ? ok({ ...cvsEtudiants[id], hasPhoto: photosCv.has(id) }) : absent("Cet étudiant n'a pas encore de CV.");
    if (sous === 'cv' && req.method === 'PUT') {
      if (!corps.title || !corps.template || !corps.language) return invalide('Le titre, le modèle et la langue du CV sont obligatoires.');
      cvsEtudiants[id] = { id: `cv-${id}`, studentId: id, ...corps };
      return ok({ ...cvsEtudiants[id], hasPhoto: photosCv.has(id) });
    }
  }

  if (ressource === 'alumni') {
    if (id === 'recommendations' && req.method === 'POST') {
      if (!corps.studentId || !corps.companyId || !corps.comments?.trim()) return invalide('studentId, companyId et comments sont obligatoires.');
      if (!profilEtudiant(corps.studentId)) return absent('Étudiant introuvable.');
      console.log(`[recommandation] ${corps.studentId} -> ${corps.companyId} : ${corps.comments}`);
      return ok({ id: `r${++compteurAlumni}`, recommenderId: '1', ...corps, createdAt: new Date().toISOString() }, 201);
    }
    if (!id && req.method === 'GET') {
      const texte = (q.get('query') || '').trim().toLowerCase();
      const societe = q.get('companyId') && entreprises.find((c) => c.id === q.get('companyId'))?.name;
      const liste = Object.values(profilsAlumni).filter((a) =>
        (!texte || [a.firstName, a.lastName, a.currentCompany, a.currentPosition].some((v) => contient(v, texte))) &&
        (!q.get('companyId') || a.currentCompany === societe) &&
        (!q.get('graduationYear') || a.graduationYear === Number(q.get('graduationYear'))));
      return ok(parPage(liste, req.url));
    }
    const profil = id && profilsAlumni[id];
    if (!profil) return absent('Alumni introuvable.');
    if (!sous && req.method === 'GET') return ok({ ...profil, experiences: experiencesAlumni[id] ?? [] });
    if (!sous && req.method === 'PUT') { Object.assign(profil, { graduationYear: corps.graduationYear, specialty: corps.specialty, currentCompany: corps.currentCompany, currentPosition: corps.currentPosition, linkedinUrl: corps.linkedinUrl }); return ok(profil); }
    if (sous === 'experiences' && req.method === 'GET') return ok(experiencesAlumni[id] ?? []);
    if (sous === 'experiences' && req.method === 'POST') {
      if (!corps.companyName || !corps.position || !corps.startDate) return invalide('companyName, position et startDate sont obligatoires.');
      const e = { id: `e${id}-${Date.now()}`, ...corps };
      (experiencesAlumni[id] ??= []).push(e);
      return ok(e, 201);
    }
  }

  if (ressource === 'promotions') {
    if (!id && req.method === 'GET') return ok(promotions.map(vue));
    if (!id && req.method === 'POST') {
      if (!corps.academicYear || !corps.specialty?.trim()) return invalide('academicYear et specialty sont obligatoires.');
      if (promotions.some((p) => p.academicYear === corps.academicYear && p.specialty === corps.specialty.trim())) return erreur(res, 409, 'PROMOTION_EXISTS', 'Cette promotion existe déjà.') ?? true;
      const p = { id: `p${promotions.length + 1}`, academicYear: corps.academicYear, specialty: corps.specialty.trim() };
      promotions.push(p);
      return ok(vue(p), 201);
    }
    const promo = promotions.find((p) => p.id === id);
    if (sous === 'graduates' && req.method === 'GET') return promo ? ok(diplomesDe(promo)) : absent('Promotion introuvable.');
  }
  return false;
}

// --- Offres d'emploi (job-offer-service) ---
// Cet id doit être identique au companyId du compte entreprise@uasz.sn (en haut du fichier)
const ID_ENTREPRISE = '11111111-1111-4111-8111-111111111111';
const ID_AUTRE_ENTREPRISE = '22222222-2222-4222-8222-222222222222';
const nomsEntreprises = { [ID_ENTREPRISE]: 'Sonatel', [ID_AUTRE_ENTREPRISE]: 'Orange Digital Center' };
const offres = [
  // Une offre d'une AUTRE entreprise : elle ne doit jamais apparaître dans « Mes offres »
  {
    id: randomUUID(), title: 'Développeur Java', type: 'JOB', description: 'Backend Spring.',
    companyId: ID_AUTRE_ENTREPRISE, companyName: nomsEntreprises[ID_AUTRE_ENTREPRISE],
    publisherId: '99', publisherName: 'RH Orange', location: 'Dakar', remoteType: 'HYBRID',
    requiredSkills: ['Java', 'Spring'], status: 'OPEN', createdAt: '2026-11-01T09:00:00Z',
  },

  // --- Offres simulées, publiées par entreprise@uasz.sn ---
  {
    id: randomUUID(), title: 'Développeur Full Stack Angular / Spring', type: 'JOB',
    description: "Conception et développement d'applications web pour nos clients.",
    companyId: ID_ENTREPRISE, companyName: nomsEntreprises[ID_ENTREPRISE],
    publisherId: utilisateurs['entreprise@uasz.sn'].id,
    publisherName: `${utilisateurs['entreprise@uasz.sn'].firstName} ${utilisateurs['entreprise@uasz.sn'].lastName}`,
    location: 'Dakar', remoteType: 'HYBRID',
    requiredSkills: ['Angular', 'Spring Boot', 'SQL'], status: 'OPEN', createdAt: '2026-11-10T09:00:00Z',
  },
  {
    id: randomUUID(), title: 'Stage Data Analyst', type: 'INTERNSHIP',
    description: 'Stage de 6 mois : analyse de données et tableaux de bord.',
    companyId: ID_ENTREPRISE, companyName: nomsEntreprises[ID_ENTREPRISE],
    publisherId: utilisateurs['entreprise@uasz.sn'].id,
    publisherName: `${utilisateurs['entreprise@uasz.sn'].firstName} ${utilisateurs['entreprise@uasz.sn'].lastName}`,
    location: 'Ziguinchor', remoteType: 'ONSITE',
    requiredSkills: ['Python', 'SQL', 'Power BI'], status: 'OPEN', createdAt: '2026-11-12T09:00:00Z',
  },
  {
    id: randomUUID(), title: 'Ingénieur DevOps', type: 'JOB',
    description: 'Mise en place de pipelines CI/CD et gestion de conteneurs.',
    companyId: ID_ENTREPRISE, companyName: nomsEntreprises[ID_ENTREPRISE],
    publisherId: utilisateurs['entreprise@uasz.sn'].id,
    publisherName: `${utilisateurs['entreprise@uasz.sn'].firstName} ${utilisateurs['entreprise@uasz.sn'].lastName}`,
    location: 'Dakar', remoteType: 'REMOTE',
    requiredSkills: ['Docker', 'Jenkins', 'GitHub Actions'], status: 'OPEN', createdAt: '2026-11-14T09:00:00Z',
  },
];
const TYPES_OFFRE = ['JOB', 'INTERNSHIP'];

// ALUM-204 : dépôt d'une candidature ; 409 si l'étudiant a déjà postulé (elle apparaît ensuite dans ALUM-175)
// ALUM-208 : le recruteur liste les candidatures d'une offre ; 403 s'il n'en est pas l'auteur (sauf administrateur)
function peutTraiter(req, offre) {
  const u = utilisateurConnecte(req);
  return u?.role === 'ADMINISTRATEUR' || (u && offre.publisherId === u.id);
}

function routeCandidatureOffre(req, res, chemin, corps) {
  const p = chemin.match(/^\/v1\/offers\/([^/]+)\/applications$/);
  if (!p || !['GET', 'POST'].includes(req.method)) return false;
  if (!jetonValide(req)) return erreur(res, 401, 'TOKEN_EXPIRED', 'Token expiré ou invalide.') ?? true;
  const o = offres.find((x) => x.id === p[1]);
  if (!o) return erreur(res, 404, 'OFFER_NOT_FOUND', 'Offre introuvable.') ?? true;
  if (req.method === 'GET') {
    if (!peutTraiter(req, o))
      return erreur(res, 403, 'FORBIDDEN', "Seul l'auteur de l'offre ou un administrateur peut traiter ses candidatures") ?? true;
    return envoyer(res, 200, candidatures.filter((a) => a.offerId === o.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))) ?? true;
  }
  if (!corps.studentId) return erreur(res, 400, 'VALIDATION_ERROR', 'studentId est obligatoire.') ?? true;
  if (candidatures.some((a) => a.offerId === o.id && a.studentId === corps.studentId)) {
    return erreur(res, 409, 'ALREADY_APPLIED', 'Vous avez déjà postulé à cette offre.') ?? true;
  }
  const candidature = {
    id: `a${candidatures.length + 1}`, offerId: o.id, offerTitle: o.title, studentId: corps.studentId,
    studentName: nomDe(corps.studentId), cvId: corps.cvId, coverLetter: corps.coverLetter,
    status: 'SUBMITTED', createdAt: new Date().toISOString(),
  };
  candidatures.unshift(candidature);
  console.log(`[applications] ${candidature.id} : étudiant ${corps.studentId} -> offre ${o.id}`);
  return envoyer(res, 201, candidature) ?? true;
}

function routesOffres(req, res, chemin, corps) {
  if (routeCandidatureOffre(req, res, chemin, corps)) return true;
  const m = chemin.match(/^\/v1\/offers(?:\/([^/]+))?$/);
  if (!m) return false;
  if (!jetonValide(req)) return erreur(res, 401, 'TOKEN_EXPIRED', 'Token expiré ou invalide.') ?? true;
  const email = accessEmails.get((req.headers.authorization || '').replace('Bearer ', ''));
  const utilisateur = utilisateurs[email];
  const q = new URL(req.url, 'http://mock').searchParams;

  if (req.method === 'GET' && !m[1]) {
    const terme = (q.get('query') || '').toLowerCase();
    const liste = offres.filter(
      (o) =>
        (!q.get('companyId') || o.companyId === q.get('companyId')) &&
        (!q.get('type') || o.type === q.get('type')) &&
        (!q.get('status') || o.status === q.get('status')) &&
        (!q.get('remoteType') || o.remoteType === q.get('remoteType')) &&
        (!q.get('location') || o.location.toLowerCase().includes(q.get('location').toLowerCase())) &&
        o.title.toLowerCase().includes(terme),
    );
    return envoyer(res, 200, parPage(liste, req.url)) ?? true;
  }

  if (req.method === 'GET' && m[1]) {
    const o = offres.find((x) => x.id === m[1]);
    if (!o) return erreur(res, 404, 'OFFER_NOT_FOUND', 'Offre introuvable.') ?? true;
    return envoyer(res, 200, o) ?? true;
  }

  if (req.method === 'POST' && !m[1]) {
    if (utilisateur?.role !== 'ENTREPRISE')
      return erreur(res, 403, 'FORBIDDEN', 'Seules les entreprises peuvent publier une offre.') ?? true;
    if (entreprisesNonValidees.has(email))
      return erreur(res, 403, 'COMPANY_NOT_VALIDATED', "Votre entreprise n'est pas encore validée.") ?? true;

    const invalide =
      !corps.title?.trim() || !TYPES_OFFRE.includes(corps.type) || !corps.description?.trim() ||
      !corps.companyId || !corps.location?.trim() ||
      !Array.isArray(corps.requiredSkills) || corps.requiredSkills.length === 0;
    if (invalide)
      return erreur(res, 400, 'VALIDATION_ERROR', 'title, type, description, companyId, location et requiredSkills sont obligatoires.') ?? true;
    if (!nomsEntreprises[corps.companyId])
      return erreur(res, 404, 'COMPANY_NOT_FOUND', 'Entreprise introuvable.') ?? true;

    const offre = {
      ...corps,
      id: randomUUID(),
      companyName: nomsEntreprises[corps.companyId],
      publisherId: utilisateur.id,
      publisherName: `${utilisateur.firstName} ${utilisateur.lastName}`,
      status: 'OPEN',
      createdAt: new Date().toISOString(),
    };
    offres.unshift(offre); // la plus récente en premier
    console.log(`[offers] publiée par ${email} : ${offre.title}`);
    return envoyer(res, 201, offre) ?? true;
  }
  return false;
}

// --- Données de test des candidatures et propositions (étudiant 2 ; recruteurs : alumni 1, entreprise 4) ---
const STATUTS_CANDIDATURE = ['SUBMITTED', 'UNDER_REVIEW', 'SHORTLISTED', 'REJECTED', 'ACCEPTED'];
// Mêmes transitions que le service des offres (JobApplication.ALLOWED_TRANSITIONS)
const TRANSITIONS_CANDIDATURE = {
  SUBMITTED: ['UNDER_REVIEW', 'REJECTED'], UNDER_REVIEW: ['SHORTLISTED', 'REJECTED'],
  SHORTLISTED: ['ACCEPTED', 'REJECTED'], ACCEPTED: [], REJECTED: [],
};
const candidatures = Array.from({ length: 12 }, (_, i) => ({
  id: `a${i + 1}`, offerId: `o${i + 1}`, offerTitle: `Stage développeur ${i + 1}`, studentId: '2',
  studentName: 'Moussa Ndiaye', status: STATUTS_CANDIDATURE[i % STATUTS_CANDIDATURE.length],
  createdAt: `2026-10-${String(i + 10).padStart(2, '0')}T09:00:00Z`,
}));
// ALUM-208 : candidatures reçues sur les offres. Celles de l'étudiant 2 apparaissent aussi dans « Mes candidatures » (ALUM-175),
// où le nouveau statut choisi par le recruteur doit se retrouver. L'offre d'une autre entreprise (offres[0]) sert au test du 403.
const LETTRE = 'Madame, Monsieur,\n\nTrès motivé par votre offre, je serais heureux de rejoindre votre équipe.\n\nCordialement.';
[
  [1, '2', 'Moussa Ndiaye', 'SUBMITTED', LETTRE, '2026-11-15T09:00:00Z'],
  [1, 'etu-aminata', 'Aminata Sow', 'UNDER_REVIEW', LETTRE, '2026-11-14T14:30:00Z'],
  [1, 'etu-cheikh', 'Cheikh Diallo', 'SHORTLISTED', undefined, '2026-11-13T08:15:00Z'],
  [2, 'etu-fatou', 'Fatou Ba', 'SUBMITTED', LETTRE, '2026-11-16T10:00:00Z'],
  [0, 'etu-ibrahima', 'Ibrahima Faye', 'SUBMITTED', LETTRE, '2026-11-12T11:00:00Z'],
  // l'offre 3 (DevOps) n'a aucune candidature : elle montre l'état vide
].forEach(([offre, studentId, studentName, status, coverLetter, createdAt], i) =>
  candidatures.push({
    id: `r${i + 1}`, offerId: offres[offre].id, offerTitle: offres[offre].title, studentId, studentName,
    cvId: studentId === 'etu-cheikh' ? undefined : randomUUID(), coverLetter, status, createdAt,
  }),
);
const propositions = [
  { id: 'p1', offerId: 'o20', offerTitle: 'Développeur Angular', studentId: '2', studentName: 'Moussa Ndiaye',
    recruiterId: '4', recruiterName: 'Ibou Ba', message: 'Votre profil correspond à notre équipe front.', status: 'PENDING', createdAt: '2026-11-10T09:00:00Z' },
  { id: 'p2', offerId: 'o21', offerTitle: 'Stage data', studentId: '2', studentName: 'Moussa Ndiaye',
    recruiterId: '1', recruiterName: 'Awa Diop', message: 'Je recommande ce stage, contactez-moi.', status: 'PENDING', createdAt: '2026-11-12T09:00:00Z' },
  { id: 'p3', offerId: 'o22', offerTitle: 'Administrateur réseau', studentId: '2', studentName: 'Moussa Ndiaye',
    recruiterId: '4', recruiterName: 'Ibou Ba', status: 'EXPIRED', createdAt: '2026-09-01T09:00:00Z' },
];

// Routes des candidatures et propositions ; renvoie true si la requête a été traitée.
function routesCandidaturesPropositions(req, res, chemin, corps) {
  if (!/^\/v1\/(applications|proposals)(\/|$)/.test(chemin)) return false;
  if (!jetonValide(req)) return erreur(res, 401, 'TOKEN_EXPIRED', 'Token expiré ou invalide.') ?? true;
  const q = new URL(req.url, 'http://mock').searchParams;
  const filtre = (cle) => (x) => !q.get(cle) || x[cle] === q.get(cle);
  if (req.method === 'GET' && chemin === '/v1/applications') {
    return envoyer(res, 200, parPage(candidatures.filter(filtre('studentId')).filter(filtre('status')), req.url)) ?? true;
  }
  if (req.method === 'GET' && chemin === '/v1/proposals') {
    return envoyer(res, 200, propositions.filter(filtre('studentId')).filter(filtre('recruiterId')).filter(filtre('status'))) ?? true;
  }
  const c = chemin.match(/^\/v1\/applications\/([^/]+)\/status$/);
  if (req.method === 'PATCH' && c) {
    const a = candidatures.find((x) => x.id === c[1]);
    if (!a) return erreur(res, 404, 'APPLICATION_NOT_FOUND', 'Candidature introuvable.') ?? true;
    const o = offres.find((x) => x.id === a.offerId);
    if (!o || !peutTraiter(req, o))
      return erreur(res, 403, 'FORBIDDEN', "Seul l'auteur de l'offre ou un administrateur peut traiter ses candidatures") ?? true;
    if (!STATUTS_CANDIDATURE.includes(corps.status))
      return erreur(res, 400, 'VALIDATION_ERROR', 'status est obligatoire et doit être un statut valide.') ?? true;
    if (!TRANSITIONS_CANDIDATURE[a.status].includes(corps.status))
      return erreur(res, 400, 'INVALID_STATUS_TRANSITION', `Transition de statut interdite : ${a.status} -> ${corps.status}`) ?? true;
    a.status = corps.status;
    console.log(`[applications] ${a.id} -> ${a.status}`);
    return envoyer(res, 200, a) ?? true;
  }
  const m = chemin.match(/^\/v1\/proposals\/([^/]+)\/status$/);
  if (req.method === 'PATCH' && m) {
    const p = propositions.find((x) => x.id === m[1]);
    if (!p) return erreur(res, 404, 'PROPOSAL_NOT_FOUND', 'Proposition introuvable.') ?? true;
    p.status = corps.status;
    console.log(`[proposals] ${p.id} -> ${p.status}`);
    return envoyer(res, 200, p) ?? true;
  }
  return false;
}

// --- CV des étudiants (ALUM-204) : seul l'étudiant de test (2) en a un ; les autres reçoivent un 404 ---
const cvs = {
  '2': { id: 'cv-2', studentId: '2', title: 'Développeur Fullstack Java/Angular', template: 'MODERN_BLUE', language: 'Français',
    skills: ['Java', 'Spring Boot', 'Angular'] },
};
function routesCv(req, res, chemin) {
  const m = chemin.match(/^\/v1\/students\/([^/]+)\/cv$/);
  if (req.method !== 'GET' || !m) return false;
  if (!jetonValide(req)) return erreur(res, 401, 'TOKEN_EXPIRED', 'Token expiré ou invalide.') ?? true;
  const cv = cvs[m[1]];
  return (cv ? envoyer(res, 200, { ...cv, hasPhoto: photosCv.has(m[1]) }) : erreur(res, 404, 'CV_NOT_FOUND', 'CV introuvable.')) ?? true;
}

// --- Photo du CV (ALUM-255/256) : PUT multipart (champ file), GET l'image, DELETE ; gardée en mémoire ---
// Corps binaire : traité avant la lecture JSON commune. Mêmes contrôles que le serveur (JPEG/PNG, 2 Mo).
const photosCv = new Map(); // id étudiant (compte) -> { type, contenu }
function routesPhotoCv(req, res, chemin) {
  const m = chemin.match(/^\/v1\/students\/([^/]+)\/cv\/photo$/);
  if (!m || !['GET', 'PUT', 'DELETE'].includes(req.method)) return false;
  if (!jetonValide(req)) return erreur(res, 401, 'TOKEN_EXPIRED', 'Token expiré ou invalide.') ?? true;
  const id = decodeURIComponent(m[1]);
  if (req.method === 'GET') {
    const photo = photosCv.get(id);
    if (!photo) return erreur(res, 404, 'PHOTO_NOT_FOUND', "Cet étudiant n'a pas de photo") ?? true;
    res.writeHead(200, { 'Content-Type': photo.type, 'Cache-Control': 'no-store', ...CORS });
    return res.end(photo.contenu) ?? true;
  }
  if (req.method === 'DELETE') {
    photosCv.delete(id);
    return envoyer(res, 204) ?? true;
  }
  const morceaux = [];
  req.on('data', (c) => morceaux.push(c));
  req.on('end', () => {
    const brut = Buffer.concat(morceaux);
    const limite = Buffer.from(`--${(req.headers['content-type'] || '').split('boundary=')[1]}`);
    const debut = brut.indexOf(limite);
    const suivant = debut === -1 ? -1 : brut.indexOf(limite, debut + limite.length);
    const partie = suivant === -1 ? Buffer.alloc(0) : brut.subarray(debut + limite.length + 2, suivant - 2);
    const finEntete = partie.indexOf('\r\n\r\n');
    const contenu = finEntete === -1 ? Buffer.alloc(0) : partie.subarray(finEntete + 4);
    if (contenu.length > 2 * 1024 * 1024) return erreur(res, 400, 'PHOTO_TOO_LARGE', 'La photo dépasse 2 Mo');
    const type = contenu.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])) ? 'image/png'
      : contenu.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ? 'image/jpeg' : null;
    if (!type) return erreur(res, 400, 'INVALID_PHOTO_FORMAT', 'Format non accepté : la photo doit être une image JPEG ou PNG');
    photosCv.set(id, { type, contenu });
    console.log(`[photo CV] ${id} : ${type}, ${contenu.length} octets`);
    envoyer(res, 204);
  });
  return true;
}

// --- Annuaires étudiants et Alumni (recherche de participants) : profils construits depuis l'annuaire des comptes ---
function routesAnnuaires(req, res, chemin) {
  const role = { '/v1/students': 'ETUDIANT', '/v1/alumni': 'ALUMNI' }[chemin];
  if (req.method !== 'GET' || !role) return false;
  if (!jetonValide(req)) return erreur(res, 401, 'TOKEN_EXPIRED', 'Token expiré ou invalide.') ?? true;
  const requete = (new URL(req.url, 'http://mock').searchParams.get('query') || '').toLowerCase();
  const liste = annuaire
    .filter((u) => u.role === role && u.status === 'ACTIF' && `${u.firstName} ${u.lastName}`.toLowerCase().includes(requete))
    .map((u) => ({
      id: `profil-${u.id}`, userId: u.id, firstName: u.firstName, lastName: u.lastName, email: u.email,
      specialty: 'Génie Logiciel', ...(role === 'ALUMNI' ? { currentPosition: 'Développeur' } : {}),
    }));
  return envoyer(res, 200, parPage(liste, req.url)) ?? true;
}

// --- Notifications (notification-messaging-service, port 8085) ---
// Chaque utilisateur a ses notifications ; une nouvelle « message reçu » arrive toutes les 45 s pour voir le compteur bouger sans recharger.
const notifications = new Map(); // email -> Notification[]
const TYPES_DEMO = [
  ['APPLICATION_STATUS_CHANGED', 'Candidature mise à jour', 'Votre candidature « Stage Java » est en cours d’examen.'],
  ['NEW_JOB_PROPOSAL', 'Nouvelle proposition', 'Ibou Ba vous propose l’offre « Dev Angular ».'],
  ['NEW_MATCHING_OFFER', 'Offre qui vous correspond', 'Une nouvelle offre correspond à votre profil.'],
  ['SYSTEM_ALERT', 'Maintenance', 'La plateforme sera indisponible dimanche de 2 h à 4 h.'],
];
let idNotification = 0;
const creerNotification = (email, type, title, content, isRead = false) => {
  const n = {
    id: `00000000-0000-4000-8000-${String(++idNotification).padStart(12, '0')}`,
    userId: utilisateurs[email].id, type, channel: 'IN_APP', title, content, isRead,
    createdAt: new Date().toISOString(),
  };
  notifications.set(email, [n, ...(notifications.get(email) ?? [])]);
  return n;
};
Object.keys(utilisateurs).forEach((email) =>
  TYPES_DEMO.forEach(([type, titre, contenu], i) => creerNotification(email, type, titre, contenu, i > 1)),
);
setInterval(() => {
  Object.keys(utilisateurs).forEach((email) =>
    creerNotification(email, 'MESSAGE_RECEIVED', 'Nouveau message', `Message de test reçu à ${new Date().toLocaleTimeString('fr-FR')}.`),
  );
  console.log('[notifications] nouveau message pour tous les comptes');
}, 45000);

// Routes du service notifications ; renvoie true si la requête a été traitée.
function routesNotifications(req, res, chemin) {
  if (!/^\/v1\/notifications(\/|$)/.test(chemin)) return false;
  if (!jetonValide(req)) return erreur(res, 401, 'TOKEN_EXPIRED', 'Token expiré ou invalide.') ?? true;
  const email = accessEmails.get((req.headers.authorization || '').replace('Bearer ', ''));
  const miennes = notifications.get(email) ?? [];
  if (req.method === 'GET' && chemin === '/v1/notifications/unread-count') {
    return envoyer(res, 200, { unreadCount: miennes.filter((n) => !n.isRead).length }) ?? true;
  }
  if (req.method === 'GET' && chemin === '/v1/notifications') {
    const nonLuesSeulement = new URL(req.url, 'http://mock').searchParams.get('unreadOnly') === 'true';
    return envoyer(res, 200, parPage(nonLuesSeulement ? miennes.filter((n) => !n.isRead) : miennes, req.url)) ?? true;
  }
  if (req.method === 'PATCH' && chemin === '/v1/notifications/read-all') {
    miennes.forEach((n) => (n.isRead = true));
    return envoyer(res, 204) ?? true;
  }
  const m = chemin.match(/^\/v1\/notifications\/([^/]+)\/read$/);
  if (req.method === 'PATCH' && m) {
    const n = miennes.find((x) => x.id === m[1]);
    if (!n) return erreur(res, 404, 'NOTIFICATION_NOT_FOUND', 'Notification introuvable.') ?? true;
    n.isRead = true;
    return envoyer(res, 200, n) ?? true;
  }
  return false;
}

// --- Groupes de discussion (service messagerie, port 8085, contrat 1.1.0) ---
// Mêmes règles que le back : OWNER/ADMIN = administrateurs, réglages, préférences personnelles, messages système.
// L'étudiant (2) est membre de g1 et g2, pas de g3 : /groupes/g3 doit afficher « Accès réservé aux membres ».
const ilYA = (jours, h, m = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - jours);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
};
const compte = (id) => annuaire.find((u) => u.id === id);
const nomDe = (id) => { const u = compte(id); return u ? `${u.firstName} ${u.lastName}` : undefined; };
const membre = (id, groupRole = 'MEMBER', joinedAt = ilYA(10, 9)) =>
  ({ userId: id, userName: nomDe(id), userRole: compte(id)?.role, groupRole, joinedAt });
const reglagesParDefaut = () => ({ onlyAdminsCanSend: false, onlyAdminsCanEditInfo: true, onlyAdminsCanAddMembers: true });
const groupes = [
  { id: 'g1', name: 'Promo GL 2025', description: 'Entraide et annonces de la promotion Génie Logiciel.', ownerId: '3',
    members: [membre('3', 'OWNER'), membre('1', 'ADMIN'), membre('2'), membre('u10'), membre('u11')],
    settings: reglagesParDefaut(), createdAt: ilYA(10, 9) },
  { id: 'g2', name: 'Club Data & IA', description: 'Veille, projets et offres autour de la data.', ownerId: '2',
    members: [membre('2', 'OWNER'), membre('1'), membre('u13')], settings: reglagesParDefaut(), createdAt: ilYA(6, 14) },
  { id: 'g3', name: 'Conseil pédagogique', description: 'Réservé aux enseignants.', ownerId: '3',
    members: [membre('3', 'OWNER'), membre('u12')], settings: reglagesParDefaut(), createdAt: ilYA(20, 8) },
  { id: 'g4', name: 'Annonces UFR SET', description: 'Informations officielles : seuls les administrateurs écrivent.', ownerId: '3',
    members: [membre('3', 'OWNER'), membre('2'), membre('1')],
    settings: { ...reglagesParDefaut(), onlyAdminsCanSend: true }, createdAt: ilYA(30, 8) },
];
let numeroMessage = 0;
const msg = (groupId, senderId, content, createdAt, type = 'TEXT', extra = {}) => ({
  id: `m${++numeroMessage}`, groupId, senderId, senderName: nomDe(senderId), type, content, deleted: false, createdAt, ...extra,
});
const vueMsgGroupe = (m) => ({ ...m, attachment: m.deleted ? undefined : vuePj(m.attachment) });
const messagesGroupes = [
  msg('g1', '3', 'Fatou Sow a créé le groupe « Promo GL 2025 »', ilYA(10, 9), 'SYSTEM'),
  msg('g1', '3', 'Bonjour à tous, bienvenue dans le groupe de la promo !', ilYA(3, 9, 5)),
  msg('g1', '1', 'Merci Madame. Je partagerai ici les offres de mon entreprise.', ilYA(3, 9, 20)),
  msg('g1', 'u10', 'Super, merci Awa !', ilYA(3, 9, 22)),
  msg('g1', '3', 'Fatou Sow a nommé Awa Diop administrateur', ilYA(3, 9, 30), 'SYSTEM'),
  msg('g1', '2', "Est-ce que quelqu'un a le planning des soutenances ?", ilYA(1, 18, 2)),
  msg('g1', '3', 'Il sera publié vendredi.', ilYA(1, 18, 30)),
  msg('g1', '3', 'Pensez à déposer vos rapports avant jeudi minuit.', ilYA(0, 8, 15)),
  msg('g1', 'u11', 'Bien noté, merci !', ilYA(0, 8, 40)),
  msg('g2', '2', 'Atelier pandas samedi à 10 h en salle 3.', ilYA(2, 11)),
  msg('g2', '1', 'Je peux venir présenter un cas réel de scoring.', ilYA(2, 12, 10)),
  msg('g3', '3', 'Réunion du conseil lundi.', ilYA(1, 10)),
  msg('g4', '3', 'Fatou Sow a modifié les réglages : seuls les administrateurs peuvent envoyer des messages', ilYA(30, 8), 'SYSTEM'),
  msg('g4', '3', 'Les inscriptions pédagogiques ferment le 30 novembre.', ilYA(4, 10)),
];
const lus = new Map(); // `${groupe}:${utilisateur}` -> date de dernière lecture
lus.set('g1:2', ilYA(1, 18, 10));
const preferences = new Map(); // `${groupe}:${utilisateur}` -> { pinned, archived, mutedUntil, mutedForever }
preferences.set('g2:2', { pinned: true, archived: false });

function routesGroupes(req, res, chemin, corps) {
  if (!/^\/v1\/messages\/groups(\/|$)/.test(chemin)) return false;
  if (!jetonValide(req)) return erreur(res, 401, 'TOKEN_EXPIRED', 'Token expiré ou invalide.') ?? true;
  const moi = utilisateurConnecte(req);
  if (moi.role === 'ENTREPRISE') return erreur(res, 403, 'FORBIDDEN', 'Groupes réservés à la communauté UASZ.') ?? true;
  const maintenant = () => new Date().toISOString();
  const moiDans = (g) => g.members.find((m) => m.userId === moi.id);
  const estAdminDe = (g) => ['OWNER', 'ADMIN'].includes(moiDans(g)?.groupRole);
  const qui = nomDe(moi.id) ?? 'Un participant';
  const systeme = (g, texte) => messagesGroupes.push(msg(g.id, moi.id, texte, maintenant(), 'SYSTEM'));
  const prefs = (g) => {
    const p = preferences.get(`${g.id}:${moi.id}`) ?? {};
    const muted = !!p.mutedForever || (!!p.mutedUntil && p.mutedUntil > maintenant());
    return { pinned: !!p.pinned, archived: !!p.archived, muted, ...(muted && !p.mutedForever ? { mutedUntil: p.mutedUntil } : {}) };
  };
  const vue = (g) => ({ ...g, preferences: prefs(g) });
  const noms = (ids) => {
    const n = ids.map((id) => nomDe(id) ?? 'un participant');
    return n.length > 1 ? `${n.slice(0, -1).join(', ')} et ${n[n.length - 1]}` : n[0];
  };
  const ajouterMembres = (g, ids = []) => {
    const ajoutes = [...new Set(ids)].filter((id) => compte(id) && !g.members.some((m) => m.userId === id));
    ajoutes.forEach((id) => g.members.push(membre(id, 'MEMBER', maintenant())));
    return ajoutes;
  };
  const nomValide = (n) => typeof n === 'string' && n.trim().length >= 3 && n.trim().length <= 100;

  if (chemin === '/v1/messages/groups') {
    if (req.method === 'GET') {
      const liste = groupes.filter(moiDans).map((g) => {
        const fil = messagesGroupes.filter((m) => m.groupId === g.id);
        const dernier = fil[fil.length - 1];
        const depuis = [lus.get(`${g.id}:${moi.id}`) ?? '', moiDans(g).joinedAt].sort().pop();
        return {
          id: g.id, name: g.name, memberCount: g.members.length,
          lastMessage: dernier?.deleted ? undefined : dernier?.content, lastMessageType: dernier?.type,
          lastMessageAttachmentKind: dernier?.deleted ? undefined : dernier?.attachment?.kind,
          lastMessageSenderName: dernier?.senderName, lastMessageTime: dernier?.createdAt ?? g.createdAt,
          unreadCount: fil.filter((m) => m.type !== 'SYSTEM' && !m.deleted && m.senderId !== moi.id && m.createdAt > depuis).length,
          preferences: prefs(g),
        };
      });
      liste.sort((a, b) => Number(b.preferences.pinned) - Number(a.preferences.pinned) || b.lastMessageTime.localeCompare(a.lastMessageTime));
      return envoyer(res, 200, liste) ?? true;
    }
    if (req.method === 'POST') {
      if (!nomValide(corps.name)) return erreur(res, 400, 'INVALID_GROUP', 'Le nom du groupe doit contenir entre 3 et 100 caractères.') ?? true;
      const g = { id: `g${Date.now()}`, name: corps.name.trim(), description: corps.description?.trim() || undefined, ownerId: moi.id,
        members: [membre(moi.id, 'OWNER', maintenant())], settings: reglagesParDefaut(), createdAt: maintenant() };
      ajouterMembres(g, corps.memberIds);
      groupes.push(g);
      systeme(g, `${qui} a créé le groupe « ${g.name} »`);
      lus.set(`${g.id}:${moi.id}`, maintenant());
      console.log(`[groupes] ${moi.id} crée ${g.id} (${g.members.length} membres)`);
      return envoyer(res, 201, vue(g)) ?? true;
    }
  }

  const m = chemin.match(/^\/v1\/messages\/groups\/([^/]+)(\/[a-z]+)?(?:\/([^/]+))?$/);
  if (!m) return false;
  const [, id, suite = '', cible] = m;
  const g = groupes.find((x) => x.id === id);
  if (!g) return erreur(res, 404, 'GROUP_NOT_FOUND', 'Groupe introuvable.') ?? true;
  const interdit = (message = "Vous n'êtes pas membre de ce groupe.") => erreur(res, 403, 'FORBIDDEN', message) ?? true;

  if (suite === '' && req.method === 'DELETE') {
    if (moiDans(g)?.groupRole !== 'OWNER' && moi.role !== 'ADMINISTRATEUR') return interdit('Suppression réservée au propriétaire.');
    groupes.splice(groupes.indexOf(g), 1);
    return envoyer(res, 204) ?? true;
  }
  const moiMembre = moiDans(g);
  if (!moiMembre) {
    console.log(`[groupes] 403 : ${moi.id} n'est pas membre de ${g.id}`);
    return interdit();
  }
  if (suite === '' && req.method === 'GET') return envoyer(res, 200, vue(g)) ?? true;
  if (suite === '' && req.method === 'PUT') {
    if (g.settings.onlyAdminsCanEditInfo && !estAdminDe(g)) return interdit('Seuls les administrateurs peuvent modifier les infos.');
    if (corps.name !== undefined && !nomValide(corps.name)) return erreur(res, 400, 'INVALID_GROUP', 'Le nom du groupe doit contenir entre 3 et 100 caractères.') ?? true;
    if (corps.name !== undefined && corps.name.trim() !== g.name) {
      g.name = corps.name.trim();
      systeme(g, `${qui} a renommé le groupe en « ${g.name} »`);
    }
    if (corps.description !== undefined && (corps.description.trim() || undefined) !== g.description) {
      g.description = corps.description.trim() || undefined;
      systeme(g, `${qui} a modifié la description du groupe`);
    }
    return envoyer(res, 200, vue(g)) ?? true;
  }
  if (suite === '/settings' && req.method === 'PATCH') {
    if (!estAdminDe(g)) return interdit('Seuls les administrateurs peuvent modifier les réglages.');
    const libelles = { onlyAdminsCanSend: 'envoyer des messages', onlyAdminsCanEditInfo: 'modifier les infos du groupe', onlyAdminsCanAddMembers: 'ajouter des participants' };
    for (const [cle, libelle] of Object.entries(libelles)) {
      if (typeof corps[cle] === 'boolean' && corps[cle] !== g.settings[cle]) {
        g.settings[cle] = corps[cle];
        systeme(g, `${qui} a modifié les réglages : ${corps[cle] ? 'seuls les administrateurs' : 'tous les participants'} peuvent ${libelle}`);
      }
    }
    return envoyer(res, 200, vue(g)) ?? true;
  }
  if (suite === '/preferences' && req.method === 'PATCH') {
    const cle = `${g.id}:${moi.id}`;
    const p = { ...(preferences.get(cle) ?? {}) };
    if (typeof corps.pinned === 'boolean') p.pinned = corps.pinned;
    if (typeof corps.archived === 'boolean') p.archived = corps.archived;
    const heures = { EIGHT_HOURS: 8, ONE_WEEK: 24 * 7 };
    if (corps.mute) {
      p.mutedForever = corps.mute === 'ALWAYS';
      p.mutedUntil = heures[corps.mute] ? new Date(Date.now() + heures[corps.mute] * 3_600_000).toISOString() : undefined;
    }
    preferences.set(cle, p);
    return envoyer(res, 200, prefs(g)) ?? true;
  }
  if (suite === '/members' && !cible && req.method === 'POST') {
    if (g.settings.onlyAdminsCanAddMembers && !estAdminDe(g)) return interdit('Seuls les administrateurs peuvent ajouter des participants.');
    if (!corps.memberIds?.length) return erreur(res, 400, 'VALIDATION_ERROR', 'memberIds est obligatoire.') ?? true;
    const ajoutes = ajouterMembres(g, corps.memberIds);
    if (ajoutes.length) systeme(g, `${qui} a ajouté ${noms(ajoutes)}`);
    return envoyer(res, 200, vue(g)) ?? true;
  }
  const visee = cible && g.members.find((x) => x.userId === cible);
  if (suite === '/members' && cible && req.method === 'PATCH') {
    if (moiMembre.groupRole !== 'OWNER') return interdit('Seul le propriétaire nomme les administrateurs.');
    if (!visee) return erreur(res, 404, 'MEMBER_NOT_FOUND', 'Membre introuvable.') ?? true;
    if (visee.groupRole === 'OWNER' || !['ADMIN', 'MEMBER'].includes(corps.groupRole)) return erreur(res, 400, 'INVALID_ROLE', 'Rôle invalide.') ?? true;
    if (visee.groupRole !== corps.groupRole) {
      visee.groupRole = corps.groupRole;
      systeme(g, corps.groupRole === 'ADMIN' ? `${qui} a nommé ${noms([cible])} administrateur` : `${qui} a retiré ${noms([cible])} des administrateurs`);
    }
    return envoyer(res, 200, vue(g)) ?? true;
  }
  if (suite === '/members' && cible && req.method === 'DELETE') {
    if (!visee) return erreur(res, 404, 'MEMBER_NOT_FOUND', 'Membre introuvable.') ?? true;
    const depart = cible === moi.id;
    const autorise = depart || moiMembre.groupRole === 'OWNER' || (moiMembre.groupRole === 'ADMIN' && visee.groupRole !== 'OWNER');
    if (!autorise) return interdit('Vous ne pouvez pas retirer ce membre.');
    g.members = g.members.filter((x) => x.userId !== cible);
    if (!g.members.length) {
      groupes.splice(groupes.indexOf(g), 1);
      return envoyer(res, 204) ?? true;
    }
    systeme(g, depart ? `${qui} a quitté le groupe` : `${qui} a retiré ${noms([cible])}`);
    if (visee.groupRole === 'OWNER') {
      const successeur = g.members.find((x) => x.groupRole === 'ADMIN') ?? g.members[0];
      successeur.groupRole = 'OWNER';
      g.ownerId = successeur.userId;
      messagesGroupes.push(msg(g.id, successeur.userId, `${nomDe(successeur.userId) ?? 'Un participant'} est maintenant propriétaire du groupe`, maintenant(), 'SYSTEM'));
    }
    return envoyer(res, 204) ?? true;
  }
  if (suite === '/messages' && !cible && req.method === 'GET') {
    // Page 0 = messages les plus récents, chaque page restituée dans l'ordre chronologique.
    const q = new URL(req.url, 'http://mock').searchParams;
    const page = Number(q.get('page') ?? 0);
    const size = Number(q.get('size') ?? 30);
    const fil = messagesGroupes.filter((x) => x.groupId === g.id).reverse();
    return envoyer(res, 200, { content: fil.slice(page * size, (page + 1) * size).reverse().map(vueMsgGroupe), totalElements: fil.length, page, size }) ?? true;
  }
  if (suite === '/messages' && !cible && req.method === 'POST') {
    if (g.settings.onlyAdminsCanSend && !estAdminDe(g)) return interdit('Seuls les administrateurs peuvent envoyer des messages dans ce groupe.');
    const { erreur: invalide, type, content, ...extra } = contenuMessage(corps, 4000);
    if (invalide) return erreur(res, 400, ...invalide) ?? true;
    const nouveau = msg(g.id, moi.id, content, maintenant(), type, extra);
    messagesGroupes.push(nouveau);
    lus.set(`${g.id}:${moi.id}`, nouveau.createdAt);
    return envoyer(res, 201, vueMsgGroupe(nouveau)) ?? true;
  }
  if (suite === '/messages' && cible && req.method === 'DELETE') {
    const message = messagesGroupes.find((x) => x.groupId === g.id && x.id === cible);
    if (!message) return erreur(res, 404, 'MESSAGE_NOT_FOUND', 'Message introuvable.') ?? true;
    if (message.type === 'SYSTEM') return erreur(res, 400, 'INVALID_MESSAGE', 'Les messages système ne peuvent pas être supprimés.') ?? true;
    if (message.senderId !== moi.id && !estAdminDe(g)) return interdit('Vous ne pouvez supprimer que vos propres messages.');
    Object.assign(message, { deleted: true, content: undefined, sticker: undefined, attachment: undefined });
    return envoyer(res, 204) ?? true;
  }
  if (suite === '/read' && req.method === 'PATCH') {
    lus.set(`${g.id}:${moi.id}`, maintenant());
    return envoyer(res, 204) ?? true;
  }
  return false;
}

// --- Pièces jointes (ALUM-261/262) : Cloudinary simulé par le mock (envoi direct, fichiers servis en mémoire) ---
const STOCKAGE_MOCK = 'http://localhost:8085';
const fichiersMock = new Map(); // publicId -> { type, contenu }
const IMAGES_PJ = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic', 'heif'];
const DOCUMENTS_PJ = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'odt', 'ods', 'odp', 'txt', 'csv', 'rtf'];
const extensionPj = (nom = '') => (nom.includes('.') ? nom.split('.').pop().toLowerCase() : '');
const reglagesPj = () => ({ enabled: true, maxImageBytes: 10485760, maxFileBytes: 10485760, maxAudioSeconds: 120,
  fileExtensions: DOCUMENTS_PJ, imageExtensions: IMAGES_PJ });
/** Vue d'une pièce jointe envoyée (comme le back : liens vers le stockage, aperçu pour une image). */
const vuePj = (a) => a && ({ kind: a.kind, fileName: a.fileName, format: a.format, sizeBytes: a.sizeBytes, durationSeconds: a.durationSeconds,
  width: a.width, height: a.height, url: `${STOCKAGE_MOCK}/mock-files/${a.publicId}`,
  previewUrl: a.kind === 'IMAGE' ? `${STOCKAGE_MOCK}/mock-files/${a.publicId}` : undefined });
/** Contenu d'un envoi (texte, sticker ou pièce jointe) ; renvoie { erreur } si la requête est invalide. */
function contenuMessage(corps, max) {
  const texte = typeof corps.content === 'string' ? corps.content.trim() : '';
  if (texte.length > max) return { erreur: ['MESSAGE_TOO_LONG', `Le message dépasse ${max} caractères.`] };
  if (corps.sticker && corps.attachment) return { erreur: ['INVALID_MESSAGE', 'Un message contient soit un sticker, soit une pièce jointe.'] };
  if (corps.sticker) {
    if (texte) return { erreur: ['INVALID_MESSAGE', "Un sticker s'envoie sans texte."] };
    if (!/^[a-z0-9-]{1,40}$/.test(corps.sticker)) return { erreur: ['INVALID_STICKER', 'Sticker inconnu.'] };
    return { type: 'STICKER', sticker: corps.sticker };
  }
  if (corps.attachment) {
    const a = corps.attachment;
    if (!fichiersMock.has(a.publicId)) return { erreur: ['INVALID_ATTACHMENT', 'Pièce jointe invalide : renvoyez le fichier.'] };
    return { type: 'ATTACHMENT', content: texte || undefined, attachment: { ...a, format: a.format ?? extensionPj(a.fileName) } };
  }
  if (!texte) return { erreur: ['EMPTY_MESSAGE', 'Le message ne peut pas être vide.'] };
  return { type: 'TEXT', content: texte };
}

function routesPiecesJointes(req, res, chemin, corps) {
  if (!/^\/v1\/messages\/attachments\//.test(chemin)) return false;
  if (!jetonValide(req)) return erreur(res, 401, 'TOKEN_EXPIRED', 'Token expiré ou invalide.') ?? true;
  const moi = utilisateurConnecte(req);
  if (req.method === 'GET' && chemin === '/v1/messages/attachments/settings') return envoyer(res, 200, reglagesPj()) ?? true;
  if (req.method === 'POST' && chemin === '/v1/messages/attachments/uploads') {
    const ext = extensionPj(corps.fileName);
    const acceptees = { IMAGE: IMAGES_PJ, FILE: DOCUMENTS_PJ }[corps.kind];
    if (acceptees && !acceptees.includes(ext)) return erreur(res, 400, 'UNSUPPORTED_FILE_TYPE', `Type de fichier non accepté : .${ext || 'sans extension'}`) ?? true;
    const rt = { IMAGE: 'image', AUDIO: 'video', FILE: 'raw' }[corps.kind];
    const publicId = `alumni-uasz/messages/${moi.id}/${randomUUID()}${corps.kind === 'FILE' ? `.${ext}` : ''}`;
    return envoyer(res, 200, { uploadUrl: `${STOCKAGE_MOCK}/mock-cloudinary/${rt}/upload`, apiKey: 'mock', timestamp: Math.floor(Date.now() / 1000),
      signature: 'mock', publicId, type: 'authenticated', overwrite: false,
      allowedFormats: corps.kind === 'FILE' ? undefined : (corps.kind === 'IMAGE' ? IMAGES_PJ : ['webm', 'ogg', 'mp4', 'm4a']).join(',') }) ?? true;
  }
  return false;
}

/** Envoi direct « Cloudinary » (multipart) et lecture des fichiers : corps binaire, traité avant le JSON. */
function routesStockageMock(req, res, chemin) {
  const fichier = chemin.match(/^\/mock-files\/(.+)$/);
  if (req.method === 'GET' && fichier) {
    const f = fichiersMock.get(decodeURIComponent(fichier[1]));
    if (!f) return envoyer(res, 404) ?? true;
    res.writeHead(200, { 'Content-Type': f.type, 'Content-Length': f.contenu.length, ...CORS });
    return res.end(f.contenu) ?? true;
  }
  if (req.method !== 'POST' || !/^\/mock-cloudinary\/(image|video|raw)\/upload$/.test(chemin)) return false;
  const morceaux = [];
  req.on('data', (c) => morceaux.push(c));
  req.on('end', () => {
    const brut = Buffer.concat(morceaux);
    const limite = Buffer.from(`--${(req.headers['content-type'] || '').split('boundary=')[1]}`);
    const champs = {};
    let debut = brut.indexOf(limite);
    while (debut !== -1) {
      const suivant = brut.indexOf(limite, debut + limite.length);
      if (suivant === -1) break;
      const partie = brut.subarray(debut + limite.length + 2, suivant - 2);
      const finEntete = partie.indexOf('\r\n\r\n');
      const entete = partie.subarray(0, finEntete).toString();
      const nom = entete.match(/name="([^"]+)"/)?.[1];
      champs[nom] = { entete, valeur: partie.subarray(finEntete + 4) };
      debut = suivant;
    }
    const publicId = champs.public_id?.valeur.toString();
    const fichierRecu = champs.file;
    if (!publicId || !fichierRecu) return envoyer(res, 400, { error: { message: 'Fichier manquant' } });
    const type = fichierRecu.entete.match(/Content-Type: (.+)/i)?.[1].trim() || 'application/octet-stream';
    const nomFichier = fichierRecu.entete.match(/filename="([^"]*)"/)?.[1] ?? '';
    fichiersMock.set(publicId, { type, contenu: fichierRecu.valeur });
    console.log(`[stockage] ${publicId} (${fichierRecu.valeur.length} octets)`);
    envoyer(res, 200, { public_id: publicId, version: Math.floor(Date.now() / 1000), signature: 'mock',
      format: chemin.includes('/raw/') ? undefined : extensionPj(nomFichier) || type.split('/')[1]?.split(';')[0], bytes: fichierRecu.valeur.length });
  });
  return true;
}

// --- Messagerie privée (service notification-messaging, port 8085) ---
const msgMinutes = (n) => new Date(Date.now() - n * 60000).toISOString();
const messagesPrives = [
  { id: 'm1', senderId: '1', recipientId: '2', content: 'Bonjour Moussa, as-tu vu le stage chez Orange ?', isRead: true, createdAt: msgMinutes(120) },
  { id: 'm2', senderId: '2', recipientId: '1', content: 'Bonjour Awa, non pas encore, tu peux me donner le lien ?', isRead: true, createdAt: msgMinutes(110) },
  { id: 'm3', senderId: '1', recipientId: '2', content: 'Je te le renvoie ce soir. Bonne chance pour ta candidature !', isRead: false, createdAt: msgMinutes(30) },
  { id: 'm4', senderId: '4', recipientId: '2', content: 'Bonjour, votre profil nous intéresse.', isRead: false, createdAt: msgMinutes(15) },
];
const msgUtilisateur = (id) => Object.values(utilisateurs).find((u) => u.id === id);
const msgNom = (u) => `${u.firstName} ${u.lastName}`;
const msgMoi = (req) => utilisateurs[accessEmails.get((req.headers.authorization || '').replace('Bearer ', ''))]?.id;
const msgEnrichir = (m) => ({
  ...m,
  type: m.type ?? 'TEXT',
  attachment: m.deleted ? undefined : vuePj(m.attachment),
  senderName: msgNom(msgUtilisateur(m.senderId)),
  recipientName: msgNom(msgUtilisateur(m.recipientId)),
});
const msgEntre = (a, b) => (m) =>
  (m.senderId === a && m.recipientId === b) || (m.senderId === b && m.recipientId === a);

// Routes de la messagerie privée ; renvoie true si la requête a été traitée.
// L'historique est renvoyé du plus récent au plus ancien (page 0 = les derniers messages).
function routesMessagerie(req, res, chemin, corps) {
  if (!/^\/v1\/messages\/conversations(\/|$)/.test(chemin)) return false;
  if (!jetonValide(req)) return erreur(res, 401, 'TOKEN_EXPIRED', 'Token expiré ou invalide.') ?? true;
  const moi = msgMoi(req);

  if (req.method === 'GET' && chemin === '/v1/messages/conversations') {
    const autres = new Set(
      messagesPrives
        .filter((m) => m.senderId === moi || m.recipientId === moi)
        .map((m) => (m.senderId === moi ? m.recipientId : m.senderId)),
    );
    const liste = [...autres]
      .map((id) => {
        const fil = messagesPrives.filter(msgEntre(moi, id));
        const dernier = fil.reduce((a, b) => (a.createdAt > b.createdAt ? a : b));
        const autre = msgUtilisateur(id);
        return {
          recipientId: id,
          recipientName: msgNom(autre),
          recipientRole: autre.role,
          lastMessage: dernier.content,
          lastMessageSenderId: dernier.senderId,
          lastMessageType: dernier.type ?? 'TEXT',
          lastMessageAttachmentKind: dernier.attachment?.kind,
          lastMessageTime: dernier.createdAt,
          unreadCount: fil.filter((m) => m.senderId === id && !m.isRead).length,
        };
      })
      .sort((a, b) => b.lastMessageTime.localeCompare(a.lastMessageTime));
    return envoyer(res, 200, liste) ?? true;
  }

  const m = chemin.match(/^\/v1\/messages\/conversations\/([^/]+)(\/read)?$/);
  if (!m) return false;
  const autreId = m[1];

  if (req.method === 'PATCH' && m[2]) {
    messagesPrives.filter((x) => x.senderId === autreId && x.recipientId === moi).forEach((x) => (x.isRead = true));
    return envoyer(res, 204) ?? true;
  }
  if (req.method === 'GET' && !m[2]) {
    if (!msgUtilisateur(autreId)) return erreur(res, 404, 'USER_NOT_FOUND', 'Utilisateur introuvable.') ?? true;
    const fil = messagesPrives.filter(msgEntre(moi, autreId)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const page = parPage(fil, req.url);
    return envoyer(res, 200, { ...page, content: page.content.map(msgEnrichir) }) ?? true;
  }
  if (req.method === 'POST' && !m[2]) {
    const contenu = contenuMessage(corps, 5000);
    if (contenu.erreur) return erreur(res, 400, ...contenu.erreur) ?? true;
    if (autreId === moi || !msgUtilisateur(autreId))
      return erreur(res, 400, 'INVALID_RECIPIENT', 'Destinataire invalide.') ?? true;
    const nouveau = { id: `p${messagesPrives.length + 1}`, senderId: moi, recipientId: autreId, ...contenu, isRead: false, createdAt: new Date().toISOString() };
    messagesPrives.push(nouveau);
    console.log(`[messages] ${moi} -> ${autreId}`);
    return envoyer(res, 201, msgEnrichir(nouveau)) ?? true;
  }
  return false;
}

const traiter = (req, res) => {
    if (req.method === 'OPTIONS') return envoyer(res, 204);
    if (routesStockageMock(req, res, req.url.split('?')[0])) return;
    if (routesPhotoCv(req, res, req.url.split('?')[0])) return;
    let brut = '';
    req.on('data', (c) => (brut += c));
    req.on('end', () => {
      const corps = brut ? JSON.parse(brut) : {};
      const chemin = req.url.split('?')[0];

      if (routesAdmin(req, res, chemin, corps)) return;
      if (routesMessagerie(req, res, chemin, corps)) return;
      if (routesAnnuaire(req, res, chemin, corps)) return;
      if (routesOffres(req, res, chemin, corps)) return;
      if (routesCandidaturesPropositions(req, res, chemin, corps)) return;
      if (routesAnnuaires(req, res, chemin)) return;
      if (routesCv(req, res, chemin)) return;
      if (routesNotifications(req, res, chemin)) return;
      if (routesGroupes(req, res, chemin, corps)) return;
      if (routesPiecesJointes(req, res, chemin, corps)) return;

      if (req.method === 'POST' && chemin === '/v1/auth/login') {
        const u = utilisateurs[corps.email];
        if (!u || (u.motDePasse ?? MOT_DE_PASSE) !== corps.password) {
          return erreur(res, 401, 'BAD_CREDENTIALS', 'Email ou mot de passe incorrect.');
        }
        if (u.status === 'EN_ATTENTE') {
          return erreur(res, 403, 'ACCOUNT_NOT_ACTIVATED', 'Compte non activé.');
        }
        console.log(`[login] ${corps.email}`);
        return envoyer(res, 200, emettre(corps.email));
      }

      if (req.method === 'POST' && chemin === '/v1/auth/refresh-token') {
        const email = refreshValides.get(corps.refreshToken);
        if (!email) {
          console.log('[refresh] REFUSÉ (token inconnu ou déjà utilisé)');
          return erreur(res, 401, 'INVALID_REFRESH_TOKEN', 'Session expirée, reconnectez-vous.');
        }
        refreshValides.delete(corps.refreshToken);
        console.log(`[refresh] OK pour ${email}`);
        return envoyer(res, 200, emettre(email));
      }

      if (req.method === 'POST' && chemin === '/v1/auth/logout') {
        refreshValides.delete(corps.refreshToken);
        console.log('[logout]');
        return envoyer(res, 200, { message: 'Déconnecté' });
      }

      if (req.method === 'POST' && chemin === '/v1/auth/register') {
        const { firstName, lastName, email, password, role } = corps;
        if (!firstName || !lastName || !email || !role || !password || password.length < 8) {
          return erreur(res, 400, 'VALIDATION_ERROR', 'Données invalides.');
        }
        if (utilisateurs[email]) return erreur(res, 409, 'EMAIL_ALREADY_USED', 'Email déjà utilisé.');
        const id = String(Object.keys(utilisateurs).length + 1);
        utilisateurs[email] = { id, firstName, lastName, role, status: 'EN_ATTENTE', motDePasse: password };
        const token = `conf-${++compteur}`;
        jetonsConfirmation.set(token, email);
        console.log(`[email] Confirmation pour ${email} : ${FRONT}/confirmation-email?token=${token}`);
        return envoyer(res, 201, { id, firstName, lastName, email, role, status: 'EN_ATTENTE' });
      }

      if (req.method === 'POST' && chemin === '/v1/auth/confirm-email') {
        const email = jetonsConfirmation.get(corps.token);
        if (!email) return erreur(res, 400, 'INVALID_TOKEN', 'Lien invalide ou expiré.');
        utilisateurs[email].status = 'ACTIF';
        jetonsConfirmation.delete(corps.token);
        return envoyer(res, 200, { message: 'Compte activé.' });
      }

      if (req.method === 'POST' && chemin === '/v1/auth/resend-confirmation') {
        const u = utilisateurs[corps.email];
        if (u && u.status !== 'EN_ATTENTE') return erreur(res, 409, 'ALREADY_ACTIVATED', 'Compte déjà activé.');
        if (u) {
          const token = `conf-${++compteur}`;
          jetonsConfirmation.set(token, corps.email);
          console.log(`[email] Confirmation pour ${corps.email} : ${FRONT}/confirmation-email?token=${token}`);
        }
        return envoyer(res, 200, { message: 'Email renvoyé si le compte existe.' });
      }

      if (req.method === 'POST' && chemin === '/v1/auth/forgot-password') {
        if (utilisateurs[corps.email]) {
          const token = `rst-${++compteur}`;
          jetonsReset.set(token, corps.email);
          console.log(`[email] Réinitialisation pour ${corps.email} : ${FRONT}/reinitialisation-mot-de-passe?token=${token}`);
        }
        return envoyer(res, 200, { message: 'Si un compte existe, un email a été envoyé.' });
      }

      if (req.method === 'POST' && chemin === '/v1/auth/reset-password') {
        const email = jetonsReset.get(corps.token);
        if (!email) return erreur(res, 400, 'INVALID_TOKEN', 'Lien invalide ou expiré.');
        if (!corps.newPassword || corps.newPassword.length < 8 || !/\d/.test(corps.newPassword)) {
          return erreur(res, 422, 'WEAK_PASSWORD', 'Mot de passe non conforme.');
        }
        utilisateurs[email].motDePasse = corps.newPassword;
        jetonsReset.delete(corps.token);
        return envoyer(res, 200, { message: 'Mot de passe réinitialisé.' });
      }

      const m = chemin.match(/^\/v1\/users\/(.+)$/);
      if (req.method === 'GET' && m) {
        const token = (req.headers.authorization || '').replace('Bearer ', '');
        const expire = accessValides.get(token);
        if (!expire || expire < Date.now()) {
          console.log(`[users] 401 (token ${token || 'absent'})`);
          return erreur(res, 401, 'TOKEN_EXPIRED', 'Token expiré ou invalide.');
        }
        const [email, u] = Object.entries(utilisateurs).find(([, v]) => v.id === m[1]) ?? [];
        if (!u) return erreur(res, 404, 'USER_NOT_FOUND', 'Utilisateur introuvable.');
        console.log(`[users] 200 pour ${email}`);
        const { motDePasse, ...publicUser } = u;
        return envoyer(res, 200, { ...publicUser, email, status: 'ACTIF' });
      }

      return erreur(res, 404, 'NOT_FOUND', 'Route inconnue.');
    });
};

// Un même mock sert les cinq services (ports par défaut des contrats : user 8081, alumni 8082, offres 8083, analytics 8084, messagerie 8085)
[8081, 8082, 8083, 8084, 8085].forEach((port) =>
  http
    .createServer(traiter)
    .listen(port, () => console.log(`Mock API sur http://localhost:${port}/v1 (mot de passe : ${MOT_DE_PASSE})`)),
);
