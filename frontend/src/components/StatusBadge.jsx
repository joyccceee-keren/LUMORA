import { AlertTriangle, CheckCircle2, Clock, Settings2, XCircle } from 'lucide-react'

const STATUS_META = {
  ready: {
    label: 'Ready',
    icon: CheckCircle2,
    style: {
      backgroundColor: 'var(--accent-subtle)',
      color: 'var(--accent-text)',
      borderColor: 'transparent',
    },
  },
  ocr_required: {
    label: 'OCR Required',
    icon: AlertTriangle,
    style: {
      backgroundColor: 'var(--status-warn-bg)',
      color: 'var(--status-warn-text)',
      borderColor: 'var(--status-warn-border)',
    },
  },
  configuration_required: {
    label: 'Setup Required',
    icon: Settings2,
    style: {
      backgroundColor: 'var(--status-warn-bg)',
      color: 'var(--status-warn-text)',
      borderColor: 'var(--status-warn-border)',
    },
  },
  processing: {
    label: 'Processing',
    icon: Clock,
    style: {
      backgroundColor: 'var(--bg-subtle)',
      color: 'var(--text-secondary)',
      borderColor: 'var(--border-default)',
    },
  },
  error: {
    label: 'Error',
    icon: XCircle,
    style: {
      backgroundColor: 'var(--status-error-bg)',
      color: 'var(--status-error-text)',
      borderColor: 'var(--status-error-border)',
    },
  },
}

export function StatusBadge({ status }) {
  const meta = STATUS_META[status] || STATUS_META.processing
  const Icon = meta.icon
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium rounded-full border"
      style={meta.style}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  )
}
