import imageCompression from 'browser-image-compression';

export const COMPRESSION_OPTIONS = Object.freeze({
  maxSizeMB: 0.5,
  maxWidthOrHeight: 1920,
  useWebWorker: true,
  fileType: 'image/jpeg',
  initialQuality: 0.8,
});

export async function compressImage(file: File): Promise<Blob> {
  try {
    const compressedFile = await imageCompression(file, COMPRESSION_OPTIONS);
    return compressedFile;
  } catch (error) {
    console.error('Image compression failed:', error);
    throw error;
  }
}

export async function convertHeicToJpeg(file: File): Promise<File> {
  const mimeType = file.type.toLowerCase();
  
  if (mimeType === 'image/heic' || mimeType === 'image/heif') {
    if (typeof createImageBitmap !== 'undefined') {
      try {
        const bitmap = await createImageBitmap(file);
        const canvas = document.createElement('canvas');
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(bitmap, 0, 0);
          const jpegBlob = await new Promise<Blob | null>((resolve) => {
            canvas.toBlob(resolve, 'image/jpeg', 0.9);
          });
          bitmap.close();
          if (jpegBlob) {
            return new File([jpegBlob], file.name.replace(/\.[^.]+$/, '.jpg'), {
              type: 'image/jpeg',
            });
          }
        }
      } catch (error) {
        console.warn('Safari native HEIC decode failed:', error);
      }
    }

    try {
      const { default: heic2any } = await import('heic2any');
      const result = await heic2any({
        blob: file,
        toType: 'image/jpeg',
        quality: 0.9,
      });
      
      if (result instanceof Blob) {
        return new File([result], file.name.replace(/\.[^.]+$/, '.jpg'), {
          type: 'image/jpeg',
        });
      } else if (Array.isArray(result) && result[0] instanceof Blob) {
        return new File([result[0]], file.name.replace(/\.[^.]+$/, '.jpg'), {
          type: 'image/jpeg',
        });
      }
      
      throw new Error('camera.error.heic_unsupported');
    } catch (error) {
      console.warn('heic2any conversion failed:', error);
      throw new Error('camera.error.heic_unsupported');
    }
  }
  
  return file;
}
