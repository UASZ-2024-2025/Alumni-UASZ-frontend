import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EnteteApplication } from './entete-application';

@Component({ imports: [EnteteApplication], template: '<app-entete-application role="ALUMNI" nom="a b"><i class="projete"></i></app-entete-application>' })
class Hote {}

describe('EnteteApplication', () => {
  let fixture: ComponentFixture<EnteteApplication>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [EnteteApplication], providers: [provideRouter([])] });
    fixture = TestBed.createComponent(EnteteApplication);
    fixture.componentRef.setInput('role', 'ADMINISTRATEUR');
    fixture.componentRef.setInput('nom', 'admin uasz');
    fixture.detectChanges();
  });

  it('remplace les initiales par la photo quand elle existe', () => {
    fixture.componentRef.setInput('photo', 'blob:photo');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-avatar img')).not.toBeNull();
  });

  it('montre la recherche, le nom, le rôle et les initiales en majuscule', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('input[type="search"]')).toBeNull();
    expect(el.querySelector('.identite b')?.textContent).toContain('admin uasz');
    expect(el.querySelector('.identite small')?.textContent).toContain('ADMINISTRATEUR');
    expect(el.querySelector('app-avatar')?.textContent?.trim()).toBe('AU');
  });

  it('affiche le contenu projeté (la cloche) à droite, avant le rôle', () => {
    const hote = TestBed.createComponent(Hote);
    hote.detectChanges();
    const droite: HTMLElement = hote.nativeElement.querySelector('.droite');
    expect(droite.firstElementChild?.classList).toContain('projete');
  });

  it('ouvre le profil d’un clic sur le nom et l’avatar (ALUM-277)', () => {
    expect(fixture.nativeElement.querySelector('a.profil')).toBeNull();
    fixture.componentRef.setInput('lienProfil', '/mon-espace/profil');
    fixture.detectChanges();
    const lien: HTMLAnchorElement = fixture.nativeElement.querySelector('a.profil');
    expect(lien.getAttribute('href')).toBe('/mon-espace/profil');
    expect(lien.querySelector('app-avatar')).not.toBeNull();
  });
});
