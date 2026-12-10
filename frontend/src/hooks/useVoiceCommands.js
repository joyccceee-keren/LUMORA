import { useCallback, useEffect, useRef, useState } from 'react'

export function parseVoiceCommand(rawTranscript) {
  const text = (rawTranscript || '').trim()
  const rawLower = text.toLowerCase().replace(/[.!,]+$/g, '').trim()
  if (!rawLower) return null

  if (/^(hey|hi|hello|ok|okay)?\s*lumora$/.test(rawLower)) {
    return { type: 'greet', raw: text }
  }

  // Strip optional "Hey LUMORA" / "LUMORA" wake prefix before matching commands
  const stripped = text.replace(/^(hey|hi|hello|ok|okay)?\s*(ask\s+)?lumora[:,]?\s*/i, '').trim()
  const lower = stripped.toLowerCase().replace(/[.!,]+$/g, '').trim()
  if (!lower) return { type: 'greet', raw: text }

  // Stop / Interrupt commands (checked first so "stop speaking" always wins)
  if (
    lower.includes('stop speaking') ||
    lower.includes('stop talking') ||
    lower.includes('stop reading') ||
    lower === 'stop' ||
    lower === 'be quiet' ||
    lower === 'quiet' ||
    lower === 'silence' ||
    lower === 'cancel'
  ) {
    return { type: 'stop', raw: text }
  }

  // Navigation & Global LUMORA Voice intents
  if (lower === 'help' || lower.includes('what can i say') || lower.includes('list commands') || lower.includes('voice commands')) {
    return { type: 'help', raw: text }
  }
  if (lower.includes('open overview') || lower.includes('go to overview') || lower.includes('open dashboard') || lower.includes('go home')) {
    return { type: 'navigate', target: '/overview', label: 'Overview dashboard', raw: text }
  }
  if (lower.includes('open library') || lower.includes('my learning materials') || lower.includes('show my pdfs') || lower.includes('my materials')) {
    return { type: 'navigate', target: '/library', label: 'Learning Library', raw: text }
  }
  if (
    lower.includes('choose file') ||
    lower.includes('select file') ||
    lower.includes('browse file') ||
    lower.includes('pick a pdf') ||
    lower.includes('pick file')
  ) {
    return { type: 'choose_file', raw: text }
  }
  if (lower.includes('extract file') || lower.includes('extract pdf') || lower.includes('upload and extract') || lower === 'upload now') {
    return { type: 'submit_upload', raw: text }
  }
  if (lower.includes('upload pdf') || lower.includes('upload material') || lower.includes('open upload') || lower.includes('upload a file')) {
    return { type: 'navigate', target: '/upload', label: 'Upload Material', raw: text }
  }
  if (lower.includes('open reading studio') || lower.includes('open reader')) {
    return { type: 'navigate', target: '/read', label: 'Reading Studio', raw: text }
  }
  if (
    lower.includes('open voice reader') ||
    lower.includes('open audio studio') ||
    lower.includes('continue listening') ||
    lower.includes('read my latest pdf') ||
    lower.includes('read latest pdf')
  ) {
    return { type: 'navigate_latest_audio', label: 'Voice Reader', raw: text }
  }
  if (lower.includes('open ask lumora') || lower === 'ask lumora') {
    return { type: 'navigate', target: '/ask', label: 'Ask LUMORA', raw: text }
  }
  if (lower.includes('open accessibility') || lower.includes('accessibility settings') || lower.includes('open settings')) {
    return { type: 'navigate', target: '/settings', label: 'Accessibility Settings', raw: text }
  }
  if (lower.includes('open captions') || lower.includes('open transcripts')) {
    return { type: 'navigate', target: '/captions', label: 'Captions and Transcripts', raw: text }
  }

  // Reading & Playback controls
  if (
    lower.includes('explain this paragraph') ||
    lower.includes('simple words') ||
    lower === 'explain this' ||
    lower === 'explain'
  ) {
    return { type: 'explain_paragraph', raw: text }
  }
  if (lower.includes('next page') || lower.includes('read the next')) {
    return { type: 'next_page', raw: text }
  }
  if (lower.includes('previous page') || lower.includes('last page') || lower.includes('back a page')) {
    return { type: 'prev_page', raw: text }
  }
  if (lower.includes('pause')) {
    return { type: 'pause', raw: text }
  }
  if (lower.includes('continue reading') || lower.includes('resume reading') || lower === 'continue' || lower === 'resume') {
    return { type: 'resume', raw: text }
  }
  if (lower.includes('repeat') || lower.includes('say again') || lower.includes('say that again')) {
    return { type: 'repeat', raw: text }
  }
  if (lower.includes('slow') || lower.includes('slower')) {
    return { type: 'slower', raw: text }
  }
  if (lower.includes('faster') || lower.includes('speed up')) {
    return { type: 'faster', raw: text }
  }
  if (
    lower.includes('start speaking') ||
    lower.includes('begin speaking') ||
    lower.includes('speak now') ||
    lower.includes('read this pdf') ||
    lower.includes('read pdf') ||
    lower.includes('start reading') ||
    lower.includes('read aloud') ||
    lower === 'speak' ||
    lower === 'play' ||
    lower === 'read'
  ) {
    return { type: 'play', raw: text }
  }

  // Forward document questions (e.g. "Summarize this chapter", "Hey Lumora, what are the key points?")
  if (stripped.length >= 4) {
    return { type: 'ask', question: stripped, raw: text }
  }
  return null
}

export function useVoiceCommands({ onCommand, singleTurn = false, ttsActive = false }) {
  const recognitionCtor =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null
  const supported = Boolean(recognitionCtor)

  const [enabled, setEnabled] = useState(false)
  const [micState, setMicState] = useState('disabled') // disabled | requesting | listening | error
  const [lastHeard, setLastHeard] = useState('')
  const [interimText, setInterimText] = useState('')
  const [error, setError] = useState('')

  const enabledRef = useRef(false)
  const singleTurnRef = useRef(singleTurn)
  const ttsActiveRef = useRef(ttsActive)
  const recognitionRef = useRef(null)
  const onCommandRef = useRef(onCommand)

  useEffect(() => {
    onCommandRef.current = onCommand
  }, [onCommand])

  useEffect(() => {
    singleTurnRef.current = singleTurn
  }, [singleTurn])

  useEffect(() => {
    ttsActiveRef.current = ttsActive
  }, [ttsActive])

  const stopListening = useCallback(() => {
    enabledRef.current = false
    setEnabled(false)
    setMicState('disabled')
    setInterimText('')
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null
        recognitionRef.current.stop()
      } catch {
        // Ignore stop errors
      }
      recognitionRef.current = null
    }
  }, [])

  const startListening = useCallback(async () => {
    if (!recognitionCtor) {
      setError('Voice commands require a browser supporting Web Speech Recognition (such as Chrome or Edge). Keyboard shortcuts remain active.')
      setMicState('error')
      return false
    }

    setError('')
    setMicState('requesting')

    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        stream.getTracks().forEach((track) => track.stop())
      } catch (err) {
        const msg =
          err?.name === 'NotAllowedError'
            ? 'Microphone permission was denied. Allow microphone access in your browser settings to use voice commands, or use the keyboard shortcuts.'
            : `Could not access microphone: ${err?.message || 'permission required'}`
        setError(msg)
        setMicState('error')
        setEnabled(false)
        enabledRef.current = false
        return false
      }
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null
        recognitionRef.current.stop()
      } catch {
        // Ignore cleanup
      }
      recognitionRef.current = null
    }

    const recognition = new recognitionCtor()
    recognition.continuous = !singleTurnRef.current
    recognition.interimResults = true
    recognition.lang = 'en-US'

    recognition.onstart = () => {
      if (!enabledRef.current) return
      setMicState('listening')
    }

    recognition.onresult = (event) => {
      let interim = ''
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const res = event.results[i]
        const transcript = (res[0]?.transcript || '').trim()
        if (!transcript) continue
        if (res.isFinal) {
          setInterimText('')
          const parsed = parseVoiceCommand(transcript)
          // While TTS is speaking, only honor playback-control commands so speaker audio cannot trigger questions
          const isSpeakingNow =
            ttsActiveRef.current || (typeof window !== 'undefined' && window.speechSynthesis?.speaking)
          if (isSpeakingNow && parsed && parsed.type === 'ask') {
            continue
          }
          setLastHeard(transcript)
          if (singleTurnRef.current) {
            stopListening()
          }
          if (parsed) {
            onCommandRef.current?.(parsed)
          }
        } else {
          interim += `${transcript} `
        }
      }
      if (interim.trim()) setInterimText(interim.trim())
    }

    recognition.onerror = (event) => {
      if (event.error === 'no-speech' || event.error === 'aborted') return
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setError('Microphone permission was blocked. Enable microphone access to use voice commands.')
        stopListening()
        setMicState('error')
        return
      }
      setError(`Voice recognition notice: ${event.error}`)
    }

    recognition.onend = () => {
      if (enabledRef.current && !singleTurnRef.current) {
        try {
          recognition.start()
        } catch {
          stopListening()
        }
      } else if (singleTurnRef.current && enabledRef.current) {
        stopListening()
      }
    }

    enabledRef.current = true
    setEnabled(true)
    recognitionRef.current = recognition
    try {
      recognition.start()
      setMicState('listening')
      return true
    } catch (err) {
      setError(`Could not start voice recognition: ${err?.message || 'unknown error'}`)
      stopListening()
      setMicState('error')
      return false
    }
  }, [recognitionCtor, stopListening])

  const toggleListening = useCallback(() => {
    if (enabledRef.current) {
      stopListening()
      return false
    }
    return startListening()
  }, [startListening, stopListening])

  useEffect(() => {
    return () => {
      stopListening()
    }
  }, [stopListening])

  return {
    supported,
    enabled,
    micState,
    lastHeard,
    interimText,
    error,
    startListening,
    stopListening,
    toggleListening,
  }
}
