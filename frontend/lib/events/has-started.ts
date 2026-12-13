/**
 * Événement commencé : sa date de début est passée. Un événement reporté sans nouvelle date n'a pas eu
 * lieu, même si sa date d'origine est passée. Même règle que le serveur (EventService.assertCancellable).
 */
export function hasEventStarted(
  event: { status: string; start_date: string },
  referenceTime: number = Date.now(),
): boolean {
  if (event.status === "POSTPONED") return false;
  return new Date(event.start_date).getTime() <= referenceTime;
}
