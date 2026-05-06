import { useEffect, useRef, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import { useAuth } from '../contexts/AuthContext';
import { useClientConfig } from '../contexts/ClientConfigContext';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder';
import { useTranscription } from '../hooks/useTranscription';
import { useHealthPoller } from '../hooks/useHealthPoller';
import { AudioPlayback } from '../components/AudioPlayback';
import { AudioLevelIndicator } from '../components/AudioLevelIndicator';
import { CameraCapture } from '../components/CameraCapture';
import { createExpense, getExpense } from '../db/expenses';
import { db } from '../db/database';
import { logger } from '../services/logger';
import { isMediaRecorderSupported } from '../utils/mimeDetection';
import { Spinner } from '../components/Spinner';

export function RecordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { employee } = useAuth();
  const { camera_capture_enabled } = useClientConfig();
  const [searchParams] = useSearchParams();
  const [expenseDeviceUuid, setExpenseDeviceUuid] = useState<string | null>(null);
  const transcriptionAttemptedRef = useRef(false);

  const {
    state,
    permission,
    duration,
    error,
    audioBlob,
    audioMimeType,
    isPlaying,
    audioLevels,
    maxDurationReached,
    requestPermission,
    reRecord: baseReRecord,
    continueRecording,
    togglePlayback,
    onPointerDown,
    onPointerUp,
    onPointerCancel,
  } = useVoiceRecorder({ expenseDeviceUuid: expenseDeviceUuid || '' });

  const [showReRecordConfirm, setShowReRecordConfirm] = useState(false);
  const [showNoImageConfirm, setShowNoImageConfirm] = useState(false);

  const hasImage = useLiveQuery(
    async () => {
      if (!expenseDeviceUuid) return false;
      const expense = await db.expenses.where('device_uuid').equals(expenseDeviceUuid).first();
      return !!expense?.image_blob;
    },
    [expenseDeviceUuid],
    false,
  );

  const { isOnline } = useHealthPoller();
  const {
    isProcessing,
    transcription,
    error: transcriptionError,
    triggerProcessing,
    reset: resetTranscription,
  } = useTranscription();

  // Auto-trigger transcription when recording finishes and online
  useEffect(() => {
    if (state !== 'review' || !audioBlob || !audioMimeType || !expenseDeviceUuid) return;
    if (transcription || isProcessing || transcriptionAttemptedRef.current) return;

    if (!isOnline) {
      logger.info('record', 'Offline — transcription deferred until reconnect');
      return;
    }

    logger.info('record', 'Auto-triggering transcription', {
      expenseUuid: expenseDeviceUuid,
      mimeType: audioMimeType,
      blobSize: audioBlob.size,
    });
    transcriptionAttemptedRef.current = true;
    triggerProcessing(audioBlob, audioMimeType, expenseDeviceUuid);
  }, [state, audioBlob, audioMimeType, expenseDeviceUuid, isOnline, transcription, isProcessing, triggerProcessing]);

  // Auto-retry transcription on reconnect
  useEffect(() => {
    if (!isOnline || state !== 'review' || !audioBlob || !audioMimeType || !expenseDeviceUuid) return;
    if (transcription || isProcessing || transcriptionAttemptedRef.current) return;

    logger.info('record', 'Reconnected — retrying transcription');
    transcriptionAttemptedRef.current = true;
    triggerProcessing(audioBlob, audioMimeType, expenseDeviceUuid);
  }, [isOnline]);

  const reRecord = () => {
    transcriptionAttemptedRef.current = false;
    resetTranscription();
    baseReRecord();
    setShowReRecordConfirm(false);
  };

  const handleContinue = () => {
    transcriptionAttemptedRef.current = false;
    resetTranscription();
    continueRecording();
  };

  const handleReviewClick = async () => {
    if (!expenseDeviceUuid) return;
    if (!camera_capture_enabled) {
      navigate(`/review?expense=${expenseDeviceUuid}`);
      return;
    }
    // Check if image was captured
    const expense = await getExpense(expenseDeviceUuid);
    if (expense?.image_blob) {
      navigate(`/review?expense=${expenseDeviceUuid}`);
    } else {
      setShowNoImageConfirm(true);
    }
  };

  useEffect(() => {
    const loadOrCreateExpense = async () => {
      if (!employee) return;

      const expenseParam = searchParams.get('expense');
      let deviceUuid: string;

      if (expenseParam) {
        const expense = await getExpense(expenseParam);
        if (expense && expense.employee_id === employee.id) {
          deviceUuid = expense.device_uuid;
        } else {
          deviceUuid = await createExpense({}, employee.id);
        }
      } else {
        // Reuse existing empty draft or create new one (prevents orphan drafts)
        const existingDraft = await db.expenses
          .where('employee_id').equals(employee.id)
          .filter(e => e.status === 'draft' && !e.audio_blob)
          .first();

        if (existingDraft) {
          deviceUuid = existingDraft.device_uuid;
        } else {
          deviceUuid = await createExpense({}, employee.id);
        }
      }

      setExpenseDeviceUuid(deviceUuid);
    };

    loadOrCreateExpense();
  }, [searchParams, employee]);

  const formatDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return t('recorder.duration_format', {
      minutes: mins.toString().padStart(2, '0'),
      seconds: secs.toString().padStart(2, '0'),
      interpolation: { escapeValue: false },
    });
  };

  if (!isMediaRecorderSupported()) {
    return (
      <div className="flex flex-col items-center justify-center min-h-center text-center ps-4 pe-4">
        <div className="w-16 h-16 mb-4 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
          <svg className="w-8 h-8 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h2 className="text-xl font-bold text-content-primary mb-2">{t('recorder.error.unsupported')}</h2>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center ps-4 pe-4">
      {error && (
        <div className="mb-6 p-4 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 max-w-sm">
          <div className="flex items-start gap-3">
            <svg className="w-5 h-5 text-red-600 dark:text-red-400 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            <div className="text-start">
              <p className="text-sm font-medium text-red-800 dark:text-red-300">{t(error)}</p>
            </div>
          </div>
        </div>
      )}

      {state === 'idle' && (
        <>
          <button
            type="button"
            onPointerDown={permission === 'denied' ? undefined : onPointerDown}
            onPointerUp={permission === 'denied' ? undefined : onPointerUp}
            onPointerCancel={permission === 'denied' ? undefined : onPointerCancel}
            disabled={permission === 'denied'}
            className={`touch-none w-32 h-32 min-w-32 min-h-32 rounded-full flex items-center justify-center transition-ui ${
              permission === 'denied'
                ? 'bg-gray-300 dark:bg-gray-600 cursor-not-allowed'
                : 'bg-red-600 hover:bg-red-700 dark:bg-red-700 dark:hover:bg-red-600 active:bg-red-800 focus-ring shadow-lg'
            }`}
          >
            <svg className="w-14 h-14 text-white" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.91-3c-.49 0-.9.36-.98.85C16.52 14.2 14.47 16 12 16s-4.52-1.8-4.93-4.15c-.08-.49-.49-.85-.98-.85-.61 0-1.09.54-1 1.14.49 3 2.89 5.35 5.91 5.78V20c0 .55.45 1 1 1s1-.45 1-1v-2.08c3.02-.43 5.42-2.78 5.91-5.78.1-.6-.39-1.14-1-1.14z" />
            </svg>
          </button>
          <p className="mt-6 text-base text-content-primary">
            {permission === 'denied'
              ? t('recorder.error.permission_denied')
              : t('recorder.hold_to_record')}
          </p>
          {permission === 'denied' && (
            <button
              type="button"
              onClick={requestPermission}
              className="mt-4 ps-4 pe-4 py-2 text-sm font-medium text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 focus:outline-none focus:underline"
            >
              {t('common.retry')}
            </button>
          )}

          {hasImage && expenseDeviceUuid && (
            <button
              type="button"
              onClick={() => navigate(`/review?expense=${expenseDeviceUuid}`)}
              className="mt-6 min-h-12 ps-6 pe-6 py-3 bg-primary-600 text-white rounded-xl font-medium hover:bg-primary-700 dark:bg-primary-700 dark:hover:bg-primary-600 focus-ring transition-ui"
            >
              {t('recorder.review_expense')}
            </button>
          )}
        </>
      )}

      {state === 'recording' && (
        <>
          <div className="relative w-32 h-32">
            <div className="absolute inset-0 rounded-full bg-red-600 animate-ping opacity-75"></div>
            <button
              type="button"
              onPointerDown={onPointerDown}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerCancel}
              className="touch-none relative w-32 h-32 min-w-32 min-h-32 rounded-full bg-red-600 dark:bg-red-700 flex items-center justify-center focus-ring shadow-lg"
            >
              <svg className="w-14 h-14 text-white" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.91-3c-.49 0-.9.36-.98.85C16.52 14.2 14.47 16 12 16s-4.52-1.8-4.93-4.15c-.08-.49-.49-.85-.98-.85-.61 0-1.09.54-1 1.14.49 3 2.89 5.35 5.91 5.78V20c0 .55.45 1 1 1s1-.45 1-1v-2.08c3.02-.43 5.42-2.78 5.91-5.78.1-.6-.39-1.14-1-1.14z" />
              </svg>
            </button>
          </div>
          <div className="mt-4">
            <AudioLevelIndicator levels={audioLevels} />
          </div>
          <p className="mt-4 text-lg font-semibold text-red-600">
            {formatDuration(duration)}
          </p>
          <p className="mt-2 text-sm text-content-secondary">
            {t('recorder.release_to_stop')}
          </p>
        </>
      )}

      {state === 'review' && (
        <>
          <AudioPlayback
            isPlaying={isPlaying}
            elapsed={duration}
            onToggle={togglePlayback}
          />

          {/* Transcription loading */}
          {isProcessing && (
            <div className="mt-4 w-full max-w-sm">
              <div className="p-4 rounded-lg bg-surface-secondary border border-border-default">
                <div className="flex items-center gap-3">
                  <Spinner size="sm" />
                  <p className="text-sm text-content-primary">{t('recorder.transcribing')}</p>
                </div>
              </div>
            </div>
          )}

          {/* Transcription result */}
          {transcription && !isProcessing && (
            <div className="mt-4 w-full max-w-sm" aria-live="polite" aria-atomic="true">
              <div className="p-4 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
                <div className="flex items-center gap-2 mb-2">
                  <svg className="w-4 h-4 text-green-600 dark:text-green-400 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                  <span className="text-sm font-medium text-green-800 dark:text-green-300">{t('recorder.transcription_label')}</span>
                </div>
                <p className="text-sm text-content-primary whitespace-pre-wrap text-start">{transcription}</p>
              </div>
            </div>
          )}

          {/* Transcription error */}
          {transcriptionError && !isProcessing && (
            <div className="mt-4 w-full max-w-sm" aria-live="assertive" aria-atomic="true">
              <div className="p-3 rounded-lg bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800">
                <p className="text-sm font-medium text-yellow-800 dark:text-yellow-300">{t('recorder.transcription_failed')}</p>
                <p className="text-xs text-yellow-700 dark:text-yellow-300 mt-1">{transcriptionError}</p>
              </div>
            </div>
          )}

          {/* Offline notice */}
          {!isOnline && !transcription && !isProcessing && (
            <div className="mt-4 w-full max-w-sm" aria-live="polite" aria-atomic="true">
              <div className="p-3 rounded-lg bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 text-center">
                <p className="text-sm text-yellow-800 dark:text-yellow-300">{t('recorder.offline_transcription_notice')}</p>
              </div>
            </div>
          )}

          {/* Max duration reached notice */}
          {maxDurationReached && (
            <div className="mt-4 w-full max-w-sm" aria-live="polite" aria-atomic="true">
              <div className="p-3 rounded-lg bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800 text-center">
                <p className="text-sm text-primary-700 dark:text-primary-300">{t('recorder.max_reached_info')}</p>
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-col gap-3 w-full max-w-sm">
            {expenseDeviceUuid && !showNoImageConfirm && (
              <button
                type="button"
                onClick={handleReviewClick}
                className="min-h-12 ps-6 pe-6 py-3 bg-primary-600 text-white rounded-xl font-medium hover:bg-primary-700 dark:bg-primary-700 dark:hover:bg-primary-600 focus-ring transition-ui"
              >
                {t('recorder.review_expense')}
              </button>
            )}

            {/* No-image confirmation dialog */}
            {showNoImageConfirm && expenseDeviceUuid && (
              <div className="p-4 bg-surface-secondary rounded-lg border border-border-default space-y-3">
                <div className="flex items-center gap-2 justify-center">
                  <svg className="w-5 h-5 text-yellow-600 dark:text-yellow-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  <p className="text-sm font-medium text-content-primary text-center">{t('recorder.no_image_title')}</p>
                </div>
                <p className="text-xs text-content-secondary text-center">{t('recorder.no_image_hint')}</p>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => navigate(`/review?expense=${expenseDeviceUuid}`)}
                    className="flex-1 min-h-11 py-2 bg-surface-elevated text-content-primary rounded-lg font-medium text-sm border border-border-default hover:bg-gray-100 dark:hover:bg-gray-700 focus-ring-secondary transition-ui"
                  >
                    {t('recorder.no_image_continue')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowNoImageConfirm(false)}
                    className="flex-1 min-h-11 py-2 bg-primary-600 text-white rounded-lg font-medium text-sm hover:bg-primary-700 focus-ring transition-ui"
                  >
                    {t('recorder.no_image_add_photo')}
                  </button>
                </div>
              </div>
            )}
            {maxDurationReached && (
              <button
                type="button"
                onClick={handleContinue}
                className="min-h-12 ps-6 pe-6 py-3 bg-red-600 text-white rounded-xl font-medium hover:bg-red-700 dark:bg-red-700 dark:hover:bg-red-600 focus-ring transition-ui"
              >
                {t('recorder.continue_recording')}
              </button>
            )}

            {/* Re-record with confirmation */}
            {!showReRecordConfirm ? (
              <button
                type="button"
                onClick={() => setShowReRecordConfirm(true)}
                className="min-h-11 min-w-[120px] ps-6 pe-6 py-3 bg-surface-secondary hover:bg-gray-200 dark:hover:bg-gray-700 text-content-primary rounded-lg font-medium focus-ring-secondary transition-ui"
              >
                {t('recorder.re_record')}
              </button>
            ) : (
              <div className="p-4 bg-surface-secondary rounded-lg border border-border-default space-y-3">
                <p className="text-sm text-content-primary text-center">{t('recorder.confirm_re_record')}</p>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={reRecord}
                    className="flex-1 min-h-11 py-2 bg-red-600 text-white rounded-lg font-medium text-sm hover:bg-red-700 focus-ring transition-ui"
                  >
                    {t('recorder.confirm_re_record_yes')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowReRecordConfirm(false)}
                    className="flex-1 min-h-11 py-2 bg-surface-elevated text-content-primary rounded-lg font-medium text-sm border border-border-default hover:bg-gray-100 dark:hover:bg-gray-700 focus-ring-secondary transition-ui"
                  >
                    {t('recorder.confirm_re_record_no')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {camera_capture_enabled && expenseDeviceUuid && (
        <div className="mt-8 border-t border-border-default pt-6 w-full text-start">
          <CameraCapture expenseDeviceUuid={expenseDeviceUuid} />
        </div>
      )}
    </div>
  );
}
