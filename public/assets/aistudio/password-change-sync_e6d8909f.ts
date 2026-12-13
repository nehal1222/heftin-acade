type PasswordChangeHandler = () => void

let handler: PasswordChangeHandler | null = null

export function registerPasswordChangeHandler(next: PasswordChangeHandler) {
  handler = next
  return () => {
    if (handler === next) handler = null
  }
}

export function notifyPasswordChangeRequired() {
  handler?.()
}
