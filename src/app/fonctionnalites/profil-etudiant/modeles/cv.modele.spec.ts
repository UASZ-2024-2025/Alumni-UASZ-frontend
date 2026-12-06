import { describe, expect, it } from 'vitest';
import { CvResponse } from '../../../api/generes/alumni/model/cvResponse';
import { contactsCv, cvInitial, depuisCvEnregistre, initialesCv, MODELE_PAR_DEFAUT, MODELES_CV, modeleCv, titreEtudiant, versRequeteCv } from './cv.modele';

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
  const cv = (template?: string) => ({ title: 'Dev', template, language: 'Français' }) as CvResponse;

  it('un nouveau CV démarre sur le modèle par défaut', () => {
    expect(base.modele).toBe(MODELE_PAR_DEFAUT);
  });

  it.each(MODELES_CV.map((m) => m.code))('retrouve le modèle %s enregistré', (code) => {
    expect(depuisCvEnregistre(cv(code), base).modele).toBe(code);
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
