function utcStamp(time) {
  return new Date(time).toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
}

function escapeText(text) {
  return text.replace(/\\/g, '\\\\').replace(/\r\n?|\n/g, '\\n').replace(/[,;]/g, '\\$&')
}

// Fold long iCalendar lines at whole Unicode characters, including the continuation space.
function fold(line) {
  const encoder = new TextEncoder()
  let bytes = 0
  let result = ''
  for (const char of line) {
    const length = encoder.encode(char).length
    if (bytes + length > 75) {
      result += '\r\n '
      bytes = 1
    }
    result += char
    bytes += length
  }
  return result
}

export function calendarFile({ item, start, minutes, now = Date.now() }) {
  const time = new Date(start).getTime()
  if (!Number.isFinite(time) || !Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
    throw new Error('Choose a valid date and a duration of 1 to 1440 minutes.')
  }
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CineVerse//Movie Night//EN',
    'BEGIN:VEVENT', 'UID:' + item.type + '-' + item.id + '-' + time + '@cineverse',
    'DTSTAMP:' + utcStamp(now), 'DTSTART:' + utcStamp(time), 'DTEND:' + utcStamp(time + minutes * 60000),
    'SUMMARY:' + escapeText('Watch ' + item.name),
    'URL:https://www.themoviedb.org/' + item.type + '/' + item.id,
    'END:VEVENT', 'END:VCALENDAR', '',
  ].map(fold).join('\r\n')
}
