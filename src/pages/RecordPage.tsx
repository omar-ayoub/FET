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
import { Button, Card } from '../components/ui';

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

  useEffect(() => {
    if (!isOnline || state !== 'review' || !audioBlob || !audioMimeType || !expenseDeviceUuid) return;
    if (transcription || isProcessing || transcriptionAttemptedRef.current) return;

    logger.info('record', 'Reconnected — retrying transcription');
    transcriptionAttemptedRef.current = true;
    triggerProcessing(audioBlob, audioMimeType, expenseDeviceUuid);
  }, [isOnline]); // eslint-disable-line react-hooks/exhaustive-deps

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
        const existingDraft = await db.expenses
          .where('employee_id')
          .equals(employee.id)
          .filter((e) => e.status === 'draft' && !e.audio_blob)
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
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-md">
        <div className="w-16 h-16 mb-md rounded-full bg-error/10 border-2 border-error/40 flex items-center justify-center text-error">
          <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h2 className="text-headline-md font-display text-on-surface mb-sm">
          {t('recorder.error.unsupported')}
        </h2>
      </div>
    );
  }

  const isRecording = state === 'recording';

  return (
    <div className="flex flex-col items-center pt-2xl pb-32 px-md min-h-[80vh]">
      {error && (
        <div
          className="mb-lg max-w-sm w-full p-md rounded border border-error/30 bg-error/10 text-error"
          role="alert"
        >
          <div className="flex items-start gap-sm">
            <svg className="w-5 h-5 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM8.707 7.293a1 1 0 0 0-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 1 0 1.414 1.414L10 11.414l1.293 1.293a1 1 0 0 0 1.414-1.414L11.414 10l1.293-1.293a1 1 0 0 0-1.414-1.414L10 8.586 8.707 7.293Z"
                clipRule="evenodd"
              />
            </svg>
            <p className="text-body-md text-start">{t(error)}</p>
          </div>
        </div>
      )}

      {(state === 'idle' || isRecording) && (
        <>
          {/* Instruction */}
          <div className="text-center mb-xl">
            <h1 className="text-headline-lg-mobile font-display text-on-surface mb-sm">
              {isRecording
                ? t('recorder.recording_in_progress', { defaultValue: t('recorder.hold_to_record') })
                : t('recorder.hold_to_record')}
            </h1>
            {!isRecording && (
              <p className="text-body-md text-on-surface-variant max-w-sm">
                {permission === 'denied'
                  ? t('recorder.error.permission_denied')
                  : t('recorder.subtitle', '')}
              </p>
            )}
          </div>

          {/* Record card with brutalist waveform + mic disc */}
          <Card surface="low" size="lg" padding="lg" className="w-full max-w-sm flex flex-col items-center">
            {/* Timer — neutral; ember is reserved for the mic disc */}
            {isRecording && (
              <div className="flex items-center gap-sm mb-lg">
                <span className="w-3 h-3 rounded-full bg-on-surface-variant" aria-hidden="true" />
                <span className="font-display text-display text-on-surface tabular-nums-latn tracking-wider">
                  {formatDuration(duration)}
                </span>
              </div>
            )}

            {/* Waveform */}
            <div className="w-full mb-xl">
              <AudioLevelIndicator levels={audioLevels} />
            </div>

            {/* Mic disc — full 128px is the hit target; 96px ember is the visual */}
            <button
              type="button"
              onPointerDown={permission === 'denied' ? undefined : onPointerDown}
              onPointerUp={permission === 'denied' ? undefined : onPointerUp}
              onPointerCancel={permission === 'denied' ? undefined : onPointerCancel}
              disabled={permission === 'denied'}
              className="touch-none w-32 h-32 rounded-full flex items-center justify-center disabled:cursor-not-allowed group"
              aria-label={t('recorder.hold_to_record')}
            >
              <span
                aria-hidden="true"
                className={`w-24 h-24 rounded-full flex items-center justify-center transition-transform group-active:scale-95 ${
                  permission === 'denied'
                    ? 'bg-surface-container-high text-on-surface-variant'
                    : 'bg-ember text-obsidian'
                }`}
              >
                <svg className="w-12 h-12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3Zm5.91-3c-.49 0-.9.36-.98.85C16.52 14.2 14.47 16 12 16s-4.52-1.8-4.93-4.15c-.08-.49-.49-.85-.98-.85-.61 0-1.09.54-1 1.14.49 3 2.89 5.35 5.91 5.78V20c0 .55.45 1 1 1s1-.45 1-1v-2.08c3.02-.43 5.42-2.78 5.91-5.78.1-.6-.39-1.14-1-1.14Z" />
                </svg>
              </span>
            </button>

            <p className="text-label-lg uppercase tracking-wider text-on-surface-variant mt-lg">
              {isRecording ? t('recorder.release_to_stop') : t('recorder.hold_to_record')}
            </p>
          </Card>

          {state === 'idle' && permission === 'denied' && (
            <Button variant="ghost" size="sm" className="mt-md" onClick={requestPermission}>
              {t('common.retry')}
            </Button>
          )}

          {state === 'idle' && hasImage && expenseDeviceUuid && (
            <Button
              variant="primary"
              className="mt-lg"
              onClick={() => navigate(`/review?expense=${expenseDeviceUuid}`)}
            >
              {t('recorder.review_expense')}
            </Button>
          )}
        </>
      )}

      {state === 'review' && (
        <>
          <Card surface="low" size="lg" padding="lg" className="w-full max-w-sm">
            <AudioPlayback isPlaying={isPlaying} elapsed={duration} onToggle={togglePlayback} />
          </Card>

          {/* Single status slot — content swaps based on state; reduces stacked alerts */}
          <div className="mt-md w-full max-w-sm" aria-live="polite" aria-atomic="true">
            {isProcessing && (
              <div className="p-md rounded border border-outline-variant bg-surface-container flex items-center gap-sm">
                <Spinner size="sm" />
                <p className="text-body-md text-on-surface">{t('recorder.transcribing')}</p>
              </div>
            )}

            {transcription && !isProcessing && (
              <div className="p-md rounded border border-tertiary/30 bg-tertiary/10">
                <div className="flex items-center gap-sm mb-sm">
                  <CheckIcon />
                  <span className="text-label-md font-semibold text-tertiary">
                    {t('recorder.transcription_label')}
                  </span>
                </div>
                <p className="text-body-md text-on-surface whitespace-pre-wrap text-start">
                  {transcription}
                </p>
              </div>
            )}

            {transcriptionError && !isProcessing && (
              <div className="p-sm rounded border border-error/30 bg-error/10" role="alert">
                <p className="text-label-md font-semibold text-error">
                  {t('recorder.transcription_failed')}
                </p>
                <p className="text-label-md mt-1 text-error opacity-90">{transcriptionError}</p>
                {audioBlob && audioMimeType && expenseDeviceUuid && isOnline && (
                  <Button
                    variant="secondary"
                    size="sm"
                    className="mt-sm"
                    onClick={() => {
                      transcriptionAttemptedRef.current = true;
                      resetTranscription();
                      triggerProcessing(audioBlob, audioMimeType, expenseDeviceUuid);
                    }}
                  >
                    {t('recorder.transcribe_now')}
                  </Button>
                )}
              </div>
            )}

            {!isOnline && !transcription && !transcriptionError && !isProcessing && (
              <div className="p-sm rounded border border-outline-variant bg-surface-container text-on-surface-variant text-center">
                <p className="text-label-md">{t('recorder.offline_transcription_notice')}</p>
              </div>
            )}

            {maxDurationReached && !isProcessing && !transcription && !transcriptionError && (
              <div className="p-sm rounded border border-tertiary/30 bg-tertiary/10 text-tertiary text-center">
                <p className="text-label-md">{t('recorder.max_reached_info')}</p>
              </div>
            )}
          </div>

          <div className="mt-lg flex flex-col gap-sm w-full max-w-sm">
            {expenseDeviceUuid && !showNoImageConfirm && (
              <Button variant="primary" fullWidth onClick={handleReviewClick}>
                {t('recorder.review_expense')}
              </Button>
            )}

            {showNoImageConfirm && expenseDeviceUuid && (
              <div className="p-md bg-surface-container rounded border border-outline-variant space-y-sm">
                <div className="flex items-center gap-sm justify-center">
                  <svg className="w-5 h-5 text-secondary flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 0 1 2-2h.93a2 2 0 0 0 1.664-.89l.812-1.22A2 2 0 0 1 10.07 4h3.86a2 2 0 0 1 1.664.89l.812 1.22A2 2 0 0 0 18.07 7H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9Z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                  </svg>
                  <p className="text-label-lg text-on-surface text-center">
                    {t('recorder.no_image_title')}
                  </p>
                </div>
                <p className="text-body-md text-on-surface-variant text-center">
                  {t('recorder.no_image_hint')}
                </p>
                <div className="flex gap-sm">
                  <Button
                    variant="secondary"
                    className="flex-1"
                    onClick={() => navigate(`/review?expense=${expenseDeviceUuid}`)}
                  >
                    {t('recorder.no_image_continue')}
                  </Button>
                  <Button
                    variant="primary"
                    className="flex-1"
                    onClick={() => setShowNoImageConfirm(false)}
                  >
                    {t('recorder.no_image_add_photo')}
                  </Button>
                </div>
              </div>
            )}

            {maxDurationReached && (
              <Button variant="secondary" fullWidth onClick={handleContinue}>
                {t('recorder.continue_recording')}
              </Button>
            )}

            {!showReRecordConfirm ? (
              <Button variant="secondary" fullWidth onClick={() => setShowReRecordConfirm(true)}>
                {t('recorder.re_record')}
              </Button>
            ) : (
              <Card padding="md" className="space-y-sm">
                <p className="text-body-md text-on-surface text-center">
                  {t('recorder.confirm_re_record')}
                </p>
                <div className="flex gap-sm">
                  <Button variant="danger" className="flex-1" onClick={reRecord}>
                    {t('recorder.confirm_re_record_yes')}
                  </Button>
                  <Button
                    variant="secondary"
                    className="flex-1"
                    onClick={() => setShowReRecordConfirm(false)}
                  >
                    {t('recorder.confirm_re_record_no')}
                  </Button>
                </div>
              </Card>
            )}
          </div>
        </>
      )}

      {camera_capture_enabled && expenseDeviceUuid && (
        <div className="mt-xl border-t border-outline-variant pt-lg w-full max-w-sm text-start">
          <CameraCapture expenseDeviceUuid={expenseDeviceUuid} />
        </div>
      )}
    </div>
  );
}

function CheckIcon() {
  return (
    <svg className="w-4 h-4 text-tertiary flex-shrink-0" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M16.707 5.293a1 1 0 0 1 0 1.414l-8 8a1 1 0 0 1-1.414 0l-4-4a1 1 0 1 1 1.414-1.414L8 12.586l7.293-7.293a1 1 0 0 1 1.414 0Z"
        clipRule="evenodd"
      />
    </svg>
  );
}
