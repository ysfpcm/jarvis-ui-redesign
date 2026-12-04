"use client"

import { useCallback, useEffect, useRef, useState } from "react"

// Minimal typing for the Web Speech API (not in standard lib DOM types)
type SpeechRecognitionResultLike = {
  isFinal: boolean
  0: { transcript: string }
}
type SpeechRecognitionEventLike = {
  resultIndex: number
  results: { length: number } & Record<number, SpeechRecognitionResultLike>
}
type SpeechRecognitionLike = {
  lang: string
  continuous: boolean
  interimResults: boolean
  start: () => void
  stop: () => void
  abort: () => void
  onresult: ((e: SpeechRecognitionEventLike) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
}

export function useSpeech(onFinal: (text: string) => void) {
  const [supported, setSupported] = useState(false)
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState("")
  const [error, setError] = useState("")
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const onFinalRef = useRef(onFinal)
  onFinalRef.current = onFinal

  useEffect(() => {
    if (typeof window === "undefined") return
    const Ctor =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition
    if (!Ctor) return
    setSupported(true)
    const recognition = new (Ctor as new () => SpeechRecognitionLike)()
    recognition.lang = "en-US"
    recognition.continuous = false
    recognition.interimResults = true
    let finalParts: string[] = []

    recognition.onresult = (e) => {
      let interimText = ""
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]
        if (res.isFinal) finalParts.push(res[0].transcript.trim())
        else interimText += res[0].transcript
      }
      setInterim(interimText)
    }
    recognition.onerror = (event) => {
      finalParts = []
      setInterim("")
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setError("Microphone access was denied. Check your browser settings or type a command.")
      } else if (event.error === "audio-capture") {
        setError("No microphone was found. Check your device or type a command.")
      } else if (event.error === "no-speech") {
        setError("No speech was detected. Try again or type a command.")
      } else if (event.error === "network") {
        setError("Voice recognition encountered a network error. Try again or type a command.")
      } else {
        setError("Voice recognition failed. Try again or type a command.")
      }
    }
    recognition.onend = () => {
      const finalText = finalParts.filter(Boolean).join(" ")
      finalParts = []
      setListening(false)
      setInterim("")
      if (finalText) onFinalRef.current(finalText)
    }
    recognitionRef.current = recognition
    return () => {
      recognition.onresult = null
      recognition.onerror = null
      recognition.onend = null
      recognitionRef.current = null
      recognition.abort()
    }
  }, [])

  const start = useCallback(() => {
    if (!recognitionRef.current) return
    try {
      setInterim("")
      setError("")
      recognitionRef.current.start()
      setListening(true)
    } catch {
      setError("Could not start voice recognition. Try again or type a command.")
    }
  }, [])

  const stop = useCallback(() => {
    recognitionRef.current?.stop()
  }, [])

  return { supported, listening, interim, error, start, stop }
}
