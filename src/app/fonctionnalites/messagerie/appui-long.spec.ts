import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AppuiLong, DELAI_APPUI_LONG } from './appui-long';

@Component({
  imports: [AppuiLong],
  template: `<div (click)="clics = clics + 1"><p appAppuiLong (appuiLong)="appuis = appuis + 1">Bulle</p></div>`,
})
class Hote {
  appuis = 0;
  clics = 0;
}

/** Événement de pointeur (jsdom n'a pas PointerEvent). */
const pointeur = (type: string, pointerType = 'touch', x = 10, y = 10) =>
  Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y }), { pointerType, isPrimary: true });

describe('AppuiLong', () => {
  const monter = () => {
    const f = TestBed.createComponent(Hote);
    f.detectChanges();
    return { hote: f.componentInstance, cible: (f.nativeElement as HTMLElement).querySelector('p')! };
  };

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('se déclenche après un appui tenu au doigt', () => {
    const { hote, cible } = monter();
    cible.dispatchEvent(pointeur('pointerdown'));
    vi.advanceTimersByTime(DELAI_APPUI_LONG - 1);
    expect(hote.appuis).toBe(0);
    vi.advanceTimersByTime(1);
    expect(hote.appuis).toBe(1);
  });

  it('ne se déclenche pas pour un appui court, un glissement ou la souris', () => {
    const { hote, cible } = monter();
    cible.dispatchEvent(pointeur('pointerdown'));
    vi.advanceTimersByTime(200);
    cible.dispatchEvent(pointeur('pointerup'));
    vi.advanceTimersByTime(DELAI_APPUI_LONG);

    cible.dispatchEvent(pointeur('pointerdown'));
    cible.dispatchEvent(pointeur('pointermove', 'touch', 10, 40)); // défilement du fil
    vi.advanceTimersByTime(DELAI_APPUI_LONG);

    cible.dispatchEvent(pointeur('pointerdown', 'mouse'));
    vi.advanceTimersByTime(DELAI_APPUI_LONG);
    expect(hote.appuis).toBe(0);
  });

  it('le menu natif du navigateur (appui long sur Android) déclenche aussitôt, sans s’afficher', () => {
    const { hote, cible } = monter();
    cible.dispatchEvent(pointeur('pointerdown'));
    const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    cible.dispatchEvent(menu);
    expect(menu.defaultPrevented).toBe(true);
    expect(hote.appuis).toBe(1);
    vi.advanceTimersByTime(DELAI_APPUI_LONG);
    expect(hote.appuis).toBe(1);
  });

  it('le clic qui suit l’appui long ne remonte pas (il fermerait aussitôt les options)', () => {
    const { hote, cible } = monter();
    cible.dispatchEvent(pointeur('pointerdown'));
    vi.advanceTimersByTime(DELAI_APPUI_LONG);
    cible.dispatchEvent(pointeur('pointerup'));
    cible.click();
    expect(hote.clics).toBe(0);
    cible.click(); // les clics suivants passent normalement
    expect(hote.clics).toBe(1);
  });
});
