import { Directive, OnDestroy, output } from '@angular/core';

/** Durée d'un appui long, comme sur WhatsApp. */
export const DELAI_APPUI_LONG = 500;
/** Au-delà de ce déplacement du doigt, c'est un défilement, pas un appui. */
const TOLERANCE_PX = 10;

/**
 * Appui long au doigt (ou au stylet) sur un élément : `(appuiLong)` sélectionne une bulle du fil.
 * Sans effet à la souris, où les actions restent au survol. Le menu natif du navigateur (appui long sur Android)
 * est remplacé, et le clic qui suit l'appui ne remonte pas (il refermerait aussitôt les options).
 *   <li appAppuiLong (appuiLong)="selectionner(m)">
 */
@Directive({
  selector: '[appAppuiLong]',
  host: {
    '(pointerdown)': 'debut($event)',
    '(pointermove)': 'bouge($event)',
    '(pointerup)': 'annuler()',
    '(pointercancel)': 'annuler()',
    '(contextmenu)': 'menuNatif($event)',
    '(click)': 'clic($event)',
  },
})
export class AppuiLong implements OnDestroy {
  readonly appuiLong = output<void>();

  private minuteur?: ReturnType<typeof setTimeout>;
  private depart?: { x: number; y: number };
  private declenche = false;

  protected debut(e: PointerEvent): void {
    if (e.pointerType === 'mouse' || !e.isPrimary) return;
    this.annuler();
    this.declenche = false;
    this.depart = { x: e.clientX, y: e.clientY };
    this.minuteur = setTimeout(() => this.declencher(), DELAI_APPUI_LONG);
  }

  protected bouge(e: PointerEvent): void {
    if (this.depart && Math.hypot(e.clientX - this.depart.x, e.clientY - this.depart.y) > TOLERANCE_PX) this.annuler();
  }

  protected annuler(): void {
    clearTimeout(this.minuteur);
    this.minuteur = undefined;
    this.depart = undefined;
  }

  /** Chrome Android ouvre son menu à l'appui long, parfois avant notre minuteur (et annule alors le pointeur). */
  protected menuNatif(e: Event): void {
    const auDoigt = ['touch', 'pen'].includes((e as PointerEvent).pointerType);
    if (!this.minuteur && !this.declenche && !auDoigt) return; // clic droit à la souris : menu habituel
    e.preventDefault();
    if (!this.declenche) this.declencher();
  }

  protected clic(e: Event): void {
    if (!this.declenche) return;
    this.declenche = false;
    e.preventDefault();
    e.stopPropagation();
  }

  private declencher(): void {
    this.annuler();
    this.declenche = true;
    navigator.vibrate?.(25);
    this.appuiLong.emit();
  }

  ngOnDestroy(): void {
    clearTimeout(this.minuteur);
  }
}
