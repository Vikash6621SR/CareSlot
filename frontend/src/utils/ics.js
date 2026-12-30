function toIcsUtc(isoString) {
  return new Date(isoString).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function escapeIcs(text = '') {
  return String(text).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

/**
 * Generates and downloads an RFC 5545 `.ics` calendar invite compatible with
 * Google Calendar, Apple Calendar, and Microsoft Outlook.
 */
export function downloadBookingIcs(booking, clinicName = 'CareSlot Clinic') {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CareSlot//Appointment Booking//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:careslot-booking-${booking.id}@careslot.local`,
    `DTSTAMP:${toIcsUtc(new Date().toISOString())}`,
    `DTSTART:${toIcsUtc(booking.startAt)}`,
    `DTEND:${toIcsUtc(booking.endAt)}`,
    `SUMMARY:${escapeIcs(`${booking.serviceName} with ${booking.providerName}`)}`,
    `DESCRIPTION:${escapeIcs(`Booking #${booking.id} at ${clinicName}. Status: ${booking.status}.`)}`,
    `LOCATION:${escapeIcs(clinicName)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `careslot-appointment-${booking.id}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}
