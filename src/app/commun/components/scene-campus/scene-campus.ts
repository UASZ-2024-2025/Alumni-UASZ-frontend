import { Component } from '@angular/core';

/**
 * Scène du campus au trait : la faculté et ses colonnes, le fromager, un rônier, et trois diplômés
 * qui lancent leur toque. Les fenêtres s'allument une à une. Purement décorative.
 * La scène reste calée en bas de son conteneur ; c'est le conteneur qui lui donne sa place.
 */
@Component({
  selector: 'app-scene-campus',
  host: { 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 600 260" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="sc-soleil" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" style="stop-color: var(--or-clair)" />
          <stop offset="1" style="stop-color: var(--or)" />
        </radialGradient>
      </defs>

      <!-- Soleil levant derrière la faculté -->
      <circle class="halo" cx="430" cy="92" r="54" />
      <circle class="soleil" cx="430" cy="92" r="30" fill="url(#sc-soleil)" />

      <g class="oiseaux">
        <path d="M120 58q6-6 12 0q6-6 12 0" />
        <path d="M152 42q5-5 10 0q5-5 10 0" />
      </g>

      <!-- Fromager -->
      <g class="fromager">
        <path class="tronc" d="M76 232c4-30 4-60 0-86M76 180c-10-8-22-10-34-8M76 166c12-10 26-12 40-8" />
        <path class="feuillage" d="M22 150c0-24 24-40 54-40s56 14 56 38c0 14-14 20-28 18-8 8-22 10-30 4-10 6-24 4-32-4-12 2-20-6-20-16z" />
      </g>

      <!-- Rônier -->
      <g class="ronier">
        <path class="tronc" d="M528 232c-2-30 0-62 8-92" />
        <g class="palmes">
          <path d="M536 140c-14-10-30-10-42-2M536 140c-8-16-22-22-36-20M536 140c6-16 20-22 34-18M536 140c14-8 30-6 40 4M536 140c2-18-2-30-10-38" />
        </g>
      </g>

      <!-- Faculté : deux ailes, un portique à colonnes, un fronton -->
      <g class="faculte">
        <path class="mur" d="M150 232v-92h80v92zM370 232v-92h80v92z" />
        <path class="mur" d="M230 232V124h140v108z" />
        <path class="mur" d="M220 124l80-42 80 42z" />
        <circle class="embleme" cx="300" cy="108" r="8" />
        <path class="corniche" d="M222 124h156M146 140h88M366 140h88" />
        <path class="colonne" d="M248 130v90M272 130v90M328 130v90M352 130v90" />
        <path class="porte" d="M288 220v-34a12 12 0 0124 0v34z" />
        <path class="marche" d="M222 220h156M212 226h176M202 232h196" />
        <g class="fenetres">
          <rect x="162" y="152" width="14" height="20" rx="2" class="f a1" />
          <rect x="183" y="152" width="14" height="20" rx="2" class="f" />
          <rect x="204" y="152" width="14" height="20" rx="2" class="f a3" />
          <rect x="162" y="188" width="14" height="20" rx="2" class="f" />
          <rect x="183" y="188" width="14" height="20" rx="2" class="f a2" />
          <rect x="204" y="188" width="14" height="20" rx="2" class="f" />
          <rect x="382" y="152" width="14" height="20" rx="2" class="f a2" />
          <rect x="403" y="152" width="14" height="20" rx="2" class="f" />
          <rect x="424" y="152" width="14" height="20" rx="2" class="f a4" />
          <rect x="382" y="188" width="14" height="20" rx="2" class="f" />
          <rect x="403" y="188" width="14" height="20" rx="2" class="f a1" />
          <rect x="424" y="188" width="14" height="20" rx="2" class="f" />
        </g>
        <!-- Mât et fanion sur l'aile gauche -->
        <path class="mat" d="M164 140v-40" />
        <path class="fanion" d="M165 101h22l-6 7 6 7h-22z" />
      </g>

      <!-- Sol et allée qui mène au portique -->
      <path class="sol" d="M0 232h600v28H0z" />
      <path class="allee" d="M284 232h32l26 28h-84z" />

      <!-- Diplômés : la toque s'envole puis retombe -->
      <g class="diplome">
        <path class="toge" d="M213 232l3-26q6-5 12 0l3 26z" />
        <path class="etole" d="M219 205l3 16M225 205l-3 16" />
        <circle class="tete" cx="222" cy="198" r="5.5" />
        <path class="bras" d="M227 208l9-14" />
        <g class="toque t1"><path d="M212 191l10-4 10 4-10 4z" /><path class="gland" d="M230 192v6" /></g>
      </g>
      <g class="diplome">
        <path class="toge" d="M245 232l3-26q6-5 12 0l3 26z" />
        <path class="etole" d="M251 205l3 16M257 205l-3 16" />
        <circle class="tete" cx="254" cy="198" r="5.5" />
        <path class="bras" d="M249 208l-9-14M259 208l9-14" />
        <g class="toque t2"><path d="M244 191l10-4 10 4-10 4z" /><path class="gland" d="M262 192v6" /></g>
      </g>
      <g class="diplome">
        <path class="toge" d="M367 232l3-26q6-5 12 0l3 26z" />
        <path class="etole" d="M373 205l3 16M379 205l-3 16" />
        <circle class="tete" cx="376" cy="198" r="5.5" />
        <path class="bras" d="M371 208l-9-14" />
        <path class="parchemin" d="M381 210h12" />
        <g class="toque t3"><path d="M366 191l10-4 10 4-10 4z" /><path class="gland" d="M384 192v6" /></g>
      </g>
    </svg>
  `,
  styles: `
    :host { display: block; pointer-events: none; }
    /* Fondu en haut : quand la place manque, le ciel s'efface au lieu d'être coupé net. */
    svg { display: block; width: 100%; height: 100%; mask-image: linear-gradient(180deg, transparent, #000 24%); }
    .halo { fill: var(--or-clair); opacity: 0.07; animation: respire 6s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
    .soleil { animation: lever 1.6s 0.2s var(--courbe) both; }
    .oiseaux path { fill: none; stroke: var(--lat-texte); stroke-width: 1.8; stroke-linecap: round; }
    .oiseaux { animation: vol 14s ease-in-out infinite; }
    .feuillage { fill: var(--lat-survol); stroke: var(--ac); stroke-width: 1.6; stroke-opacity: 0.55; }
    .tronc { fill: none; stroke: var(--lat-section); stroke-width: 2.4; stroke-linecap: round; }
    .palmes path { fill: none; stroke: var(--ac); stroke-width: 2; stroke-linecap: round; stroke-opacity: 0.7; }
    .fromager { transform-origin: 76px 232px; animation: brise 8s ease-in-out infinite; }
    .palmes { transform-origin: 536px 140px; animation: brise 6s ease-in-out infinite reverse; }
    .mur { fill: var(--lat-survol); stroke: var(--lat-section); stroke-width: 1.4; stroke-opacity: 0.55; stroke-linejoin: round; }
    .corniche, .marche { fill: none; stroke: var(--lat-section); stroke-width: 2; stroke-opacity: 0.6; }
    .colonne { fill: none; stroke: var(--lat-texte); stroke-width: 7; stroke-opacity: 0.22; }
    .porte { fill: var(--g9); }
    .embleme { fill: none; stroke: var(--or); stroke-width: 2; }
    .f { fill: var(--lat-actif); }
    .a1 { animation: allume 9s 0.5s ease-in-out infinite; }
    .a2 { animation: allume 9s 2.6s ease-in-out infinite; }
    .a3 { animation: allume 9s 4.8s ease-in-out infinite; }
    .a4 { animation: allume 9s 6.9s ease-in-out infinite; }
    .mat { fill: none; stroke: var(--lat-texte); stroke-width: 1.6; }
    .fanion { fill: var(--ac); transform-origin: 165px 108px; animation: flotte 3s ease-in-out infinite; }
    .sol { fill: var(--g9); opacity: 0.65; }
    .allee { fill: var(--lat-survol); }
    .toge { fill: var(--lat-texte); }
    .etole, .parchemin { fill: none; stroke: var(--or); stroke-width: 2.2; stroke-linecap: round; }
    .parchemin { stroke: var(--sf); stroke-width: 3; }
    .tete { fill: var(--lat-texte); }
    .bras { fill: none; stroke: var(--lat-texte); stroke-width: 3; stroke-linecap: round; }
    .toque path:first-child { fill: var(--g9); stroke: var(--ac); stroke-width: 1.4; stroke-linejoin: round; }
    .gland { fill: none; stroke: var(--or); stroke-width: 1.6; stroke-linecap: round; }
    .toque { transform-box: fill-box; transform-origin: center; animation: lancer 7s var(--courbe) infinite; }
    .t2 { animation-delay: 0.18s; }
    .t3 { animation-delay: 0.36s; }

    @keyframes lever { from { transform: translateY(40px); opacity: 0; } to { transform: none; opacity: 1; } }
    @keyframes respire { 50% { transform: scale(1.1); opacity: 0.12; } }
    @keyframes vol { 0%, 100% { transform: translate(0, 0); } 50% { transform: translate(40px, -12px); } }
    @keyframes brise { 50% { transform: rotate(-1.4deg); } }
    @keyframes allume { 0%, 100% { fill: var(--lat-actif); } 40%, 60% { fill: var(--or-clair); } }
    @keyframes flotte { 50% { transform: scaleX(0.82) skewY(-6deg); } }
    @keyframes lancer {
      0%, 55% { transform: translate(0, 0) rotate(0); }
      72% { transform: translate(4px, -86px) rotate(200deg); }
      90%, 100% { transform: translate(0, 0) rotate(360deg); }
    }
    @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
  `,
})
export class SceneCampus {}
