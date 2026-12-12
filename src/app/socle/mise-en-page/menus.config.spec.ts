import { MENUS, PROFILS } from './menus.config';

describe('MENUS.ENSEIGNANT (ALUM-269)', () => {
  it('contient Statistiques et Promotions', () => {
    expect(MENUS.ENSEIGNANT).toContainEqual({ libelle: 'Statistiques', chemin: '/statistiques', section: 'Mon espace' });
    expect(MENUS.ENSEIGNANT).toContainEqual({ libelle: 'Promotions', chemin: '/promotions', section: 'Mon espace' });
  });
});

describe('Navigation (ALUM-277)', () => {
  const tous = Object.values(MENUS).flat();

  it('ne dit plus « Correspondances » : « Recommandations » mène à /recommandations', () => {
    expect(tous.some((e) => /correspondance/i.test(e.libelle) || e.chemin.includes('correspondances'))).toBe(false);
    expect(MENUS.ETUDIANT).toContainEqual({ libelle: 'Recommandations', court: 'Pour vous', chemin: '/recommandations', section: 'Mon espace' });
  });

  it('retire les profils du menu : ils s’ouvrent depuis l’avatar', () => {
    expect(tous.some((e) => e.libelle === 'Profil étudiant' || e.libelle === 'Profil Alumni')).toBe(false);
    expect(PROFILS.ETUDIANT).toBe('/mon-espace/profil');
    expect(PROFILS.ALUMNI).toBe('/espace-alumni/profil');
    expect(PROFILS.ENTREPRISE).toBe('/entreprise/ma-fiche');
  });

  it('ne contient aucune entrée en double', () => {
    for (const menu of Object.values(MENUS)) {
      const chemins = menu.map((e) => e.chemin);
      expect(new Set(chemins).size).toBe(chemins.length);
    }
  });

  it('donne à l’Alumni son CV et ses candidatures (ALUM-273)', () => {
    expect(MENUS.ALUMNI.map((e) => e.chemin)).toEqual(expect.arrayContaining(['/espace-alumni/cv', '/candidatures']));
  });
});
