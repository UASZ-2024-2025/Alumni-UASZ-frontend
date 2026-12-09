import { describe, expect, it } from 'vitest';
import { CvResponse } from '../../../api/generes/alumni/model/cvResponse';
import { ageCv, autreVersion, contactsCv, cvInitial, depuisCvEnregistre, informationsPersonnelles, initialesCv, MODELE_PAR_DEFAUT, MODELES_CV, modeleCv, modelesDeLangue, nomFichierPdf, periode, realisations, titreEtudiant, traduire, versRequeteCv } from './cv.modele';

describe('modèles de CV', () => {
  it('propose au moins trois modèles, aux codes distincts', () => {
    const codes = MODELES_CV.map((m) => m.code);
    expect(codes.length).toBeGreaterThanOrEqual(3);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('désigne ses couleurs par des variables de la charte, jamais par une valeur', () => {
    for (const m of MODELES_CV) expect(m.accent).toMatch(/^--[a-z0-9-]+$/);
  });

  it('retrouve un modèle par son code', () => {
    expect(modeleCv('CLASSIC').code).toBe('CLASSIC');
    expect(modeleCv('UASZ_VERT').libelle).toBe('UASZ (vert)');
  });

  it.each([undefined, null, '', 'INCONNU'])('un code « %s » donne le modèle par défaut', (code) => {
    expect(modeleCv(code).code).toBe(MODELE_PAR_DEFAUT);
  });
});

describe('modèle choisi : enregistrement et relecture', () => {
  const base = cvInitial(null, null);
  const cv = (template?: string, language = 'Français') => ({ title: 'Dev', template, language }) as CvResponse;

  it('un nouveau CV démarre sur le modèle par défaut', () => {
    expect(base.modele).toBe(MODELE_PAR_DEFAUT);
  });

  it.each(MODELES_CV.map((m) => [m.code, m.langue]))('retrouve le modèle %s enregistré (CV %s)', (code, langue) => {
    expect(depuisCvEnregistre(cv(code, langue), base).modele).toBe(code);
  });

  it('envoie le modèle choisi au back (champ template)', () => {
    expect(versRequeteCv({ ...base, titre: 'Dev', modele: 'CLASSIC' }).template).toBe('CLASSIC');
  });

  it('un modèle inconnu du front est remplacé par le modèle par défaut', () => {
    expect(depuisCvEnregistre(cv('ANCIEN_MODELE'), base).modele).toBe(MODELE_PAR_DEFAUT);
  });

  it('sans modèle enregistré, garde celui du CV de départ', () => {
    expect(depuisCvEnregistre(cv(undefined), { ...base, modele: 'UASZ_VERT' }).modele).toBe('UASZ_VERT');
  });
});

describe('titre du CV et téléphone (ALUM-271)', () => {
  const profil = { specialty: 'Génie Logiciel' } as Parameters<typeof cvInitial>[1];

  it('accorde le titre au genre du compte, forme inclusive sinon', () => {
    expect(cvInitial({ gender: 'FEMALE' } as Parameters<typeof cvInitial>[0], profil).titre).toBe('Étudiante en Génie Logiciel');
    expect(cvInitial({ gender: 'MALE' } as Parameters<typeof cvInitial>[0], profil).titre).toBe('Étudiant en Génie Logiciel');
    expect(cvInitial(null, profil).titre).toBe('Étudiant(e) en Génie Logiciel');
    expect(titreEtudiant(null)).toBe('Étudiant(e)');
  });

  it('montre le téléphone par défaut, le masque sur demande, et enregistre ce choix', () => {
    const base = { ...cvInitial({ phone: '770000000' } as Parameters<typeof cvInitial>[0], null), email: 'a@uasz.sn' };
    expect(contactsCv(base)).toEqual(['a@uasz.sn', '770000000']);
    expect(contactsCv({ ...base, afficherTelephone: false })).toEqual(['a@uasz.sn']);

    const relu = depuisCvEnregistre({ showPhone: false } as CvResponse, base);
    expect(relu.afficherTelephone).toBe(false);
    expect(depuisCvEnregistre({} as CvResponse, base).afficherTelephone).toBe(true);
    expect(versRequeteCv({ ...base, titre: 'CV', afficherTelephone: false }).showPhone).toBe(false);
  });

  it('ne prend que des lettres pour les initiales', () => {
    expect(initialesCv({ prenom: '(Awa)', nom: '1Diop' })).toBe('AD');
    expect(initialesCv({ prenom: '', nom: '' })).toBe('CV');
  });
});

describe('CV français et anglais (ALUM-272)', () => {
  const base = { ...cvInitial(null, null), prenom: 'Awa', nom: 'Ndiaye' };

  it('propose à chaque langue ses propres modèles', () => {
    expect(modelesDeLangue('Français').map((m) => m.code)).toEqual(['MODERN_BLUE', 'UASZ_VERT', 'CLASSIC']);
    expect(modelesDeLangue('Anglais').map((m) => m.code)).toEqual(['RESUME_CLASSIC', 'RESUME_MODERN']);
    // un modèle français ne s'applique pas à un CV anglais
    expect(modeleCv('CLASSIC', 'Anglais').code).toBe('RESUME_CLASSIC');
    expect(modeleCv('RESUME_MODERN', 'Français').code).toBe(MODELE_PAR_DEFAUT);
  });

  it('écrit les dates « Sep 2024 – Present » en anglais', () => {
    expect(periode('2024-09-01', '', 'Anglais')).toBe('Sep 2024 – Present');
  });

  it('montre âge, nationalité et permis sur le CV français seulement', () => {
    const fr = { ...base, dateNaissance: '2001-12-09', nationalite: 'Sénégalaise', permis: 'Permis B' };
    expect(ageCv('2001-12-09', new Date(2026, 11, 8))).toBe(24);
    expect(ageCv('2001-12-08', new Date(2026, 11, 8))).toBe(25);
    expect(ageCv('', new Date())).toBeNull();
    expect(informationsPersonnelles(fr)).toEqual([expect.stringMatching(/^\d+ ans$/), 'Nationalité : Sénégalaise', 'Permis B']);
    expect(informationsPersonnelles({ ...fr, langue: 'Anglais' })).toEqual([]);
    const requete = versRequeteCv({ ...fr, titre: 'Dev', langue: 'Anglais', modele: 'RESUME_CLASSIC' });
    expect([requete.birthDate, requete.nationality, requete.drivingLicence]).toEqual([undefined, undefined, undefined]);
    expect(versRequeteCv({ ...fr, titre: 'Dev' }).birthDate).toBe('2001-12-09');
  });

  it('découpe les réalisations en puces', () => {
    expect(realisations('- Built APIs\n\n• Led a team\n  Shipped')).toEqual(['Built APIs', 'Led a team', 'Shipped']);
  });

  it('pré-remplit la version anglaise sans photo ni informations personnelles, résumé à écrire', () => {
    const fr = {
      ...base, titre: 'Étudiante en Génie logiciel', resume: 'Bonjour', photo: 'data:image/png;base64,x',
      dateNaissance: '2001-12-09', nationalite: 'Sénégalaise', permis: 'B',
      experiences: [{ companyName: 'Sonatel', position: 'Stagiaire', startDate: '2024-09-01', endDate: '', description: 'API' }],
      langues: [{ language: 'Anglais', proficiency: 'Courant' }],
    };
    const en = autreVersion(fr, 'Anglais');
    expect(en).toMatchObject({
      langue: 'Anglais', modele: 'RESUME_CLASSIC', titre: 'Génie logiciel student', resume: '', photo: null,
      dateNaissance: '', nationalite: '', permis: '',
    });
    expect(en.experiences[0]).toMatchObject({ position: 'Intern', companyName: 'Sonatel', description: 'API' });
    expect(en.langues).toEqual([{ language: 'English', proficiency: 'Fluent' }]);
    expect(traduire('Fluent', 'Français')).toBe('Courant');
    expect(traduire('Inconnu', 'Anglais')).toBe('Inconnu');
    expect(autreVersion(en, 'Français').modele).toBe(MODELE_PAR_DEFAUT);
  });

  it('nomme le PDF anglais « Resume »', () => {
    expect(nomFichierPdf({ ...base, langue: 'Anglais' })).toMatch(/^Resume/);
    expect(nomFichierPdf(base)).toMatch(/^CV/);
  });
});
