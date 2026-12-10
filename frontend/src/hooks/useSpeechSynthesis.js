import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../services/api'

const NATURAL_VOICE_HINTS = ['natural', 'neural', 'online', 'google', 'aria', 'jenny', 'guy', 'samantha', 'sonia', 'libby']

function pickNaturalVoice(list) {
  if (!list?.length) return null
  const english = list.filter((v) => v.lang?.toLowerCase().startsWith('en'))
  const pool = english.length > 0 ? english : list
  const ranked = pool.find((v) => {
    const name = (v.name || '').toLowerCase()
    return NATURAL_VOICE_HINTS.some((hint) => name.includes(hint))
  })
  return ranked || pool[0]
}

export function buildSpeechSegments(documentData) {
  if (!documentData) return []
  const pages = Array.isArray(documentData.pages) ? documentData.pages : []
  const segments = []

  if (pages.length > 0) {
    for (const page of pages) {
      const blocks = Array.isArray(page.blocks) ? page.blocks : []
      blocks.forEach((blk, blockIndex) => {
        const text = (blk.text || '').trim()
        if (!text) return
        if (text.length > 260) {
          const sentences = text.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) || [text]
          for (const sentence of sentences) {
            const clean = sentence.trim()
            if (clean) {
              segments.push({
                index: segments.length,
                page: page.page,
                blockIndex,
                type: blk.type || 'paragraph',
                text: clean,
              })
            }
          }
        } else {
          segments.push({
            index: segments.length,
            page: page.page,
            blockIndex,
            type: blk.type || 'paragraph',
            text,
          })
        }
      })
    }
  } else if (documentData.extractedText) {
    const parts = documentData.extractedText.split(/\n{2,}/)
    for (const part of parts) {
      const clean = part.trim()
      if (clean) {
        segments.push({ index: segments.length, page: 1, blockIndex: 0, type: 'paragraph', text: clean })
      }
    }
  }
  return segments
}

export function useSpeechSynthesis({
  segments,
  rate = 1.0,
  volume = 1.0,
  preferredVoice = '',
  neuralTtsAvailable = false,
}) {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window
  const [voices, setVoices] = useState([])
  const [selectedVoiceURI, setSelectedVoiceURI] = useState(preferredVoice)
  const [speechRate, setSpeechRate] = useState(rate)
  const [speechVolume, setSpeechVolume] = useState(volume)
  const [autoContinue, setAutoContinue] = useState(true)
  const [useNeuralVoice, setUseNeuralVoice] = useState(false)
  const [status, setStatus] = useState('idle') // idle | playing | paused
  const [activeIndex, setActiveIndex] = useState(-1)
  const [lastIndex, setLastIndex] = useState(0)
  const [error, setError] = useState('')

  const statusRef = useRef('idle')
  const indexRef = useRef(-1)
  const lastIndexRef = useRef(0)
  const rateRef = useRef(speechRate)
  const volumeRef = useRef(speechVolume)
  const autoContinueRef = useRef(autoContinue)
  const useNeuralRef = useRef(useNeuralVoice)
  const voiceRef = useRef(selectedVoiceURI)
  const voicesRef = useRef(voices)
  const segmentsRef = useRef(segments)
  const speakSegmentRef = useRef(null)
  const aiAudioRef = useRef(null)
  const aiAudioUrlRef = useRef(null)

  useEffect(() => {
    segmentsRef.current = segments
  }, [segments])

  useEffect(() => {
    rateRef.current = speechRate
  }, [speechRate])

  useEffect(() => {
    volumeRef.current = speechVolume
    if (aiAudioRef.current) {
      aiAudioRef.current.volume = speechVolume
    }
  }, [speechVolume])

  useEffect(() => {
    autoContinueRef.current = autoContinue
  }, [autoContinue])

  useEffect(() => {
    useNeuralRef.current = neuralTtsAvailable && useNeuralVoice
  }, [neuralTtsAvailable, useNeuralVoice])

  useEffect(() => {
    voiceRef.current = selectedVoiceURI
  }, [selectedVoiceURI])

  useEffect(() => {
    voicesRef.current = voices
  }, [voices])

  useEffect(() => {
    setSpeechRate(rate)
  }, [rate])

  useEffect(() => {
    setSpeechVolume(volume)
  }, [volume])

  useEffect(() => {
    if (preferredVoice) setSelectedVoiceURI(preferredVoice)
  }, [preferredVoice])

  const cleanupAiAudio = useCallback(() => {
    if (aiAudioRef.current) {
      try {
        aiAudioRef.current.pause()
        aiAudioRef.current.src = ''
      } catch {
        // Ignore cleanup errors
      }
      aiAudioRef.current = null
    }
    if (aiAudioUrlRef.current) {
      URL.revokeObjectURL(aiAudioUrlRef.current)
      aiAudioUrlRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!supported) return
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices() || []
      setVoices(list)
      if (!voiceRef.current && list.length > 0) {
        const best = pickNaturalVoice(list)
        if (best) setSelectedVoiceURI(best.voiceURI)
      }
    }
    loadVoices()
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices)
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices)
      window.speechSynthesis.cancel()
      cleanupAiAudio()
    }
  }, [cleanupAiAudio, supported])

  const speakWithBrowser = useCallback(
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
      utterance.volume = volumeRef.current
      const chosenVoice = voicesRef.current.find((v) => v.voiceURI === voiceRef.current)
      if (chosenVoice) {
        utterance.voice = chosenVoice
      }

      indexRef.current = idx
      lastIndexRef.current = idx
      statusRef.current = 'playing'
      setActiveIndex(idx)
      setLastIndex(idx)
      setStatus('playing')

      utterance.onend = () => {
        if (statusRef.current !== 'playing') return
        const nextIdx = idx + 1
        if (autoContinueRef.current && nextIdx < segmentsRef.current.length) {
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
    [supported],
  )

  const speakSegment = useCallback(
    async (idx) => {
      const list = segmentsRef.current
      if (!list.length || idx < 0 || idx >= list.length) {
        statusRef.current = 'idle'
        indexRef.current = -1
        setStatus('idle')
        setActiveIndex(-1)
        return
      }

      cleanupAiAudio()
      if (supported) window.speechSynthesis.cancel()

      if (useNeuralRef.current) {
        indexRef.current = idx
        lastIndexRef.current = idx
        statusRef.current = 'playing'
        setActiveIndex(idx)
        setLastIndex(idx)
        setStatus('playing')
        setError('')
        try {
          const blob = await api.synthesizeAiSpeech({
            text: list[idx].text,
            speed: rateRef.current,
          })
          if (statusRef.current !== 'playing' || indexRef.current !== idx) return
          const url = URL.createObjectURL(blob)
          aiAudioUrlRef.current = url
          const audio = new Audio(url)
          audio.volume = volumeRef.current
          aiAudioRef.current = audio
          audio.onended = () => {
            if (statusRef.current !== 'playing') return
            const nextIdx = idx + 1
            if (autoContinueRef.current && nextIdx < segmentsRef.current.length) {
              speakSegmentRef.current?.(nextIdx)
            } else {
              statusRef.current = 'idle'
              indexRef.current = -1
              setStatus('idle')
              setActiveIndex(-1)
            }
          }
          audio.onerror = () => {
            speakWithBrowser(idx)
          }
          await audio.play()
          return
        } catch {
          // Graceful fallback to browser natural speech if cloud neural TTS fails
        }
      }

      speakWithBrowser(idx)
    },
    [cleanupAiAudio, speakWithBrowser, supported],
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

  const playPage = useCallback(
    (pageNumber) => {
      const idx = segmentsRef.current.findIndex((seg) => seg.page === pageNumber)
      if (idx >= 0) {
        speakSegment(idx)
        return true
      }
      return false
    },
    [speakSegment],
  )

  const repeatCurrent = useCallback(() => {
    if (!segmentsRef.current.length) return false
    const idx = indexRef.current >= 0 ? indexRef.current : lastIndexRef.current
    speakSegment(Math.max(0, Math.min(idx, segmentsRef.current.length - 1)))
    return true
  }, [speakSegment])

  const pause = useCallback(() => {
    if (statusRef.current !== 'playing') return
    statusRef.current = 'paused'
    setStatus('paused')
    if (aiAudioRef.current) {
      aiAudioRef.current.pause()
      return
    }
    if (supported) window.speechSynthesis.pause()
  }, [supported])

  const resume = useCallback(() => {
    if (statusRef.current !== 'paused') return
    statusRef.current = 'playing'
    setStatus('playing')
    if (aiAudioRef.current) {
      aiAudioRef.current.play().catch(() => {
        if (indexRef.current >= 0) speakSegment(indexRef.current)
      })
      return
    }
    if (supported) {
      window.speechSynthesis.resume()
      if (!window.speechSynthesis.speaking && indexRef.current >= 0) {
        speakSegment(indexRef.current)
      }
    }
  }, [speakSegment, supported])

  const stop = useCallback(() => {
    statusRef.current = 'idle'
    indexRef.current = -1
    setStatus('idle')
    setActiveIndex(-1)
    cleanupAiAudio()
    if (supported) window.speechSynthesis.cancel()
  }, [cleanupAiAudio, supported])

  const changeRate = useCallback(
    (nextRate) => {
      const clamped = Math.round(Math.min(2.0, Math.max(0.5, Number(nextRate))) * 100) / 100
      rateRef.current = clamped
      setSpeechRate(clamped)
      if (statusRef.current === 'playing' && indexRef.current >= 0) {
        speakSegment(indexRef.current)
      }
      return clamped
    },
    [speakSegment],
  )

  const changeVolume = useCallback(
    (nextVolume) => {
      const clamped = Math.round(Math.min(1.0, Math.max(0.0, Number(nextVolume))) * 100) / 100
      volumeRef.current = clamped
      setSpeechVolume(clamped)
      if (aiAudioRef.current) {
        aiAudioRef.current.volume = clamped
      }
      if (statusRef.current === 'playing' && indexRef.current >= 0 && !aiAudioRef.current) {
        speakSegment(indexRef.current)
      }
      return clamped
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

  const speakCustomText = useCallback(
    (text) => {
      const clean = (text || '').trim()
      if (!clean || !supported) return
      stop()
      const utterance = new SpeechSynthesisUtterance(clean)
      utterance.rate = rateRef.current
      utterance.volume = volumeRef.current
      const chosenVoice = voicesRef.current.find((v) => v.voiceURI === voiceRef.current)
      if (chosenVoice) utterance.voice = chosenVoice
      window.speechSynthesis.speak(utterance)
    },
    [stop, supported],
  )

  const activeSegment = activeIndex >= 0 ? segments[activeIndex] || null : null

  return {
    supported,
    voices,
    selectedVoiceURI,
    speechRate,
    speechVolume,
    autoContinue,
    setAutoContinue,
    useNeuralVoice,
    setUseNeuralVoice,
    status,
    activeIndex,
    lastIndex,
    activeSegment,
    error,
    play,
    playPage,
    repeatCurrent,
    pause,
    resume,
    stop,
    changeRate,
    changeVolume,
    changeVoice,
    speakCustomText,
  }
}
