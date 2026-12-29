import { useEffect, useRef, useState } from 'react'
import { CalendarClock, Download, X } from 'lucide-react'
import { calendarFile } from '../../screening'

function localTime() {
  const date = new Date()
  date.setHours(20, 0, 0, 0)
  if (date.getTime() <= Date.now()) date.setDate(date.getDate() + 1)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

export default function Screening({ item, minutes, onClose }) {
  const ref = useRef(null)
  const [duration, setDuration] = useState(minutes || (item.type === 'movie' ? 120 : 45))
  const [start, setStart] = useState(localTime)
  const [error, setError] = useState('')
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  function download(event) {
    event.preventDefault()
    try {
      const data = calendarFile({ item, start, minutes: Number(duration) })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([data], { type: 'text/calendar;charset=utf-8' }))
      link.download = 'CineVerse-' + item.id + '.ics'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 5000)
      onClose()
    } catch (error) {
      setError(error.message)
    }
  }

  return (
    <dialog ref={ref} className="diary-editor schedule" onCancel={onClose} aria-labelledby="plan-title">
      <form onSubmit={download}>
        <div className="row-header">
          <span className="eyebrow"><CalendarClock size={16} /> Plan a screening</span>
          <button type="button" aria-label="Close" onClick={onClose}><X /></button>
        </div>
        <h2 id="plan-title">{item.name}</h2>
        <label>Start time · {Intl.DateTimeFormat().resolvedOptions().timeZone}
          <input type="datetime-local" required value={start} onChange={event => setStart(event.target.value)} />
        </label>
        <label>Duration in minutes
          <input type="number" required min="1" max="1440" value={duration} onChange={event => setDuration(event.target.value)} />
        </label>
        <p>Open the downloaded .ics file in your calendar to add the event.</p>
        {error && <p role="alert">{error}</p>}
        <button className="primary" type="submit"><Download size={16} /> Download calendar file</button>
      </form>
    </dialog>
  )
}
