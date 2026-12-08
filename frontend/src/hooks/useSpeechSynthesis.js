import { useCallback, useEffect, useRef, useState } from 'react'

export function buildSpeechSegments(documentData) {
  if (!documentData) return []
  const pages = Array.isArray(documentData.pages) ? documentData.pages : []
  const segments = []

  if (pages.length > 0) {
    for (const page of pages) {
      const blocks = Array.isArray(page.blocks) ? page.blocks : []
      for (const blk of blocks) {
        const text = (blk.text || '').trim()
        if (!text) continue
        // Split very long paragraphs into sentence-level chunks for smoother SpeechSynthesis playback
        if (text.length > 260) {
          const sentences = text.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) || [text]
          for (const sentence of sentences) {
            const clean = sentence.trim()
            if (clean) {
              segments.push({
                index: segments.length,
                page: page.page,
                type: blk.type || 'paragraph',
                text: clean,
              })
            }
          }
        } else {
          segments.push({
            index: segments.length,
            page: page.page,
            type: blk.type || 'paragraph',
            text,
          })
        }
      }
    }
  } else if (documentData.extractedText) {
    const parts = documentData.extractedText.split(/\n{2,}/)
    for (const part of parts) {
      const clean = part.trim()
      if (clean) {
        segments.push({ index: segments.length, page: 1, type: 'paragraph', text: clean })
      }
    }
  }
  return segments
}

export function useSpeechSynthesis({ segments, rate = 1.0, preferredVoice = '' }) {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window
  const [voices, setVoices] = useState([])
  const [selectedVoiceURI, setSelectedVoiceURI] = useState(preferredVoice)
  const [speechRate, setSpeechRate] = useState(rate)
  const [status, setStatus] = useState('idle') // idle | playing | paused
  const [activeIndex, setActiveIndex] = useState(-1)
  const [error, setError] = useState('')

  const statusRef = useRef('idle')
  const indexRef = useRef(-1)
  const rateRef = useRef(speechRate)
  const voiceRef = useRef(selectedVoiceURI)
  const segmentsRef = useRef(segments)
  const speakSegmentRef = useRef(null)

  useEffect(() => {
    segmentsRef.current = segments
  }, [segments])

  useEffect(() => {
    rateRef.current = speechRate
  }, [speechRate])

  useEffect(() => {
    voiceRef.current = selectedVoiceURI
  }, [selectedVoiceURI])

  useEffect(() => {
    setSpeechRate(rate)
  }, [rate])

  useEffect(() => {
    if (preferredVoice) setSelectedVoiceURI(preferredVoice)
  }, [preferredVoice])

  useEffect(() => {
    if (!supported) return
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices() || []
      setVoices(list)
      if (!voiceRef.current && list.length > 0) {
        const english = list.find((v) => v.lang?.toLowerCase().startsWith('en')) || list[0]
        setSelectedVoiceURI(english.voiceURI)
      }
    }
    loadVoices()
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices)
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices)
      window.speechSynthesis.cancel()
    }
  }, [supported])

  const speakSegment = useCallback(
    (idx) => {
      if (!supported) {
        setError('Text-to-Speech is not supported by this browser.')
        return
      }
      const list = segmentsRef.current
      if (!list.length || idx < 0 || idx >= list.length) {
        statusRef.current = 'idle'
        indexRef.current = -1
        setStatus('idle')
        setActiveIndex(-1)
        return
      }

      window.speechSynthesis.cancel()
      setError('')

      const utterance = new SpeechSynthesisUtterance(list[idx].text)
      utterance.rate = rateRef.current
      const chosenVoice = voices.find((v) => v.voiceURI === voiceRef.current)
      if (chosenVoice) {
        utterance.voice = chosenVoice
      }

      indexRef.current = idx
      statusRef.current = 'playing'
      setActiveIndex(idx)
      setStatus('playing')

      utterance.onend = () => {
        if (statusRef.current !== 'playing') return
        const nextIdx = idx + 1
        if (nextIdx < segmentsRef.current.length) {
          speakSegmentRef.current?.(nextIdx)
        } else {
          statusRef.current = 'idle'
          indexRef.current = -1
          setStatus('idle')
          setActiveIndex(-1)
        }
      }

      utterance.onerror = (event) => {
        if (event.error === 'interrupted' || event.error === 'canceled') return
        setError(`Speech playback error: ${event.error || 'unknown error'}`)
        statusRef.current = 'idle'
        setStatus('idle')
      }

      window.speechSynthesis.speak(utterance)
    },
    [supported, voices],
  )

  useEffect(() => {
    speakSegmentRef.current = speakSegment
  }, [speakSegment])

  const play = useCallback(
    (startIndex = 0) => {
      if (!segmentsRef.current.length) return
      speakSegment(Math.max(0, Math.min(startIndex, segmentsRef.current.length - 1)))
    },
    [speakSegment],
  )

  const pause = useCallback(() => {
    if (!supported || statusRef.current !== 'playing') return
    statusRef.current = 'paused'
    setStatus('paused')
    window.speechSynthesis.pause()
  }, [supported])

  const resume = useCallback(() => {
    if (!supported || statusRef.current !== 'paused') return
    statusRef.current = 'playing'
    setStatus('playing')
    window.speechSynthesis.resume()
    // Fallback if browser speech queue was cleared while paused
    if (!window.speechSynthesis.speaking && indexRef.current >= 0) {
      speakSegment(indexRef.current)
    }
  }, [speakSegment, supported])

  const stop = useCallback(() => {
    if (!supported) return
    statusRef.current = 'idle'
    indexRef.current = -1
    setStatus('idle')
    setActiveIndex(-1)
    window.speechSynthesis.cancel()
  }, [supported])

  const changeRate = useCallback(
    (nextRate) => {
      const clamped = Math.min(2.0, Math.max(0.5, Number(nextRate)))
      rateRef.current = clamped
      setSpeechRate(clamped)
      if (statusRef.current === 'playing' && indexRef.current >= 0) {
        speakSegment(indexRef.current)
      }
    },
    [speakSegment],
  )

  const changeVoice = useCallback(
    (voiceURI) => {
      voiceRef.current = voiceURI
      setSelectedVoiceURI(voiceURI)
      if (statusRef.current === 'playing' && indexRef.current >= 0) {
        speakSegment(indexRef.current)
      }
    },
    [speakSegment],
  )

  return {
    supported,
    voices,
    selectedVoiceURI,
    speechRate,
    status,
    activeIndex,
    error,
    play,
    pause,
    resume,
    stop,
    changeRate,
    changeVoice,
  }
}
