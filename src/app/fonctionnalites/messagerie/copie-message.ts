import { htmlSticker, stickerParCode } from '../../commun/components/selecteur-sticker/stickers';

/** Message copiable : un texte (ou une légende), ou un sticker. */
export interface MessageCopiable {
  type?: string;
  content?: string;
  sticker?: string;
}

export const estCopiable = (m: MessageCopiable): boolean => (m.type === 'STICKER' && !!m.sticker) || !!m.content?.trim();

/**
 * Copie un message dans le presse-papiers : le texte, ou le sticker en HTML et en texte
 * (recollé dans un fil, il repart comme sticker ; voir codeStickerDansHtml).
 */
export async function copierMessage(m: MessageCopiable): Promise<void> {
  if (m.type === 'STICKER' && m.sticker) {
    const html = htmlSticker(m.sticker, location.origin);
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      await navigator.clipboard.write([
        new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([`Sticker ${stickerParCode(m.sticker)?.libelle ?? m.sticker}`], { type: 'text/plain' }) }),
      ]);
      return;
    }
  }
  await navigator.clipboard.writeText(m.content ?? '');
}
