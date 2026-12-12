import { AttachmentKind } from '../../../api/generes/notifications-messagerie/model/attachmentKind';
import { GroupMessageType } from '../../../api/generes/notifications-messagerie/model/groupMessageType';

/** Extension en minuscules, sans le point (« Rapport.PDF » → « pdf »). */
export const extension = (nom = ''): string => (nom.includes('.') ? (nom.split('.').pop() ?? '').toLowerCase() : '');

const nombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });

/** Taille lisible : « 350 Ko », « 1,2 Mo ». */
export function taille(octets?: number): string {
  if (!octets) return '';
  if (octets < 1024) return `${octets} o`;
  if (octets < 1024 * 1024) return `${Math.round(octets / 1024)} Ko`;
  return `${nombre.format(octets / (1024 * 1024))} Mo`;
}

/** Durée d'un vocal : « 0:07 », « 1:45 ». */
export function duree(secondes?: number): string {
  const s = Math.max(0, Math.round(secondes ?? 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const LIBELLES: Record<AttachmentKind, string> = { IMAGE: 'Photo', FILE: 'Document', AUDIO: 'Message vocal' };

/** Tracés SVG (viewBox 16×16, au trait) des pièces jointes, affichés devant l'aperçu. */
export const ICONES_PIECE: Record<AttachmentKind | 'AUTRE', string> = {
  IMAGE: 'M2 5h2.5l1.2-2h4.6l1.2 2H14v8H2zM8 11a2.2 2.2 0 100-4.4A2.2 2.2 0 008 11z',
  FILE: 'M4 2h5.5L12 4.5V14H4zM9.5 2v2.5H12M6 8h4M6 10.5h4',
  AUDIO: 'M8 2a2 2 0 012 2v4a2 2 0 01-4 0V4a2 2 0 012-2zM4 7.5a4 4 0 008 0M8 11.5V14',
  AUTRE: 'M10.5 5L6 9.5a1.4 1.4 0 002 2l5-5a2.8 2.8 0 00-4-4l-5 5a4.2 4.2 0 006 6l3.5-3.5',
};

/** Icône de la pièce jointe d'un dernier message, ou null pour un message sans pièce jointe. */
export function iconeDernierMessage(type?: GroupMessageType, kind?: AttachmentKind): string | null {
  return type === 'ATTACHMENT' ? ICONES_PIECE[kind ?? 'AUTRE'] : null;
}

/**
 * Texte du dernier message dans la liste des discussions, comme WhatsApp (l'icône vient d'iconeDernierMessage) :
 * « Photo » (ou la légende), « Document », « Message vocal », « Sticker ».
 */
export function texteDernierMessage(type?: GroupMessageType, kind?: AttachmentKind, contenu?: string): string {
  if (type === 'STICKER') return 'Sticker';
  if (type === 'ATTACHMENT') {
    const libelle = kind ? LIBELLES[kind] : 'Pièce jointe';
    return kind !== 'AUDIO' && contenu ? contenu : libelle;
  }
  return contenu ?? '';
}
