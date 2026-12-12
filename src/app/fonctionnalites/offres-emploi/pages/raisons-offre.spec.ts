import { estNouvelle, libelleCloture, libellePublication, ligneContexte, raisons } from './raisons-offre';

// 12/12/2026 à 23 h, heure locale : les dates se comparent en jours calendaires, pas en millisecondes
const AUJOURDHUI = new Date(2026, 11, 12, 23, 0);
const ilYa = (jours: number, heure = 10) => new Date(2026, 11, 12 - jours, heure, 0).toISOString();

describe('raisons-offre', () => {
  describe('raisons', () => {
    it('compte les compétences communes', () => {
      expect(raisons({ matchingSkills: ['Java', 'Docker', 'Spring Boot'], missingSkills: ['Kubernetes'] })).toContain(
        '3 compétences sur 4 correspondent à votre profil',
      );
    });

    it('accorde au singulier', () => {
      expect(raisons({ matchingSkills: ['Java'], missingSkills: [] })).toContain(
        '1 compétence sur 1 correspond à votre profil',
      );
    });

    it("n'affiche pas de ligne compétences si aucune ne correspond", () => {
      expect(raisons({ matchingSkills: [], missingSkills: ['Java', 'Spring'], matchingInterests: ['Cloud'] })).toEqual([
        "Correspond à vos centres d'intérêt : Cloud",
      ]);
    });

    it("n'affiche pas de ligne compétences si l'offre n'en exige pas", () => {
      expect(raisons({ matchingSkills: [], missingSkills: [], matchingInterests: ['Cloud'] })).toEqual([
        "Correspond à vos centres d'intérêt : Cloud",
      ]);
    });

    it('liste les centres d’intérêt retrouvés', () => {
      expect(raisons({ matchingInterests: ['Cloud', 'Microservices'] })).toEqual([
        "Correspond à vos centres d'intérêt : Cloud, Microservices",
      ]);
    });

    it('mentionne la disponibilité seulement si elle correspond', () => {
      expect(raisons({ availabilityMatch: true })).toEqual(['Vous êtes disponible pour ce type d’offre']);
      expect(raisons({ availabilityMatch: false })).toEqual([]);
    });

    it('garde l’ordre compétences, intérêts, disponibilité', () => {
      expect(
        raisons({ matchingSkills: ['Java'], missingSkills: ['Go'], matchingInterests: ['Cloud'], availabilityMatch: true }),
      ).toEqual([
        '1 compétence sur 2 correspond à votre profil',
        "Correspond à vos centres d'intérêt : Cloud",
        'Vous êtes disponible pour ce type d’offre',
      ]);
    });
  });

  describe('ligneContexte', () => {
    it('assemble entreprise, lieu, mode et type', () => {
      expect(ligneContexte({ companyName: 'Sonatel', location: 'Dakar', remoteType: 'HYBRID', offerType: 'JOB' })).toBe(
        'Sonatel · Dakar · Hybride · Emploi',
      );
    });

    it('omet les éléments absents', () => {
      expect(ligneContexte({ companyName: 'Sonatel', remoteType: 'REMOTE', offerType: 'INTERNSHIP' })).toBe(
        'Sonatel · Télétravail · Stage',
      );
      expect(ligneContexte({ remoteType: 'ON_SITE' })).toBe('Sur site');
    });
  });

  describe('estNouvelle', () => {
    it("vaut vrai jusqu'à 7 jours", () => {
      expect(estNouvelle({ publishedAt: ilYa(7) }, AUJOURDHUI)).toBe(true);
      expect(estNouvelle({ publishedAt: ilYa(8) }, AUJOURDHUI)).toBe(false);
      expect(estNouvelle({}, AUJOURDHUI)).toBe(false);
    });
  });

  describe('libellePublication', () => {
    it("dit aujourd'hui, hier ou il y a N jours", () => {
      expect(libellePublication({ publishedAt: ilYa(0, 1) }, AUJOURDHUI)).toBe("Publiée aujourd'hui");
      expect(libellePublication({ publishedAt: ilYa(1, 23) }, AUJOURDHUI)).toBe('Publiée hier');
      expect(libellePublication({ publishedAt: ilYa(12) }, AUJOURDHUI)).toBe('Publiée il y a 12 jours');
      expect(libellePublication({}, AUJOURDHUI)).toBeNull();
    });
  });

  describe('libelleCloture', () => {
    it("dit « Clôture aujourd'hui » le jour même, même à 23 h", () => {
      expect(libelleCloture({ deadline: '2026-12-12' }, AUJOURDHUI)).toBe("Clôture aujourd'hui");
    });

    it('dit demain, puis dans N jours, et rien au-delà de 7 jours', () => {
      expect(libelleCloture({ deadline: '2026-12-13' }, AUJOURDHUI)).toBe('Clôture demain');
      expect(libelleCloture({ deadline: '2026-12-17' }, AUJOURDHUI)).toBe('Clôture dans 5 jours');
      expect(libelleCloture({ deadline: '2026-12-19' }, AUJOURDHUI)).toBe('Clôture dans 7 jours');
      expect(libelleCloture({ deadline: '2026-12-20' }, AUJOURDHUI)).toBeNull();
      expect(libelleCloture({}, AUJOURDHUI)).toBeNull();
    });
  });
});
