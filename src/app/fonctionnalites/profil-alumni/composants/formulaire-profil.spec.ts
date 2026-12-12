import { TestBed } from '@angular/core/testing';
import { CHAMPS_EXPERIENCE, domaine, libelleDepot, libelleLien, SECTIONS } from '../modeles/sections';
import { FormulaireProfil, Valeurs } from './formulaire-profil';

describe('FormulaireProfil (ALUM-323)', () => {
  function monter(champs = CHAMPS_EXPERIENCE, valeurs: object = {}) {
    const fixture = TestBed.createComponent(FormulaireProfil);
    fixture.componentRef.setInput('champs', champs);
    fixture.componentRef.setInput('valeurs', valeurs);
    fixture.detectChanges();
    const envois: Valeurs[] = [];
    fixture.componentInstance.valider.subscribe((v) => envois.push(v));
    const el = fixture.nativeElement as HTMLElement;
    const envoyer = () => {
      el.querySelector('form')!.dispatchEvent(new Event('submit'));
      fixture.detectChanges();
    };
    return { c: fixture.componentInstance, el, envois, envoyer };
  }

  it('signale les champs obligatoires et les dates incohérentes sans rien envoyer', () => {
    const { c, el, envois, envoyer } = monter();
    envoyer();
    expect(el.textContent).toContain('Ce champ est obligatoire.');

    c.formulaire.patchValue({ position: 'Dev', companyName: 'Sonatel', startDate: '2024-01-01', endDate: '2023-01-01' });
    envoyer();
    expect(el.textContent).toContain('La date de fin précède la date de début.');
    expect(envois).toEqual([]);
  });

  it('reprend les valeurs, découpe les mots-clés et retire les espaces', () => {
    const { envois, envoyer } = monter(CHAMPS_EXPERIENCE, {
      position: '  Dev  ', companyName: 'Sonatel', startDate: '2024-01-01', isCurrent: true, skills: ['Java', 'Kafka'],
    });
    envoyer();

    expect(envois[0]).toMatchObject({ position: 'Dev', isCurrent: true, skills: ['Java', 'Kafka'], description: '' });
  });

  it('refuse une adresse qui ne commence pas par http et une année hors bornes', () => {
    const { c, el, envoyer } = monter([
      { nom: 'url', libelle: 'Lien', type: 'url' }, { nom: 'graduationYear', libelle: 'Année', type: 'number' },
    ], { url: 'javascript:alert(1)', graduationYear: 1500 });
    envoyer();

    expect(c.formulaire.invalid).toBe(true);
    expect(el.textContent).toContain('commençant par http://');
    expect(el.textContent).toContain('Valeur invalide.');
  });

  it('nomme les liens selon la rubrique et le site', () => {
    expect(domaine('https://www.example.org/x')).toBe('example.org');
    expect(domaine('pas une adresse')).toBe('');
    expect(libelleLien('CERTIFICATION')).toBe('Vérifier la certification');
    expect(libelleLien(SECTIONS[0].cle)).toBe('Consulter');
    expect(libelleDepot('https://gitlab.com/a')).toBe('GitLab');
    expect(libelleDepot('https://forge.example.org/a')).toBe('Code source');
  });
});
