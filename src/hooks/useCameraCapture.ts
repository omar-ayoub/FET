import { useState, useRef, useCallback, useEffect } from 'react';
import { compressImage, convertHeicToJpeg } from '../utils/imageCompression';
import { getExpense, updateExpense } from '../db/expenses';

export interface CapturedImage {
  blob: Blob;
  previewUrl: string;
  originalSize: number;
  compressedSize: number;
}

export type CaptureState = 'empty' | 'has-image' | 'compressing' | 'previewing' | 'error';

export interface UseCameraCaptureOptions {
  expenseDeviceUuid: string;
}

export interface UseCameraCaptureReturn {
  state: CaptureState;
  previewUrl: string | null;
  error: string | null;
  capturePhoto: () => void;
  selectPhoto: () => void;
  confirmPhoto: () => Promise<void>;
  retakePhoto: () => void;
  removePhoto: () => Promise<void>;
  cameraInputRef: React.RefObject<HTMLInputElement>;
  galleryInputRef: React.RefObject<HTMLInputElement>;
}

export function useCameraCapture({ expenseDeviceUuid }: UseCameraCaptureOptions): UseCameraCaptureReturn {
  const [state, setState] = useState<CaptureState>('empty');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  const capturedImageRef = useRef<CapturedImage | null>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const compressingRef = useRef(false);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  useEffect(() => {
    const loadExistingImage = async () => {
      try {
        const expense = await getExpense(expenseDeviceUuid);
        if (expense?.image_blob) {
          const url = URL.createObjectURL(expense.image_blob);
          setPreviewUrl(url);
          setState('has-image');
        }
      } catch (err) {
        console.error('Failed to load existing image:', err);
      }
    };

    loadExistingImage();
  }, [expenseDeviceUuid]);

  const processFile = useCallback(async (file: File) => {
    if (compressingRef.current) return;
    compressingRef.current = true;

    setState('compressing');
    setError(null);

    try {
      if (!file.type.startsWith('image/')) {
        throw new Error('camera.error.invalid_format');
      }

      const originalSize = file.size;
      let processedFile = file;

      if (file.type === 'image/heic' || file.type === 'image/heif') {
        processedFile = await convertHeicToJpeg(file);
      }

      const compressedBlob = await compressImage(processedFile);
      const url = URL.createObjectURL(compressedBlob);

      capturedImageRef.current = {
        blob: compressedBlob,
        previewUrl: url,
        originalSize,
        compressedSize: compressedBlob.size,
      };

      setPreviewUrl(url);
      setState('previewing');
    } catch (err) {
      console.error('Image processing failed:', err);
      const errorMessage = err instanceof Error && err.message.startsWith('camera.error.')
        ? err.message
          : 'camera.error.compression_failed';
      setError(errorMessage);
      setState('error');
    } finally {
      compressingRef.current = false;
    }
  }, []);

  const capturePhoto = useCallback(() => {
    if (compressingRef.current) return;
    cameraInputRef.current?.click();
  }, []);

  const selectPhoto = useCallback(() => {
    if (compressingRef.current) return;
    galleryInputRef.current?.click();
  }, []);

  const confirmPhoto = useCallback(async () => {
    if (!capturedImageRef.current || state !== 'previewing') return;

    try {
      await updateExpense(expenseDeviceUuid, {
        image_blob: capturedImageRef.current.blob,
      });

      if (capturedImageRef.current.previewUrl !== previewUrl) {
        URL.revokeObjectURL(capturedImageRef.current.previewUrl);
      }

      capturedImageRef.current = null;
      setState('has-image');
    } catch (err) {
      console.error('Failed to save image:', err);
      if (err instanceof Error && (err.name === 'QuotaExceededError' || err.message.includes('QuotaExceeded') || err.message.includes('quota'))) {
        setError('camera.error.storage_full');
      } else {
        setError('camera.error.compression_failed');
      }
      setState('error');
    }
  }, [expenseDeviceUuid, state, previewUrl]);

  const retakePhoto = useCallback(() => {
    if (capturedImageRef.current?.previewUrl) {
      URL.revokeObjectURL(capturedImageRef.current.previewUrl);
    }
    capturedImageRef.current = null;
    setPreviewUrl(null);
    setError(null);
    setState('empty');
  }, []);

  const removePhoto = useCallback(async () => {
    try {
      await updateExpense(expenseDeviceUuid, { image_blob: null });

      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
      }

      if (capturedImageRef.current?.previewUrl) {
        URL.revokeObjectURL(capturedImageRef.current.previewUrl);
        capturedImageRef.current = null;
      }

      setError(null);
      setState('empty');
    } catch (err) {
      console.error('Failed to remove image:', err);
      setError('camera.error.compression_failed');
      setState('error');
    }
  }, [expenseDeviceUuid, previewUrl]);

  useEffect(() => {
    const cameraInput = cameraInputRef.current;
    const galleryInput = galleryInputRef.current;

    const handleCameraChange = (e: Event) => {
      const target = e.target as HTMLInputElement;
      const file = target.files?.[0];
      if (file) {
        processFile(file);
      }
      target.value = '';
    };

    const handleGalleryChange = (e: Event) => {
      const target = e.target as HTMLInputElement;
      const file = target.files?.[0];
      if (file) {
        processFile(file);
      }
      target.value = '';
    };

    if (cameraInput) {
      cameraInput.addEventListener('change', handleCameraChange);
    }
    if (galleryInput) {
      galleryInput.addEventListener('change', handleGalleryChange);
    }

    return () => {
      if (cameraInput) {
        cameraInput.removeEventListener('change', handleCameraChange);
      }
      if (galleryInput) {
        galleryInput.removeEventListener('change', handleGalleryChange);
      }
    };
  }, [processFile]);

  return {
    state,
    previewUrl,
    error,
    capturePhoto,
    selectPhoto,
    confirmPhoto,
    retakePhoto,
    removePhoto,
    cameraInputRef,
    galleryInputRef,
  };
}
