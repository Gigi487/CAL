import { useMemo, useState } from 'react';
import { Image } from 'react-native';
import { isStoredImageReadable } from '@/services/images';
import { useTheme } from '@/theme';
import type { TypeVariant } from '@/theme/tokens';
import { Txt } from './Txt';

/**
 * The profile picture, or the name's initial in semola-text when there is none, the
 * stored file is gone, or it fails to decode. The parent draws the circle and clips it.
 */
export function Avatar({ uri, name, size, initialVariant }: { uri: string | null | undefined; name: string; size: number; initialVariant: TypeVariant }) {
  const { c } = useTheme();
  const [failed, setFailed] = useState<string | null>(null);
  const readable = useMemo(() => (uri ? isStoredImageReadable(uri) : false), [uri]);

  if (uri && readable && failed !== uri) {
    return <Image source={{ uri }} style={{ width: size, height: size }} resizeMode="cover" onError={() => setFailed(uri)} accessibilityIgnoresInvertColors />;
  }
  return (
    <Txt variant={initialVariant} color={c.semolaText}>
      {(name.trim() || 'C').charAt(0).toUpperCase()}
    </Txt>
  );
}
