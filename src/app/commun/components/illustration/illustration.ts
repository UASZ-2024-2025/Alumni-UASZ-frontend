import { Component, input } from '@angular/core';

/** Scènes disponibles : chacune raconte un état de l'application sur le campus. */
export type SceneIllustration =
  | 'vide'
  | 'recherche'
  | 'introuvable'
  | 'acces'
  | 'erreur'
  | 'messages'
  | 'groupes'
  | 'offres'
  | 'envoi'
  | 'succes';

/**
 * Illustration animée au trait, dessinée pour l'application (SVG, aucune image externe).
 * Décorative : <app-illustration scene="introuvable" />. La taille se règle avec width sur l'hôte.
 * Les animations s'arrêtent si l'utilisateur a demandé à réduire les mouvements.
 */
@Component({
  selector: 'app-illustration',
  host: { 'aria-hidden': 'true', '[attr.data-scene]': 'scene()' },
  template: `
    <svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg">
      <!-- Halo de fond et sol du campus : communs à toutes les scènes -->
      <ellipse class="halo" cx="120" cy="86" rx="96" ry="66" />
      <path class="sol" d="M30 136h180" />
      <path class="sol v2" d="M58 146h124" />

      @switch (scene()) {
        @case ('introuvable') {
          <!-- Un panneau sans direction, un livre qui cherche la bonne page -->
          <circle class="soleil pulse" cx="176" cy="44" r="14" />
          <g class="oiseaux">
            <path class="trait fin" d="M58 40q5-5 10 0q5-5 10 0" />
            <path class="trait fin" d="M84 30q4-4 8 0q4-4 8 0" />
          </g>
          <g class="panneau">
            <path class="trait" d="M70 128V70" />
            <path class="carton" d="M48 74h40l8 9-8 9H48z" />
            <text x="66" y="88" class="sigle">?</text>
          </g>
          <g class="livre">
            <path class="carton" d="M112 128V96q20-8 40 0 20-8 40 0v32q-20-8-40 0-20-8-40 0z" />
            <path class="trait" d="M152 96v32" />
            <path class="page" d="M152 96q14-12 32-8v32q-18-4-32 8z" />
          </g>
        }
        @case ('acces') {
          <!-- La porte de l'amphithéâtre, fermée par un cadenas -->
          <path class="carton" d="M72 128V62a48 48 0 0196 0v66z" />
          <path class="trait" d="M120 62v66M84 128V68a36 36 0 0172 0v60" />
          <g class="cadenas">
            <path class="trait epais" d="M110 86v-8a10 10 0 0120 0v8" />
            <rect class="plein-accent" x="104" y="86" width="32" height="26" rx="6" />
            <circle class="trou" cx="120" cy="97" r="3" />
            <path class="trou-trait" d="M120 99v6" />
          </g>
          <path class="trait epais" d="M54 128V66M186 128V66M46 66h16M178 66h16" />
        }
        @case ('erreur') {
          <!-- Un nuage d'orage au-dessus de la faculté -->
          <g class="nuage">
            <path class="carton" d="M76 64a18 18 0 0134-8 16 16 0 0130 6 14 14 0 01-2 28H82a14 14 0 01-6-26z" />
            <path class="eclair" d="M118 90l-8 16h10l-6 14" />
          </g>
          <g class="pluie">
            <path class="goutte d1" d="M92 98v8" /><path class="goutte d2" d="M104 102v8" />
            <path class="goutte d3" d="M136 98v8" /><path class="goutte d4" d="M148 102v8" />
          </g>
          <path class="carton" d="M162 130v-26h44v26zM158 104l26-14 26 14z" />
          <path class="trait fin" d="M172 108v20M184 108v20M196 108v20" />
        }
        @case ('recherche') {
          <!-- Une loupe qui parcourt la bibliothèque -->
          <circle class="soleil" cx="60" cy="48" r="10" />
          <g class="loupe">
            <circle class="verre" cx="118" cy="78" r="30" />
            <circle class="trait epais" cx="118" cy="78" r="30" />
            <path class="trait epais" d="M140 100l22 22" />
            <path class="reflet" d="M102 66a18 18 0 0112-6" />
          </g>
          <g class="livres">
            <rect class="plein-vert" x="168" y="118" width="40" height="10" rx="2" />
            <rect class="plein-or" x="172" y="108" width="34" height="10" rx="2" />
            <rect class="plein-accent" x="166" y="98" width="38" height="10" rx="2" />
          </g>
        }
        @case ('messages') {
          <!-- Deux bulles et une réponse qui s'écrit -->
          <g class="bulle b1">
            <path class="carton" d="M50 44h86a10 10 0 0110 10v24a10 10 0 01-10 10H78l-16 12V88h-12a10 10 0 01-10-10V54a10 10 0 0110-10z" />
            <path class="trait fin" d="M60 60h64M60 72h40" />
          </g>
          <g class="bulle b2">
            <path class="plein-accent" d="M110 92h70a10 10 0 0110 10v18a10 10 0 01-10 10h-6v10l-14-10h-50a10 10 0 01-10-10v-18a10 10 0 0110-10z" />
            <circle class="point p1" cx="128" cy="111" r="3.5" />
            <circle class="point p2" cx="142" cy="111" r="3.5" />
            <circle class="point p3" cx="156" cy="111" r="3.5" />
          </g>
        }
        @case ('groupes') {
          <!-- Une communauté réunie sous l'arbre à palabres -->
          <path class="carton" d="M60 70c0-24 26-40 60-40s60 16 60 40c0 12-14 18-28 16-8 8-24 10-32 4-8 6-24 4-32-4-14 2-28-4-28-16z" />
          <path class="trait" d="M120 90v20M110 110l10-8 10 8" />
          <g class="personne pe1"><circle class="plein-accent" cx="76" cy="104" r="9" /><path class="trait" d="M62 132c0-10 6-16 14-16s14 6 14 16" /></g>
          <g class="personne pe2"><circle class="plein-or" cx="120" cy="118" r="9" /><path class="trait" d="M106 146c0-10 6-16 14-16s14 6 14 16" /></g>
          <g class="personne pe3"><circle class="plein-vert" cx="164" cy="104" r="9" /><path class="trait" d="M150 132c0-10 6-16 14-16s14 6 14 16" /></g>
        }
        @case ('offres') {
          <!-- Une mallette sous le soleil levant -->
          <circle class="soleil pulse" cx="120" cy="66" r="26" />
          <g class="rayons">
            <path class="trait fin" d="M120 26v-10M152 38l7-7M88 38l-7-7M164 66h10M66 66h10" />
          </g>
          <g class="mallette">
            <rect class="carton" x="84" y="84" width="72" height="46" rx="8" />
            <path class="trait" d="M106 84v-8a6 6 0 016-6h16a6 6 0 016 6v8M84 102h72" />
            <rect class="plein-accent" x="113" y="97" width="14" height="10" rx="3" />
          </g>
        }
        @case ('envoi') {
          <!-- Un avion de papier qui trace sa route -->
          <path class="trajet" d="M40 120c30-10 40-40 70-44s50 20 86-30" />
          <g class="avion">
            <path class="carton" d="M168 30l40-14-22 40-8-14z" />
            <path class="trait fin" d="M178 42l30-26" />
          </g>
          <circle class="soleil" cx="56" cy="50" r="10" />
        }
        @case ('succes') {
          <!-- Une coche dans un cercle, avec des éclats -->
          <circle class="plein-accent" cx="120" cy="80" r="36" />
          <path class="coche" d="M104 80l11 11 22-24" />
          <g class="eclats">
            <path class="trait fin" d="M120 30v-10M162 46l7-7M78 46l-7-7M170 80h10M60 80h10" />
          </g>
        }
        @default {
          <!-- Liste vide : un cahier ouvert aux pages blanches, un crayon qui hésite -->
          <g class="cahier">
            <path class="carton" d="M70 130V78q25-10 50 0 25-10 50 0v52q-25-10-50 0-25-10-50 0z" />
            <path class="trait" d="M120 78v52" />
            <path class="trait fin pointille" d="M80 94q16-5 30 0M80 106q16-5 30 0M130 94q16-5 30 0" />
          </g>
          <g class="crayon">
            <path class="plein-or" d="M156 70l22-22 8 8-22 22-11 3z" />
            <path class="trait fin" d="M172 54l8 8" />
          </g>
          <circle class="soleil" cx="64" cy="48" r="9" />
        }
      }
    </svg>
  `,
  styles: `
    :host { display: block; width: 220px; max-width: 100%; margin-inline: auto; }
    svg { display: block; width: 100%; height: auto; overflow: visible; }
    .halo { fill: var(--g1); opacity: 0.7; }
    .sol { fill: none; stroke: var(--g7); stroke-width: 2.2; stroke-linecap: round; opacity: 0.5; }
    .v2 { opacity: 0.25; }
    .page { fill: var(--g1); stroke: var(--g8); stroke-width: 2.4; stroke-linejoin: round; }
    .pointille { stroke-dasharray: 3 5; opacity: 0.5; }
    .trait { fill: none; stroke: var(--g8); stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
    .fin { stroke-width: 1.8; }
    .epais { stroke-width: 4; }
    .carton { fill: var(--sf); stroke: var(--g8); stroke-width: 2.4; stroke-linejoin: round; }
    .soleil { fill: var(--or); }
    .plein-accent { fill: var(--ac); stroke: var(--g8); stroke-width: 2.4; }
    .plein-or { fill: var(--or); stroke: var(--g8); stroke-width: 2.4; }
    .plein-vert { fill: var(--g7); stroke: var(--g8); stroke-width: 2.4; }
    .verre { fill: color-mix(in srgb, var(--sf) 70%, transparent); }
    .reflet { fill: none; stroke: var(--ac); stroke-width: 3; stroke-linecap: round; }
    .sigle { fill: var(--g8); font: 800 16px var(--police); text-anchor: middle; }
    .trou { fill: var(--g8); }
    .trou-trait { stroke: var(--g8); stroke-width: 3; stroke-linecap: round; }
    .eclair { fill: none; stroke: var(--or); stroke-width: 3.5; stroke-linecap: round; stroke-linejoin: round; }
    .goutte { stroke: var(--g7); stroke-width: 2.4; stroke-linecap: round; }
    .point { fill: var(--g8); }
    .trajet { fill: none; stroke: var(--g7); stroke-width: 2; stroke-dasharray: 2 7; stroke-linecap: round; }
    .coche { fill: none; stroke: var(--g9); stroke-width: 5; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 60; }

    /* Mouvements lents et continus : la page tourne, le crayon hésite, la loupe cherche. */
    .page { transform-origin: 152px 112px; animation: feuillette 3.6s ease-in-out infinite; }
    .oiseaux { animation: vol 9s ease-in-out infinite; }
    .pulse { transform-box: fill-box; transform-origin: center; animation: pouls 4s ease-in-out infinite; }
    .panneau { transform-origin: 70px 128px; animation: hesite 5s ease-in-out infinite; }
    .cadenas { transform-origin: 120px 80px; animation: refus 3.2s ease-in-out infinite; }
    .nuage { animation: derive 6s ease-in-out infinite; }
    .eclair { animation: eclair 3.5s steps(1) infinite; }
    .goutte { animation: chute 1.4s linear infinite; }
    .d2 { animation-delay: 0.5s; } .d3 { animation-delay: 0.25s; } .d4 { animation-delay: 0.85s; }
    .loupe { transform-origin: 120px 90px; animation: balaye 5s ease-in-out infinite; }
    .livres { transform-origin: 186px 128px; animation: tangage 6s ease-in-out infinite; }
    .b1 { animation: flotte-bulle 5s ease-in-out infinite; }
    .b2 { animation: flotte-bulle 5s ease-in-out -2.5s infinite; }
    .point { animation: frappe 1.2s ease-in-out infinite; }
    .p2 { animation-delay: 0.15s; } .p3 { animation-delay: 0.3s; }
    .personne { transform-box: fill-box; animation: salut 4s ease-in-out infinite; }
    .pe2 { animation-delay: 0.4s; } .pe3 { animation-delay: 0.8s; }
    .rayons, .eclats { transform-origin: 120px 66px; animation: rayonne 4s ease-in-out infinite; }
    .eclats { transform-origin: 120px 80px; }
    .mallette { animation: flotte-bulle 4.5s ease-in-out infinite; }
    .avion { animation: vole 4s ease-in-out infinite; }
    .trajet { animation: pointilles 2s linear infinite; }
    .coche { animation: trace-coche 0.9s 0.2s var(--courbe) both; }
    .crayon { transform-origin: 160px 76px; animation: hesite 4s ease-in-out infinite; }

    @keyframes feuillette { 0%, 30%, 100% { transform: scaleX(1); } 60% { transform: scaleX(-1); } }
    @keyframes tangage { 0%, 100% { transform: rotate(-2.5deg); } 50% { transform: rotate(2.5deg) translateY(1px); } }
    @keyframes vol { 50% { transform: translate(10px, -6px); } }
    @keyframes pouls { 50% { transform: scale(1.08); } }
    @keyframes hesite { 0%, 100% { transform: rotate(0); } 30% { transform: rotate(-4deg); } 60% { transform: rotate(3deg); } }
    @keyframes refus { 0%, 70%, 100% { transform: rotate(0); } 76% { transform: rotate(-6deg); } 82% { transform: rotate(6deg); } 88% { transform: rotate(-3deg); } }
    @keyframes derive { 50% { transform: translateX(6px); } }
    @keyframes eclair { 0%, 88%, 100% { opacity: 0; } 90%, 94% { opacity: 1; } }
    @keyframes chute { from { transform: translateY(-4px); opacity: 0; } 30% { opacity: 1; } to { transform: translateY(22px); opacity: 0; } }
    @keyframes balaye { 0%, 100% { transform: translateX(-14px) rotate(-6deg); } 50% { transform: translateX(14px) rotate(6deg); } }
    @keyframes flotte-bulle { 50% { transform: translateY(-5px); } }
    @keyframes frappe { 0%, 60%, 100% { transform: translateY(0); opacity: 0.5; } 30% { transform: translateY(-4px); opacity: 1; } }
    @keyframes salut { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }
    @keyframes rayonne { 50% { transform: scale(1.06); opacity: 0.6; } }
    @keyframes vole { 0%, 100% { transform: translate(0, 0) rotate(0); } 50% { transform: translate(-6px, 6px) rotate(-4deg); } }
    @keyframes pointilles { to { stroke-dashoffset: -18; } }
    @keyframes trace-coche { from { stroke-dashoffset: 60; } to { stroke-dashoffset: 0; } }

    @media (prefers-reduced-motion: reduce) {
      * { animation: none !important; }
      .coche { stroke-dashoffset: 0; }
    }
  `,
})
export class Illustration {
  readonly scene = input<SceneIllustration>('vide');
}
