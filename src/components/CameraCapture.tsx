import { useTranslation } from 'react-i18next';
import { useCameraCapture } from '../hooks/useCameraCapture';

export interface CameraCaptureProps {
  expenseDeviceUuid: string;
}

export function CameraCapture({ expenseDeviceUuid }: CameraCaptureProps) {
  const { t } = useTranslation();
  const {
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
  } = useCameraCapture({ expenseDeviceUuid });

  const minButtonSize = '44px';

  return (
    <div className="w-full max-w-md mx-auto px-4 py-6" aria-busy={state === 'compressing'}>
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        aria-hidden="true"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        aria-hidden="true"
      />

      {state === 'empty' && (
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={capturePhoto}
            className={`flex items-center justify-center gap-2 px-6 py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-lg font-medium focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 transition-colors`}
            style={{ minWidth: minButtonSize, minHeight: minButtonSize }}
            aria-label={t('camera.take_photo')}
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            {t('camera.take_photo')}
          </button>
          <button
            type="button"
            onClick={selectPhoto}
            className={`flex items-center justify-center gap-2 px-6 py-3 bg-gray-100 hover:bg-gray-200 text-gray-900 rounded-lg font-medium focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-offset-2 transition-colors`}
            style={{ minWidth: minButtonSize, minHeight: minButtonSize }}
            aria-label={t('camera.choose_photo')}
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            {t('camera.choose_photo')}
          </button>
        </div>
      )}

      {state === 'compressing' && (
        <div className="flex flex-col items-center justify-center py-8">
          <div className="w-12 h-12 border-4 border-gray-200 border-t-primary-600 rounded-full animate-spin mb-4" role="status">
            <span className="sr-only">{t('camera.compressing')}</span>
          </div>
          <p className="text-gray-700">{t('camera.compressing')}</p>
        </div>
      )}

      {state === 'previewing' && previewUrl && (
        <div className="flex flex-col items-center gap-4">
          <div className="w-full max-w-xs">
            <img
              src={previewUrl}
              alt={t('camera.preview_alt')}
              className="w-full h-auto rounded-lg border border-gray-200"
            />
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={retakePhoto}
              className={`flex items-center justify-center gap-2 px-6 py-3 bg-gray-100 hover:bg-gray-200 text-gray-900 rounded-lg font-medium focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-offset-2 transition-colors`}
              style={{ minWidth: minButtonSize, minHeight: minButtonSize }}
              aria-label={t('camera.retake')}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              {t('camera.retake')}
            </button>
            <button
              type="button"
              onClick={confirmPhoto}
              className={`flex items-center justify-center gap-2 px-6 py-3 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 transition-colors`}
              style={{ minWidth: minButtonSize, minHeight: minButtonSize }}
              aria-label={t('camera.confirm')}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              {t('camera.confirm')}
            </button>
          </div>
        </div>
      )}

      {state === 'has-image' && previewUrl && (
        <div className="flex flex-col items-center gap-4">
          <div className="w-full max-w-xs">
            <img
              src={previewUrl}
              alt={t('camera.preview_alt')}
              className="w-full h-auto rounded-lg border border-gray-200"
            />
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={capturePhoto}
              className={`flex items-center justify-center gap-2 px-6 py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-lg font-medium focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 transition-colors`}
              style={{ minWidth: minButtonSize, minHeight: minButtonSize }}
              aria-label={t('camera.replace')}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              {t('camera.replace')}
            </button>
            <button
              type="button"
              onClick={removePhoto}
              className={`flex items-center justify-center gap-2 px-6 py-3 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg font-medium focus:outline-none focus:ring-2 focus:ring-red-400 focus:ring-offset-2 transition-colors`}
              style={{ minWidth: minButtonSize, minHeight: minButtonSize }}
              aria-label={t('camera.remove')}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              {t('camera.remove')}
            </button>
          </div>
        </div>
      )}

      {state === 'error' && error && (
        <div className="flex flex-col items-center gap-4">
          <div className="w-full p-4 rounded-lg bg-red-50 border border-red-200 max-w-sm">
            <div className="flex items-start gap-3">
              <svg className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
              <div className="text-start">
                <p className="text-sm font-medium text-red-800" role="alert">
                  {t(error)}
                </p>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={capturePhoto}
            className={`flex items-center justify-center gap-2 px-6 py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-lg font-medium focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 transition-colors`}
            style={{ minWidth: minButtonSize, minHeight: minButtonSize }}
            aria-label={t('common.retry')}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            {t('common.retry')}
          </button>
        </div>
      )}
    </div>
  );
}
