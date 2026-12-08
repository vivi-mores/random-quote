import type { ComponentRef, RefObject } from 'react';
import { Share, type View } from 'react-native';
import * as Sharing from 'expo-sharing';
import { captureRef, releaseCapture } from 'react-native-view-shot';

export const shareQuote = async (
  cardRef: RefObject<ComponentRef<typeof View> | null>,
  quote: string,
) => {
  if (!(await Sharing.isAvailableAsync())) {
    await Share.share({ message: quote });
    return;
  }

  if (!cardRef.current) {
    throw new Error('The quote card is not ready yet.');
  }

  const uri = await captureRef(cardRef, {
    format: 'png',
    quality: 1,
    result: 'tmpfile',
  });

  try {
    await Sharing.shareAsync(uri, {
      mimeType: 'image/png',
      UTI: 'public.png',
      dialogTitle: 'Share quote',
    });
  } finally {
    releaseCapture(uri);
  }
};
