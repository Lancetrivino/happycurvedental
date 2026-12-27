// Icons: Heroicons (https://heroicons.com), outline style, so they stay thin and quiet.
// They use currentColor, so they follow the text colour. Pages import these names,
// so to change an icon swap it here. Heroicons has no tooth, so Tooth is drawn by hand
// in the same outline style.
import {
  ArrowDownTrayIcon,
  ArrowRightStartOnRectangleIcon,
  ArrowRightIcon,
  Bars3Icon,
  BeakerIcon,
  CalendarDaysIcon,
  ChatBubbleLeftEllipsisIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  Cog6ToothIcon,
  EnvelopeIcon,
  FaceSmileIcon,
  HeartIcon,
  HomeIcon,
  InboxIcon,
  LockClosedIcon,
  MagnifyingGlassIcon,
  MapPinIcon,
  PhoneIcon,
  PlusIcon,
  ReceiptPercentIcon,
  UsersIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import { PlayIcon } from '@heroicons/react/24/solid'
import { SparklesIcon } from '@heroicons/react/20/solid'

const icon = (Hero, defaultSize) =>
  function Icon({ className = defaultSize }) {
    return <Hero className={className} aria-hidden="true" />
  }

export const ChevronDown = icon(ChevronDownIcon, 'h-4 w-4')
export const ChevronLeft = icon(ChevronLeftIcon, 'h-4 w-4')
export const ChevronRight = icon(ChevronRightIcon, 'h-4 w-4')
export const ArrowRight = icon(ArrowRightIcon, 'h-4 w-4')
export const Menu = icon(Bars3Icon, 'h-6 w-6')
export const Close = icon(XMarkIcon, 'h-6 w-6')
export const Check = icon(CheckIcon, 'h-5 w-5')
export const Phone = icon(PhoneIcon, 'h-5 w-5')
export const Pin = icon(MapPinIcon, 'h-5 w-5')
export const Mail = icon(EnvelopeIcon, 'h-5 w-5')
export const Play = icon(PlayIcon, 'h-5 w-5')
export const Lab = icon(BeakerIcon, 'h-6 w-6')
export const Receipt = icon(ReceiptPercentIcon, 'h-6 w-6')
export const Heart = icon(HeartIcon, 'h-6 w-6')
export const Lock = icon(LockClosedIcon, 'h-5 w-5')
export const Calendar = icon(CalendarDaysIcon, 'h-5 w-5')
export const Chat = icon(ChatBubbleLeftEllipsisIcon, 'h-5 w-5')
export const Download = icon(ArrowDownTrayIcon, 'h-5 w-5')
export const SignOut = icon(ArrowRightStartOnRectangleIcon, 'h-5 w-5')
export const Search = icon(MagnifyingGlassIcon, 'h-5 w-5')
export const Home = icon(HomeIcon, 'h-5 w-5')
export const Inbox = icon(InboxIcon, 'h-5 w-5')
export const Users = icon(UsersIcon, 'h-5 w-5')
export const Cog = icon(Cog6ToothIcon, 'h-5 w-5')
export const TimeIcon = icon(ClockIcon, 'h-5 w-5')
export const Smile = icon(FaceSmileIcon, 'h-5 w-5')
export const Plus = icon(PlusIcon, 'h-5 w-5')
// Small accent mark (eyebrows); the 20px solid version stays crisp at tiny sizes.
export const Sparkle = icon(SparklesIcon, 'h-3.5 w-3.5')

export const Tooth = ({ className = 'h-6 w-6' }) => (
  <svg
    viewBox="0 0 24 24"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M7.5 3C5 3 3.5 5.1 3.5 8c0 2.6 1 4.5 1.8 6.7.7 1.9 1 5.3 2.7 5.3 1.6 0 1.8-3.5 2.5-5.3.4-1 1-1.4 1.5-1.4s1.1.4 1.5 1.4c.7 1.8.9 5.3 2.5 5.3 1.7 0 2-3.4 2.7-5.3.8-2.2 1.8-4.1 1.8-6.7 0-2.9-1.5-5-4-5-2 0-3 1.2-4.5 1.2S9.5 3 7.5 3z" />
  </svg>
)

// Social marks. Heroicons has no brand logos, so these are simple outlines in the
// same 1.5 stroke style (Facebook shape adapted from Feather icons, MIT).
const outline = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': 'true',
}

export const Facebook = ({ className = 'h-5 w-5' }) => (
  <svg className={className} {...outline}>
    <path d="M17 3h-2.5A4.5 4.5 0 0 0 10 7.5V10H7.5v3.5H10V21h3.5v-7.5H16l.75-3.5H13.5V7.75a1 1 0 0 1 1-1H17z" />
  </svg>
)

export const Instagram = ({ className = 'h-5 w-5' }) => (
  <svg className={className} {...outline}>
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.25" cy="6.75" r="0.75" fill="currentColor" stroke="none" />
  </svg>
)

export const TikTok = ({ className = 'h-5 w-5' }) => (
  <svg className={className} {...outline}>
    <path d="M13.5 3v11.75a3.75 3.75 0 1 1-3.75-3.75" />
    <path d="M13.5 3c.4 2.6 2.4 4.6 5 5" />
  </svg>
)
