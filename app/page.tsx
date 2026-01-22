'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { TextArea } from '@/components/ui/TextArea'
import LoadingSpinner from '@/components/ui/LoadingSpinner'

// Example prompts for the UI
const EXAMPLE_PROMPTS = [
  { label: 'Corporate jargon', example: 'We need to leverage our synergies to drive stakeholder value...' },
  { label: 'Legal disclaimers', example: 'Notwithstanding the foregoing provisions herein...' },
  { label: 'Crypto whitepaper', example: 'Our decentralized protocol utilizes zero-knowledge proofs...' },
  { label: 'Marketing copy', example: 'Revolutionary AI-powered solution that disrupts the paradigm...' },
]

// API Response Types
interface TranslateSuccessResponse {
  translatedText: string
  processingTime: number
  characterCount: number
  model: string
}

interface TranslateErrorResponse {
  error: string
  details?: string
  retryAfter?: number
}

// User-friendly error messages mapping
const ERROR_MESSAGES: Record<string, string> = {
  'Too many requests': 'You\'re making requests too quickly. Please wait a moment and try again.',
  'OpenAI rate limit exceeded': 'The translation service is busy. Please try again in a minute.',
  'OpenAI service unavailable': 'The translation service is temporarily unavailable. Please try again later.',
  'Authentication error': 'There\'s a configuration issue with the service. Please contact support.',
  'Translation failed': 'Something went wrong during translation. Please try again.',
  'Invalid JSON body': 'There was an issue with your request. Please try again.',
  'Missing or invalid text field': 'Please enter some text to translate.',
  'Text too short': 'Please enter at least 10 characters to translate.',
  'Text too long': 'Your text is too long. Please limit it to 5000 characters.',
}

export default function Home() {
  // State Management
  const [inputText, setInputText] = useState('')
  const [outputText, setOutputText] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copySuccess, setCopySuccess] = useState(false)
  const [showOutput, setShowOutput] = useState(false)
  const [retryCountdown, setRetryCountdown] = useState<number | null>(null)
  const [showAboutModal, setShowAboutModal] = useState(false)

  // Ref to store previous output for error recovery
  const previousOutputRef = useRef<string>('')
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // Computed state for input readiness (for button pulsing)
  const inputIsReady = inputText.trim().length >= 10 && inputText.length <= 5000 && !isLoading

  // Input Sanitization Function
  const sanitizeInput = (text: string): string => {
    // Remove potentially dangerous HTML tags and scripts
    const sanitized = text
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
      .replace(/<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi, '')
      .replace(/<embed\b[^<]*(?:(?!<\/embed>)<[^<]*)*<\/embed>/gi, '')
      .trim()

    return sanitized
  }

  // Character Limit Validation
  const validateInput = (text: string): { isValid: boolean; errorMessage: string | null } => {
    if (!text || text.trim().length === 0) {
      return { isValid: false, errorMessage: 'Please enter some text to translate' }
    }

    if (text.length > 5000) {
      return { isValid: false, errorMessage: 'Text exceeds maximum length of 5000 characters' }
    }

    if (text.length < 10) {
      return { isValid: false, errorMessage: 'Please enter at least 10 characters' }
    }

    return { isValid: true, errorMessage: null }
  }

  // Get user-friendly error message
  const getUserFriendlyError = (errorKey: string, details?: string): string => {
    return ERROR_MESSAGES[errorKey] || details || 'An unexpected error occurred. Please try again.'
  }

  // Translation Handler Function
  const handleTranslate = useCallback(async () => {
    try {
      // Sanitize the input
      const sanitized = sanitizeInput(inputText)

      // Validate the sanitized input
      const validation = validateInput(sanitized)

      if (!validation.isValid) {
        setError(validation.errorMessage)
        return
      }

      // Clear any existing error and reset retry countdown
      setError(null)
      setRetryCountdown(null)

      // Store current output for error recovery (optimistic UI)
      previousOutputRef.current = outputText

      // Set loading state and hide output for animation
      setIsLoading(true)
      setShowOutput(false)

      // Make API call to translation endpoint
      const response = await fetch('/api/translate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ text: sanitized }),
      })

      const data = await response.json()

      if (!response.ok) {
        // Handle error response
        const errorData = data as TranslateErrorResponse
        const friendlyMessage = getUserFriendlyError(errorData.error, errorData.details)

        // If rate limited, set up countdown
        if (errorData.retryAfter) {
          setRetryCountdown(errorData.retryAfter)
        }

        // Error recovery: restore previous output
        if (previousOutputRef.current) {
          setOutputText(previousOutputRef.current)
          setShowOutput(true)
        }

        throw new Error(friendlyMessage)
      }

      // Success: update with translated text
      const successData = data as TranslateSuccessResponse
      setOutputText(successData.translatedText)

      // Trigger fade-in animation after a brief delay
      setTimeout(() => setShowOutput(true), 50)

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred during translation. Please try again.'
      setError(errorMessage)
    } finally {
      setIsLoading(false)
    }
  }, [inputText, outputText])

  // Clear Handler Function
  const handleClear = useCallback(() => {
    setInputText('')
    setOutputText('')
    setError(null)
    setIsLoading(false)
    setCopySuccess(false)
    setShowOutput(false)
    setRetryCountdown(null)
    previousOutputRef.current = ''
  }, [])

  // Copy to Clipboard Handler
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(outputText)
      setCopySuccess(true)
      setTimeout(() => setCopySuccess(false), 2000)
    } catch (err) {
      console.error('Failed to copy text:', err)
    }
  }

  // Keyboard Shortcut Support
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Escape to close modal
      if (e.key === 'Escape' && showAboutModal) {
        e.preventDefault()
        setShowAboutModal(false)
        return
      }

      // Don't trigger shortcuts when modal is open
      if (showAboutModal) return

      // Cmd/Ctrl+Enter to translate
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !isLoading) {
        e.preventDefault()
        handleTranslate()
      }

      // Cmd/Ctrl+K to clear
      if ((e.metaKey || e.ctrlKey) && e.key === 'k' && !isLoading) {
        e.preventDefault()
        handleClear()
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isLoading, showAboutModal, handleTranslate, handleClear])

  // Focus trap for modal
  useEffect(() => {
    if (showAboutModal) {
      // Prevent body scroll when modal is open
      document.body.style.overflow = 'hidden'
      return () => {
        document.body.style.overflow = ''
      }
    }
  }, [showAboutModal])

  // Retry countdown effect
  useEffect(() => {
    if (retryCountdown === null || retryCountdown <= 0) return

    const timer = setInterval(() => {
      setRetryCountdown((prev) => {
        if (prev === null || prev <= 1) {
          return null
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [retryCountdown])

  // Handle example prompt click
  const handleExampleClick = (example: string) => {
    setInputText(example)
    setError(null)
  }

  return (
    <div className="min-h-screen gradient-radial flex flex-col">
      {/* Skip to main content link for accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-accent-blue focus:text-foreground focus:rounded-lg focus:outline-none"
      >
        Skip to main content
      </a>

      <main
        id="main-content"
        role="main"
        aria-label="Text translation interface"
        className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12"
      >
        {/* Hero Section */}
        <header className="text-center space-y-4 mb-12 animate-fade-in">
          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold text-foreground">
            Plain
          </h1>
          <p className="text-lg sm:text-xl lg:text-2xl text-foreground-muted">
            Translate confusing internet content into clear human language
          </p>
          {/* Keyboard shortcuts hint */}
          <p className="text-xs text-foreground-muted/60 mt-2">
            <kbd className="px-1.5 py-0.5 bg-background-elevated rounded border border-accent-blue/20 font-mono text-xs">Ctrl</kbd>
            {' + '}
            <kbd className="px-1.5 py-0.5 bg-background-elevated rounded border border-accent-blue/20 font-mono text-xs">Enter</kbd>
            {' to translate · '}
            <kbd className="px-1.5 py-0.5 bg-background-elevated rounded border border-accent-blue/20 font-mono text-xs">Ctrl</kbd>
            {' + '}
            <kbd className="px-1.5 py-0.5 bg-background-elevated rounded border border-accent-blue/20 font-mono text-xs">K</kbd>
            {' to clear'}
          </p>
        </header>

        {/* Example Prompts Section */}
        <nav aria-label="Example text types" className="text-center mb-8 animate-slide-up">
          <p className="text-sm text-foreground-muted mb-3">Try pasting:</p>
          <div className="flex flex-wrap justify-center gap-2" role="list">
            {EXAMPLE_PROMPTS.map((prompt, index) => (
              <button
                key={prompt.label}
                role="listitem"
                onClick={() => handleExampleClick(prompt.example)}
                className={`
                  inline-block px-3 py-1 rounded-full
                  bg-background-elevated border border-accent-blue/30
                  text-foreground-muted text-sm
                  hover:border-accent-blue/60 hover:text-foreground
                  hover:shadow-[0_0_10px_rgba(59,130,246,0.2)]
                  focus:outline-none focus-visible-glow
                  transition-all duration-200 cursor-pointer
                  animate-fade-in
                `}
                style={{ animationDelay: `${index * 50}ms` }}
                aria-label={`Try example: ${prompt.label}`}
              >
                {prompt.label}
              </button>
            ))}
          </div>
        </nav>

        {/* Two-Column Grid Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 lg:gap-8">
          {/* Input Section (Left Column) */}
          <Card variant="glow" className="animate-slide-up" style={{ animationDelay: '100ms' }}>
            <h2 id="input-heading" className="text-lg font-semibold text-foreground mb-4">
              Original Text
            </h2>
            <TextArea
              placeholder="Paste confusing text here..."
              rows={12}
              maxLength={5000}
              showCharCount={true}
              autoResize={false}
              value={inputText}
              onChange={(value) => setInputText(value)}
              disabled={isLoading}
              label="Original text input"
              aria-labelledby="input-heading"
            />
            <div className="flex gap-3 mt-4" role="group" aria-label="Translation actions">
              <Button
                variant="primary"
                size="md"
                onClick={handleTranslate}
                disabled={!inputText.trim() || isLoading}
                loading={isLoading}
                glowWhenReady={inputIsReady}
                aria-label={isLoading ? 'Translating...' : 'Translate text to plain language'}
                aria-busy={isLoading}
              >
                Translate
              </Button>
              <Button
                variant="secondary"
                size="md"
                onClick={handleClear}
                disabled={isLoading}
                aria-label="Clear all text"
              >
                Clear
              </Button>
            </div>
            {error ? (
              <div
                role="alert"
                aria-live="assertive"
                className="mt-2 p-3 rounded-lg bg-red-500/10 border border-red-500/30 transition-all duration-300 animate-fade-in"
              >
                <p className="text-sm text-red-400">
                  {error}
                </p>
                {retryCountdown !== null && retryCountdown > 0 && (
                  <p className="text-xs text-red-400/70 mt-1">
                    You can try again in {retryCountdown} second{retryCountdown !== 1 ? 's' : ''}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-sm text-foreground-muted mt-2">
                Paste corporate jargon, legal text, or any confusing content
              </p>
            )}
          </Card>

          {/* Output Section (Right Column) */}
          <Card variant="glow" className="animate-slide-up" style={{ animationDelay: '200ms' }}>
            <h2 id="output-heading" className="text-lg font-semibold text-foreground mb-4">
              Plain Language
            </h2>
            <div
              role="region"
              aria-labelledby="output-heading"
              aria-live="polite"
              aria-busy={isLoading}
              className="min-h-[300px] p-4 rounded-lg bg-background border border-accent-blue/20 transition-all duration-300 ease-in-out focus-within:border-accent-blue/40"
              tabIndex={0}
            >
              {isLoading ? (
                <div className="flex flex-col items-center justify-center h-[300px] gap-4">
                  <LoadingSpinner size="lg" />
                  <p className="text-foreground-muted text-sm animate-pulse" aria-hidden="true">
                    Translating to plain language...
                  </p>
                  <span className="sr-only">Translation in progress, please wait</span>
                </div>
              ) : outputText ? (
                <p
                  className={`text-foreground whitespace-pre-wrap transition-all duration-500 ease-out ${
                    showOutput
                      ? 'opacity-100 translate-y-0'
                      : 'opacity-0 translate-y-2'
                  }`}
                >
                  {outputText}
                </p>
              ) : (
                <p className="text-foreground-muted italic">
                  Your translated text will appear here...
                </p>
              )}
            </div>
            <div className="mt-4 flex items-center gap-3">
              <Button
                variant="secondary"
                size="sm"
                onClick={handleCopy}
                disabled={!outputText || isLoading}
                aria-label={copySuccess ? 'Text copied to clipboard' : 'Copy translated text to clipboard'}
              >
                {copySuccess ? '✓ Copied!' : 'Copy to Clipboard'}
              </Button>
              {copySuccess && (
                <span className="text-sm text-green-500 animate-fade-in" role="status" aria-live="polite">
                  Text copied to clipboard
                </span>
              )}
            </div>
          </Card>
        </div>
      </main>

      {/* Footer */}
      <footer
        role="contentinfo"
        className="border-t border-accent-blue/10 bg-background/50 backdrop-blur-sm"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            {/* Branding */}
            <div className="flex items-center gap-2 text-foreground-muted">
              <span className="text-sm font-medium text-foreground">Plain</span>
              <span className="text-sm">· Making the internet understandable</span>
            </div>

            {/* Links */}
            <nav aria-label="Footer navigation" className="flex items-center gap-4">
              <button
                onClick={() => setShowAboutModal(true)}
                className="text-sm text-foreground-muted hover:text-foreground transition-colors duration-200 focus:outline-none focus-visible-glow rounded px-2 py-1"
                aria-haspopup="dialog"
              >
                How it works
              </button>
              <span className="text-foreground-muted/30">·</span>
              <span className="text-xs text-foreground-muted/60">
                Powered by AI
              </span>
            </nav>
          </div>
        </div>
      </footer>

      {/* About Modal */}
      {showAboutModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          onClick={() => setShowAboutModal(false)}
        >
          {/* Backdrop */}
          <div className="absolute inset-0 bg-background/80 backdrop-blur-sm animate-fade-in" />

          {/* Modal Content */}
          <div
            className="relative bg-background-elevated border border-accent-blue/30 rounded-xl p-6 max-w-md w-full shadow-[0_0_40px_rgba(59,130,246,0.2)] animate-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="modal-title" className="text-xl font-semibold text-foreground mb-4">
              How Plain Works
            </h2>
            <div className="space-y-3 text-foreground-muted text-sm">
              <p>
                <strong className="text-foreground">1. Paste your text</strong> — Copy confusing content from anywhere: corporate emails, legal documents, technical jargon, or marketing speak.
              </p>
              <p>
                <strong className="text-foreground">2. Click Translate</strong> — Our AI analyzes the text and identifies complex language, jargon, and unclear phrasing.
              </p>
              <p>
                <strong className="text-foreground">3. Get plain language</strong> — Receive a clear, straightforward translation that anyone can understand.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-accent-blue/20">
              <p className="text-xs text-foreground-muted/60">
                Plain uses advanced AI to preserve meaning while simplifying language. Your text is processed securely and not stored.
              </p>
            </div>
            <button
              onClick={() => setShowAboutModal(false)}
              className="absolute top-4 right-4 text-foreground-muted hover:text-foreground transition-colors duration-200 focus:outline-none focus-visible-glow rounded p-1"
              aria-label="Close dialog"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
