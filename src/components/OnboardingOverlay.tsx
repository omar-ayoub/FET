import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

interface OnboardingOverlayProps {
  onDismiss: () => void;
}

const slides = [
  {
    id: 'record',
    icon: '🎤',
  },
  {
    id: 'review',
    icon: '✅',
  },
  {
    id: 'sync',
    icon: '🔄',
  },
];

export function OnboardingOverlay({ onDismiss }: OnboardingOverlayProps) {
  const { t } = useTranslation();
  const [currentSlide, setCurrentSlide] = useState(0);

  // Check if onboarding has been completed
  const isDone = localStorage.getItem('pillars-onboarding-done');
  if (isDone) {
    return null;
  }

  const slide = slides[currentSlide];
  const isFirstSlide = currentSlide === 0;
  const isLastSlide = currentSlide === slides.length - 1;

  const handleNext = () => {
    if (!isLastSlide) {
      setCurrentSlide(currentSlide + 1);
    }
  };

  const handlePrev = () => {
    if (!isFirstSlide) {
      setCurrentSlide(currentSlide - 1);
    }
  };

  const handleSkip = () => {
    localStorage.setItem('pillars-onboarding-done', 'true');
    onDismiss();
  };

  const handleGetStarted = () => {
    localStorage.setItem('pillars-onboarding-done', 'true');
    onDismiss();
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-bg-primary rounded-lg shadow-lg max-w-md w-full max-h-screen overflow-y-auto">
        {/* Slide Content */}
        <div className="p-8 text-center min-h-96 flex flex-col items-center justify-center">
          {/* Icon */}
          <div className="text-6xl mb-6">{slide.icon}</div>

          {/* Title */}
          <h2 className="text-2xl font-bold text-content-primary mb-4">
            {t(`onboarding.slide${currentSlide + 1}.title`)}
          </h2>

          {/* Body */}
          <p className="text-content-secondary mb-8 leading-relaxed">
            {t(`onboarding.slide${currentSlide + 1}.body`)}
          </p>

          {/* Slide Indicators */}
          <div className="flex gap-2 mb-8 justify-center">
            {slides.map((_, index) => (
              <div
                key={index}
                className={`h-2 rounded-full transition-colors ${
                  index === currentSlide
                    ? 'bg-accent-default w-8'
                    : 'bg-border-default w-2'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Navigation and Actions */}
        <div className="bg-bg-secondary p-6 border-t border-border-default">
          {/* Back/Skip Buttons */}
          <div className="flex gap-3 mb-4">
            {!isFirstSlide && (
              <button
                onClick={handlePrev}
                className="h-12 px-4 bg-bg-tertiary text-content-primary rounded hover:bg-border-default transition-colors font-medium"
              >
                ← {t('onboarding.back')}
              </button>
            )}
            {!isLastSlide && (
              <button
                onClick={handleSkip}
                className="h-12 px-4 bg-bg-tertiary text-content-secondary rounded hover:bg-border-default transition-colors font-medium ms-auto"
              >
                {t('onboarding.skip')}
              </button>
            )}
          </div>

          {/* Main Action Buttons */}
          <div className="flex gap-3">
            {!isLastSlide && !isFirstSlide && (
              <button
                onClick={handleNext}
                className="flex-1 h-12 bg-accent-default text-white rounded hover:bg-accent-hover transition-colors font-medium"
              >
                {t('onboarding.next')} →
              </button>
            )}
            {isFirstSlide && (
              <button
                onClick={handleNext}
                className="flex-1 h-12 bg-accent-default text-white rounded hover:bg-accent-hover transition-colors font-medium"
              >
                {t('onboarding.next')} →
              </button>
            )}
            {isLastSlide && (
              <button
                onClick={handleGetStarted}
                className="flex-1 h-12 bg-accent-default text-white rounded hover:bg-accent-hover transition-colors font-medium"
              >
                {t('onboarding.get_started')}
              </button>
            )}
          </div>

          {/* Progress Text */}
          <div className="text-center mt-4 text-sm text-content-tertiary">
            {currentSlide + 1} / {slides.length}
          </div>
        </div>
      </div>
    </div>
  );
}
