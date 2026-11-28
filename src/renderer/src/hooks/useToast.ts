import { useCallback, useEffect, useRef, useState } from 'react'

export function useToast(duration = 2500): {
  toast: string | null
  showToast: (message: string) => void
} {
  const [toast, setToast] = useState<string | null>(null)
  const timer = useRef<number | null>(null)

  const showToast = useCallback(
    (message: string) => {
      setToast(message)
      if (timer.current !== null) {
        window.clearTimeout(timer.current)
      }
      timer.current = window.setTimeout(() => setToast(null), duration)
    },
    [duration]
  )

  useEffect(() => {
    return () => {
      if (timer.current !== null) {
        window.clearTimeout(timer.current)
      }
    }
  }, [])

  return { toast, showToast }
}
