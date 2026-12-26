// Appointment statuses, in the order staff meet them.
export const STATUS = {
  pending: { label: 'Waiting', badge: 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200' },
  confirmed: { label: 'Confirmed', badge: 'bg-ice text-[#1F4AA8] dark:bg-[#14295A] dark:text-sparkle' },
  checked_in: { label: 'Arrived', badge: 'bg-[#DCEBFF] text-[#143B7A] dark:bg-[#1B3A6E] dark:text-[#CFE2FF]' },
  in_chair: { label: 'In chair', badge: 'bg-violet-100 text-violet-900 dark:bg-violet-900/40 dark:text-violet-200' },
  completed: { label: 'Done', badge: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200' },
  no_show: { label: 'No-show', badge: 'bg-zinc-200 text-zinc-800 dark:bg-zinc-700/50 dark:text-zinc-200' },
  cancelled: { label: 'Cancelled', badge: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200' },
}
export const STATUSES = Object.keys(STATUS)
