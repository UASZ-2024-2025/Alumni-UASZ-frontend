import { User } from '../../../api/generes/utilisateurs/model/user';
import {
  couleurStatut, graduations, horodatage, inscriptionsParMois, nouveauxComptes, parDateDecroissante, serieMensuelle, tauxBorne, teinteRole,
} from './calculs';

const compte = (role: User['role'], createdAt?: string): User => ({ role, createdAt });
// 30 novembre 2026, 10 h (heure locale)
const REFERENCE = new Date(2026, 10, 30, 10);

describe('calculs du tableau de bord', () => {
  const comptes: User[] = [
    compte('ALUMNI', '2026-01-15T09:00:00'),
    compte('ETUDIANT', '2026-01-20T09:00:00'),
    compte('ETUDIANT', '2026-11-02T09:00:00'),
    compte('ENTREPRISE', '2026-11-29T09:00:00'),
    compte('ENSEIGNANT', '2026-11-10T09:00:00'), // rôle non suivi
    compte('ALUMNI', '2025-12-31T09:00:00'), // année précédente
    compte('ALUMNI', '2026-12-05T09:00:00'), // après la date de référence
    compte('ETUDIANT'), // sans date
  ];

  describe('inscriptionsParMois', () => {
    const mois = inscriptionsParMois(comptes, REFERENCE);

    it("couvre janvier à novembre de l'année de référence", () => {
      expect(mois.map((m) => m.libelle)).toEqual(['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov']);
    });

    it('compte par rôle suivi, sans les autres rôles, les autres années, le futur ni les dates absentes', () => {
      expect(mois[0]).toEqual({ libelle: 'Jan', total: 2, parRole: { ALUMNI: 1, ETUDIANT: 1, ENTREPRISE: 0 } });
      expect(mois[10]).toEqual({ libelle: 'Nov', total: 2, parRole: { ALUMNI: 0, ETUDIANT: 1, ENTREPRISE: 1 } });
      expect(mois.reduce((t, m) => t + m.total, 0)).toBe(4);
    });
  });

  it('serieMensuelle : derniers mois, le mois courant en dernier, filtrable par rôle', () => {
    expect(serieMensuelle(comptes, REFERENCE, 3)).toEqual([0, 0, 3]);
    expect(serieMensuelle(comptes, REFERENCE, 12, 'ALUMNI')).toEqual([1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it('nouveauxComptes : fenêtre glissante en jours, sans le futur', () => {
    expect(nouveauxComptes(comptes, REFERENCE, 30)).toBe(3);
    expect(nouveauxComptes(comptes, REFERENCE, 30, 'ENTREPRISE')).toBe(1);
    expect(nouveauxComptes(comptes, REFERENCE, 2)).toBe(1);
  });

  it('parDateDecroissante : le plus récent en premier, les comptes sans date en dernier', () => {
    const tries = parDateDecroissante(comptes);
    expect(tries[0].createdAt).toBe('2026-12-05T09:00:00');
    expect(tries.at(-1)!.createdAt).toBeUndefined();
  });

  it('graduations : cinq paliers entiers réguliers couvrant le maximum', () => {
    expect(graduations(1)).toEqual([4, 3, 2, 1, 0]);
    expect(graduations(9)).toEqual([12, 9, 6, 3, 0]);
    expect(graduations(0)).toEqual([4, 3, 2, 1, 0]);
  });

  it('tauxBorne : borne à [0, 100], arrondit au dixième, garde « absent »', () => {
    expect(tauxBorne(68.44)).toBe(68.4);
    expect(tauxBorne(120)).toBe(100);
    expect(tauxBorne(-3)).toBe(0);
    expect(tauxBorne(undefined)).toBeUndefined();
    expect(tauxBorne(null)).toBeUndefined();
  });

  it('horodatage : 0 pour une date absente ou illisible', () => {
    expect(horodatage(undefined)).toBe(0);
    expect(horodatage('pas une date')).toBe(0);
  });

  it('couleurs : variables de la charte, avec repli neutre', () => {
    expect(teinteRole('ALUMNI').plein).toBe('var(--g8)');
    expect(teinteRole('INCONNU').plein).toBe('var(--gris-clair)');
    expect(couleurStatut('SUSPENDU')).toBe('var(--statut-suspendu)');
    expect(couleurStatut(undefined)).toBe('var(--statut-inactif)');
  });
});
