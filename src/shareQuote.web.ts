import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';
import { toPng } from 'html-to-image';

export const shareQuote = async (
  cardRef: RefObject<ComponentRef<typeof View> | null>,
  _quote: string,
) => {
  // React Native Web exposes the underlying DOM element through the View ref.
  const card = cardRef.current as unknown as HTMLElement | null;

  if (!card) {
    throw new Error('The quote card is not ready yet.');
  }

  const dataUrl = await toPng(card, { pixelRatio: 2 });
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = 'quote.png';
  document.body.appendChild(link);
  link.click();
  link.remove();
};
