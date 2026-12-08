import { Component, computed, input } from '@angular/core';
import { contactsCv, DonneesCv, estAnglais, informationsPersonnelles, initialesCv, periode, realisations, titresSections } from '../modeles/cv.modele';

/**
 * Aperçu du CV, fidèle à la mise en page du PDF généré par le serveur (ALUM-272) :
 * CV français sur deux colonnes (photo, informations personnelles, formation puis expériences),
 * CV anglais sur une colonne (ni photo ni informations personnelles, réalisations en puces).
 */
@Component({
  selector: 'app-apercu-cv',
  template: `
    @if (anglais()) {
      <article class="feuille resume" [attr.data-modele]="donnees().modele" aria-label="Aperçu du CV">
        <div class="principal">
          <header>
            <h2>{{ nomComplet() }}</h2>
            @if (donnees().titre) { <p class="titre">{{ donnees().titre }}</p> }
            @if (contacts().length) { <p class="contacts">{{ contacts().join('  |  ') }}</p> }
          </header>
          @if (donnees().resume.trim()) {
            <section><h3>{{ t().resume }}</h3><p class="texte">{{ donnees().resume }}</p></section>
          }
          @if (donnees().experiences.length) {
            <section>
              <h3>{{ t().experiences }}</h3>
              @for (e of donnees().experiences; track $index) {
                <div class="bloc">
                  <p class="ligne"><span class="intitule">{{ [e.position, e.companyName].filter(presente).join(', ') }}</span>
                    <span class="periode">{{ periode(e.startDate, e.endDate, donnees().langue) }}</span></p>
                  @if (realisations(e.description).length) {
                    <ul class="puces">@for (r of realisations(e.description); track $index) { <li>{{ r }}</li> }</ul>
                  }
                </div>
              }
            </section>
          }
          @if (donnees().formations.length) {
            <section>
              <h3>{{ t().formations }}</h3>
              @for (f of donnees().formations; track $index) {
                <div class="bloc">
                  <p class="ligne"><span class="intitule">{{ [f.degree, f.fieldOfStudy].filter(presente).join(', ') || f.institution }}</span>
                    <span class="periode">{{ periode(f.startDate, f.endDate, donnees().langue) }}</span></p>
                  @if ([f.degree, f.fieldOfStudy].filter(presente).length && f.institution) { <p class="texte">{{ f.institution }}</p> }
                </div>
              }
            </section>
          }
          @if (donnees().competences.length) {
            <section><h3>{{ t().competences }}</h3><p class="texte">{{ donnees().competences.join(', ') }}</p></section>
          }
          @if (languesListe().length) {
            <section><h3>{{ t().langues }}</h3><p class="texte">{{ languesEnLigne() }}</p></section>
          }
        </div>
      </article>
    } @else {
      <article class="feuille" [attr.data-modele]="donnees().modele" aria-label="Aperçu du CV">
        <aside>
          @if (donnees().photo; as photo) {
            <img class="photo" [src]="photo" [alt]="'Photo de ' + nomComplet()" />
          } @else {
            <span class="initiales" aria-hidden="true">{{ initiales() }}</span>
          }
          @if (contacts().length) {
            <h3>{{ t().contact }}</h3>
            @for (c of contacts(); track c) { <p class="texte">{{ c }}</p> }
          }
          @if (personnelles().length) {
            <h3>Informations</h3>
            @for (i of personnelles(); track i) { <p class="texte">{{ i }}</p> }
          }
          @if (donnees().competences.length) {
            <h3>{{ t().competences }}</h3>
            <ul>
              @for (c of donnees().competences; track $index) { <li>{{ c }}</li> }
            </ul>
          }
          @if (languesListe().length) {
            <h3>{{ t().langues }}</h3>
            @for (l of languesListe(); track $index) {
              <p class="intitule">{{ l.language }}</p>
              @if (l.proficiency) { <p class="periode">{{ l.proficiency }}</p> }
            }
          }
          @if (donnees().interets.length) {
            <h3>{{ t().interets }}</h3>
            <ul>
              @for (c of donnees().interets; track $index) { <li>{{ c }}</li> }
            </ul>
          }
        </aside>

        <div class="principal">
          <header>
            <h2>{{ nomComplet() }}</h2>
            @if (donnees().titre) { <p class="titre">{{ donnees().titre }}</p> }
          </header>

          @if (donnees().resume.trim()) {
            <section>
              <h3>{{ t().resume }}</h3>
              <p class="texte">{{ donnees().resume }}</p>
            </section>
          }

          @if (donnees().formations.length) {
            <section>
              <h3>{{ t().formations }}</h3>
              @for (f of donnees().formations; track $index) {
                <div class="bloc">
                  <p class="intitule">{{ [f.degree, f.fieldOfStudy].filter(presente).join(' – ') || f.institution }}</p>
                  <p class="periode">{{ [[f.degree, f.fieldOfStudy].filter(presente).length ? f.institution : '', periode(f.startDate, f.endDate, donnees().langue)].filter(presente).join('   |   ') }}</p>
                </div>
              }
            </section>
          }

          @if (donnees().experiences.length) {
            <section>
              <h3>{{ t().experiences }}</h3>
              @for (e of donnees().experiences; track $index) {
                <div class="bloc">
                  <p class="intitule">{{ e.position || e.companyName }}</p>
                  @if ([e.position ? e.companyName : '', periode(e.startDate, e.endDate, donnees().langue)].filter(presente).length) {
                    <p class="periode">{{ [e.position ? e.companyName : '', periode(e.startDate, e.endDate, donnees().langue)].filter(presente).join('   |   ') }}</p>
                  }
                  @if (e.description.trim()) { <p class="texte">{{ e.description }}</p> }
                </div>
              }
            </section>
          }
        </div>
      </article>
    }
  `,
  styleUrl: './apercu-cv.scss',
})
export class ApercuCv {
  readonly donnees = input.required<DonneesCv>();

  protected readonly anglais = computed(() => estAnglais(this.donnees()));
  protected readonly t = computed(() => titresSections(this.donnees().langue));
  protected readonly nomComplet = computed(() => `${this.donnees().prenom} ${this.donnees().nom}`.trim() || 'Nom Prénom');
  protected readonly initiales = computed(() => initialesCv(this.donnees()));
  protected readonly contacts = computed(() => contactsCv(this.donnees()));
  protected readonly personnelles = computed(() => informationsPersonnelles(this.donnees()));
  protected readonly languesListe = computed(() => this.donnees().langues.filter((l) => l.language.trim()));
  protected readonly languesEnLigne = computed(() =>
    this.languesListe().map((l) => (l.proficiency ? `${l.language} (${l.proficiency})` : l.language)).join(', '),
  );

  protected readonly periode = periode;
  protected readonly realisations = realisations;
  protected readonly presente = (v: string) => !!v && v.trim() !== '';
}
