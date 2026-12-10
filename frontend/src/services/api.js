const API_BASE = '/api'

async function parseResponse(response) {
  const contentType = response.headers.get('content-type') || ''
  const isJson = contentType.includes('application/json')
  const data = isJson ? await response.json() : await response.text()
  if (!response.ok) {
    const message =
      (isJson && data && (data.detail || data.message)) ||
      (typeof data === 'string' && data) ||
      `Request failed with status ${response.status}`
    throw new Error(message)
  }
  return data
}

function uploadWithProgress(url, formData, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', url, true)

    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable && typeof onProgress === 'function') {
        const pct = Math.round((event.loaded / event.total) * 100)
        onProgress(pct)
      }
    })

    xhr.addEventListener('load', () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}')
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(parsed)
        } else {
          reject(new Error(parsed.detail || `Upload failed with status ${xhr.status}`))
        }
      } catch {
        reject(new Error(`Upload failed with status ${xhr.status}`))
      }
    })

    xhr.addEventListener('error', () => {
      reject(new Error('Network error while uploading file. Ensure the LUMORA backend server is running.'))
    })

    xhr.send(formData)
  })
}

export const api = {
  async health() {
    const res = await fetch(`${API_BASE}/health`)
    return parseResponse(res)
  },

  async listDocuments() {
    const res = await fetch(`${API_BASE}/documents`)
    return parseResponse(res)
  },

  async getDocument(id) {
    const res = await fetch(`${API_BASE}/documents/${encodeURIComponent(id)}`)
    return parseResponse(res)
  },

  uploadDocument(file, title, onProgress) {
    const formData = new FormData()
    formData.append('file', file)
    if (title) formData.append('title', title)
    return uploadWithProgress(`${API_BASE}/documents/upload`, formData, onProgress)
  },

  async recordDocumentAccess(id) {
    const res = await fetch(`${API_BASE}/documents/${encodeURIComponent(id)}/access`, { method: 'POST' })
    return parseResponse(res)
  },

  async deleteDocument(id) {
    const res = await fetch(`${API_BASE}/documents/${encodeURIComponent(id)}`, { method: 'DELETE' })
    return parseResponse(res)
  },

  async listMedia() {
    const res = await fetch(`${API_BASE}/media`)
    return parseResponse(res)
  },

  async getMedia(id) {
    const res = await fetch(`${API_BASE}/media/${encodeURIComponent(id)}`)
    return parseResponse(res)
  },

  uploadMedia(file, title, onProgress) {
    const formData = new FormData()
    formData.append('file', file)
    if (title) formData.append('title', title)
    return uploadWithProgress(`${API_BASE}/media/upload`, formData, onProgress)
  },

  async retryTranscription(id) {
    const res = await fetch(`${API_BASE}/media/${encodeURIComponent(id)}/transcribe`, { method: 'POST' })
    return parseResponse(res)
  },

  async uploadCaptionFile(id, file) {
    const formData = new FormData()
    formData.append('file', file)
    const res = await fetch(`${API_BASE}/media/${encodeURIComponent(id)}/captions`, {
      method: 'POST',
      body: formData,
    })
    return parseResponse(res)
  },

  async recordMediaAccess(id) {
    const res = await fetch(`${API_BASE}/media/${encodeURIComponent(id)}/access`, { method: 'POST' })
    return parseResponse(res)
  },

  async deleteMedia(id) {
    const res = await fetch(`${API_BASE}/media/${encodeURIComponent(id)}`, { method: 'DELETE' })
    return parseResponse(res)
  },

  getTranscriptDownloadUrl(id, format = 'txt') {
    return `${API_BASE}/media/${encodeURIComponent(id)}/transcript?format=${encodeURIComponent(format)}`
  },

  async fetchPreferences() {
    const res = await fetch(`${API_BASE}/preferences`)
    return parseResponse(res)
  },

  async savePreferences(settings) {
    const res = await fetch(`${API_BASE}/preferences`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    })
    return parseResponse(res)
  },

  async askLumora({ documentId, question, pageNumber = null, paragraphText = null }) {
    const res = await fetch(`${API_BASE}/assistant/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ documentId, question, pageNumber, paragraphText }),
    })
    return parseResponse(res)
  },

  async synthesizeAiSpeech({ text, voice = 'nova', speed = 1.0 }) {
    const res = await fetch(`${API_BASE}/tts/speak`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, voice, speed }),
    })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      throw new Error(data.detail || `TTS request failed with status ${res.status}`)
    }
    return res.blob()
  },
}
