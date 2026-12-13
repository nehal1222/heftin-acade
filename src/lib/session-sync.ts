type SessionSyncHandler = () => Promise<void>

let sessionSyncHandler: SessionSyncHandler | null = null

export function registerSessionSyncHandler(handler: SessionSyncHandler) {
  sessionSyncHandler = handler

  return () => {
    if (sessionSyncHandler === handler) {
      sessionSyncHandler = null
    }
  }
}

export async function syncSessionAfterRefresh() {
  if (sessionSyncHandler) {
    await sessionSyncHandler()
  }
}
