"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Mic, MicOff, Loader2, X, Volume2 } from "lucide-react";

// ============================================
// TYPES
// ============================================

type VoiceState = "idle" | "listening" | "processing" | "error";

interface VoiceInputProps {
  onResult: (text: string) => void;
  onInterimResult?: (text: string) => void;
  onError?: (error: string) => void;
  placeholder?: string;
  className?: string;
}

// ============================================
// VOICE INPUT COMPONENT
// ============================================

/**
 * VoiceInput - Web Speech API voice input with visual feedback
 * 
 * Features:
 * - Real-time transcription display
 * - Animated listening state
 * - Error handling for unsupported browsers
 */
export function VoiceInput({
  onResult,
  onInterimResult,
  onError,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  placeholder: _placeholder = "Listening...",
  className,
}: VoiceInputProps) {
  const [state, setState] = React.useState<VoiceState>("idle");
  const [transcript, setTranscript] = React.useState("");
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [_interimTranscript, setInterimTranscript] = React.useState("");
  const [isSupported, setIsSupported] = React.useState(true);
  const recognitionRef = React.useRef<SpeechRecognitionInstance | null>(null);

  // Check browser support
  React.useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setIsSupported(false);
    }
  }, []);

  const startListening = React.useCallback(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      setIsSupported(false);
      onError?.("Voice input not supported in this browser");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onstart = () => {
      setState("listening");
      setTranscript("");
      setInterimTranscript("");
    };

    recognition.onresult = (event) => {
      let interim = "";
      let final = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          final += result[0].transcript;
        } else {
          interim += result[0].transcript;
        }
      }

      if (interim) {
        setInterimTranscript(interim);
        onInterimResult?.(interim);
      }

      if (final) {
        setTranscript(final);
        setState("processing");
      }
    };

    recognition.onend = () => {
      if (transcript) {
        onResult(transcript);
      }
      setState("idle");
      setInterimTranscript("");
    };

    recognition.onerror = (event) => {
      console.error("Speech recognition error:", event.error);
      setState("error");
      
      let errorMessage = "Voice input failed";
      switch (event.error) {
        case "not-allowed":
          errorMessage = "Microphone access denied";
          break;
        case "no-speech":
          errorMessage = "No speech detected";
          break;
        case "network":
          errorMessage = "Network error occurred";
          break;
      }
      
      onError?.(errorMessage);
      setTimeout(() => setState("idle"), 2000);
    };

    recognitionRef.current = recognition;
    recognition.start();
  }, [onResult, onInterimResult, onError, transcript]);

  const stopListening = React.useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setState("idle");
  }, []);

  const toggleListening = React.useCallback(() => {
    if (state === "listening") {
      stopListening();
    } else {
      startListening();
    }
  }, [state, startListening, stopListening]);

  // Cleanup on unmount
  React.useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  if (!isSupported) {
    return (
      <button
        type="button"
        disabled
        className={cn(
          "size-10 rounded-full bg-zinc-100 text-zinc-300 flex items-center justify-center",
          className
        )}
        title="Voice input not supported"
      >
        <MicOff className="size-5" />
      </button>
    );
  }

  return (
    <div className={cn("relative", className)}>
      {/* Main button */}
      <button
        type="button"
        onClick={toggleListening}
        className={cn(
          "size-10 rounded-full flex items-center justify-center transition-all",
          state === "idle" && "bg-zinc-100 hover:bg-zinc-200 text-zinc-600",
          state === "listening" && "bg-red-500 text-white animate-pulse",
          state === "processing" && "bg-emerald-500 text-white",
          state === "error" && "bg-red-100 text-red-500"
        )}
      >
        {state === "idle" && <Mic className="size-5" />}
        {state === "listening" && <Mic className="size-5" />}
        {state === "processing" && <Loader2 className="size-5 animate-spin" />}
        {state === "error" && <MicOff className="size-5" />}
      </button>
    </div>
  );
}

// ============================================
// VOICE INPUT OVERLAY (Full-screen listening UI)
// ============================================

interface VoiceInputOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onResult: (text: string) => void;
  className?: string;
}

/**
 * VoiceInputOverlay - Full-screen voice input experience
 */
export function VoiceInputOverlay({
  isOpen,
  onClose,
  onResult,
  className,
}: VoiceInputOverlayProps) {
  const [state, setState] = React.useState<VoiceState>("idle");
  const [interimTranscript, setInterimTranscript] = React.useState("");
  const [finalTranscript, setFinalTranscript] = React.useState("");
  const [errorMessage, setErrorMessage] = React.useState("");
  const recognitionRef = React.useRef<SpeechRecognitionInstance | null>(null);

  // Start listening when overlay opens
  React.useEffect(() => {
    if (!isOpen) {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
      setState("idle");
      setInterimTranscript("");
      setFinalTranscript("");
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      setErrorMessage("Voice input not supported");
      setState("error");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onstart = () => {
      setState("listening");
      setInterimTranscript("");
      setFinalTranscript("");
      setErrorMessage("");
    };

    recognition.onresult = (event) => {
      let interim = "";
      let final = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          final += result[0].transcript;
        } else {
          interim += result[0].transcript;
        }
      }

      setInterimTranscript(interim);
      if (final) {
        setFinalTranscript(final);
      }
    };

    recognition.onend = () => {
      if (finalTranscript) {
        onResult(finalTranscript);
        onClose();
      } else {
        setState("idle");
      }
    };

    recognition.onerror = (event) => {
      console.error("Speech recognition error:", event.error);
      setState("error");
      
      switch (event.error) {
        case "not-allowed":
          setErrorMessage("Microphone access denied");
          break;
        case "no-speech":
          setErrorMessage("No speech detected. Tap to try again.");
          break;
        case "network":
          setErrorMessage("Network error. Check your connection.");
          break;
        default:
          setErrorMessage("Something went wrong. Tap to try again.");
      }
    };

    recognitionRef.current = recognition;
    
    // Small delay to ensure smooth animation
    setTimeout(() => recognition.start(), 300);

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, [isOpen, onClose, onResult, finalTranscript]);

  const restartListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = "en-US";
      
      // Reattach handlers...
      recognitionRef.current = recognition;
      recognition.start();
      setState("listening");
      setErrorMessage("");
    }
  };

  if (!isOpen) return null;

  return (
    <div className={cn(
      "fixed inset-0 z-50 bg-gradient-to-b from-zinc-900 to-zinc-800",
      "flex flex-col items-center justify-center",
      "animate-in fade-in duration-200",
      className
    )}>
      {/* Close button */}
      <button
        type="button"
        onClick={onClose}
        className="absolute top-4 right-4 size-10 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/20 transition-colors"
      >
        <X className="size-6" />
      </button>

      {/* Animated microphone */}
      <div className="relative mb-12">
        {/* Pulse rings */}
        {state === "listening" && (
          <>
            <div className="absolute inset-0 size-32 rounded-full bg-red-500/20 animate-ping" />
            <div className="absolute inset-[-16px] size-48 rounded-full bg-red-500/10 animate-pulse" />
          </>
        )}
        
        {/* Main circle */}
        <div className={cn(
          "relative size-32 rounded-full flex items-center justify-center transition-all",
          state === "listening" && "bg-red-500",
          state === "processing" && "bg-emerald-500",
          state === "error" && "bg-zinc-700",
          state === "idle" && "bg-zinc-700"
        )}>
          {state === "listening" && <Mic className="size-16 text-white" />}
          {state === "processing" && <Loader2 className="size-16 text-white animate-spin" />}
          {state === "error" && <MicOff className="size-16 text-white" />}
          {state === "idle" && <Mic className="size-16 text-white/50" />}
        </div>
      </div>

      {/* Transcript display */}
      <div className="text-center px-8 max-w-md min-h-[80px]">
        {state === "listening" && !interimTranscript && (
          <p className="text-white/70 text-lg animate-pulse">Listening...</p>
        )}
        
        {interimTranscript && (
          <p className="text-white text-xl font-medium">{interimTranscript}</p>
        )}
        
        {finalTranscript && (
          <p className="text-emerald-400 text-xl font-medium">{finalTranscript}</p>
        )}
        
        {state === "error" && (
          <div>
            <p className="text-red-400 text-lg mb-4">{errorMessage}</p>
            <button
              type="button"
              onClick={restartListening}
              className="px-6 py-2 rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
            >
              Try Again
            </button>
          </div>
        )}
      </div>

      {/* Tips */}
      <div className="absolute bottom-12 left-0 right-0 px-8">
        <div className="flex items-center justify-center gap-2 text-white/50 text-sm">
          <Volume2 className="size-4" />
          <span>Try: &quot;organic milk&quot; or &quot;Cheerios cereal&quot;</span>
        </div>
      </div>
    </div>
  );
}

// ============================================
// VOICE BUTTON (Simple trigger)
// ============================================

interface VoiceButtonProps {
  onPress: () => void;
  isListening?: boolean;
  disabled?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

/**
 * VoiceButton - Simple button to trigger voice input
 */
export function VoiceButton({
  onPress,
  isListening = false,
  disabled = false,
  size = "md",
  className,
}: VoiceButtonProps) {
  const sizeClasses = {
    sm: "size-8",
    md: "size-10",
    lg: "size-12",
  };

  const iconSizes = {
    sm: "size-4",
    md: "size-5",
    lg: "size-6",
  };

  return (
    <button
      type="button"
      onClick={onPress}
      disabled={disabled}
      className={cn(
        "rounded-full flex items-center justify-center transition-all",
        sizeClasses[size],
        isListening
          ? "bg-red-500 text-white animate-pulse"
          : disabled
            ? "bg-zinc-100 text-zinc-300 cursor-not-allowed"
            : "bg-zinc-100 hover:bg-zinc-200 text-zinc-600 active:bg-zinc-300",
        className
      )}
    >
      <Mic className={iconSizes[size]} />
    </button>
  );
}

// ============================================
// TYPE DECLARATIONS
// ============================================

// SpeechRecognition types for browsers
interface SpeechRecognitionEvent extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionResultList {
  length: number;
  item(index: number): SpeechRecognitionResult;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  item(index: number): SpeechRecognitionAlternative;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string;
  message: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
  onend: ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
  onresult: ((this: SpeechRecognitionInstance, ev: SpeechRecognitionEvent) => void) | null;
  onerror: ((this: SpeechRecognitionInstance, ev: SpeechRecognitionErrorEvent) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

interface SpeechRecognitionConstructor {
  new (): SpeechRecognitionInstance;
}

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}
