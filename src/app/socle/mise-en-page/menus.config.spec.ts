import { MENUS } from './menus.config';

describe('MENUS.ENSEIGNANT (ALUM-269)', () => {
  it('contient Statistiques et Promotions', () => {
    expect(MENUS.ENSEIGNANT).toContainEqual({ libelle: 'Statistiques', chemin: '/statistiques', section: 'Mon espace' });
    expect(MENUS.ENSEIGNANT).toContainEqual({ libelle: 'Promotions', chemin: '/promotions', section: 'Mon espace' });
  });
});
