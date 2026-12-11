import { lazy } from 'react'
import { isChunkLoadError } from '../pwa/chunkErrors'
import { useUpdateStore } from '../pwa/updateStore'

/**
 * React.lazy with one retry. If the chunk is still missing (a deploy replaced the hashed file), tell the user
 * with a translated "new version available, reload" prompt rather than reloading silently (which loses
 * in-progress work) or leaving a blank page. The error is rethrown so the route error boundary renders.
 */
export function lazyWithRetry(importer, { retryDelayMs = 300 } = {}) {
  return lazy(async () => {
    try {
      return await importer()
    } catch (_err) {
      try {
        await new Promise((resolve) => setTimeout(resolve, retryDelayMs))
        return await importer()
      } catch (retryErr) {
        if (isChunkLoadError(retryErr)) useUpdateStore.getState().reportStaleChunk()
        throw retryErr
      }
    }
  })
}
