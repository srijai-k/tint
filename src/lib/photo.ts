import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { setSetting } from './settings';

// Pick a profile picture from the photo library, crop it square, shrink it
// to a small JPEG and keep it with the settings on this device.
export async function pickPhoto() {
  const r = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });
  if (r.canceled || !r.assets[0]) return false;
  const a = r.assets[0];
  const side = Math.min(a.width || 320, a.height || 320);
  const crop =
    a.width && a.height && a.width !== a.height
      ? [{ crop: { originX: (a.width - side) / 2, originY: (a.height - side) / 2, width: side, height: side } }]
      : [];
  const out = await manipulateAsync(a.uri, [...crop, { resize: { width: 320, height: 320 } }], {
    compress: 0.75,
    format: SaveFormat.JPEG,
    base64: true,
  });
  if (!out.base64) return false;
  setSetting('photo', `data:image/jpeg;base64,${out.base64}`);
  return true;
}

export const removePhoto = () => setSetting('photo', null);
