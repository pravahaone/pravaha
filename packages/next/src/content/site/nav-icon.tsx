import { cn } from 'cn'
import type { LucideIcon } from 'lucide-react'
import {
  Accessibility,
  Award,
  Baby,
  Bed,
  Bell,
  Book,
  Bookmark,
  BookOpen,
  Building2,
  Bus,
  Calendar,
  CalendarDays,
  Camera,
  Car,
  CircleHelp,
  ClipboardList,
  Clock,
  Compass,
  Download,
  Feather,
  FileText,
  Flag,
  Flame,
  Flower2,
  Gift,
  Globe,
  GraduationCap,
  HandCoins,
  Handshake,
  Headphones,
  Heart,
  HeartHandshake,
  House,
  Image,
  Info,
  Languages,
  Leaf,
  Library,
  Lightbulb,
  Mail,
  MapPin,
  MessageCircle,
  Mic,
  Music,
  Newspaper,
  Phone,
  PiggyBank,
  Play,
  Presentation,
  Quote,
  Receipt,
  Route,
  Scroll,
  Search,
  Shield,
  ShoppingBag,
  Soup,
  Sparkles,
  Sprout,
  Star,
  Store,
  Sun,
  Sunrise,
  Target,
  Tent,
  Ticket,
  TreePine,
  Users,
  Utensils,
  Video,
  Wallet,
} from 'lucide-react'

import type { Media as MediaType } from '@pravahaone/payload-content/types'

import { Media } from '../media/media'

/**
 * The icon components a navigation row can name, keyed by name.
 *
 * The map is static so the header's icons are present at first paint:
 * `DynamicIcon`, which the footer uses, loads each icon's code on first
 * render, a visible flash of missing icons in the header. A lookup on the
 * library's whole namespace would keep every icon in the bundle, roughly a
 * megabyte of SVG. The `NAV_ICONS` name list holds no imports, since the
 * field config needs only the names in the admin bundle.
 *
 * An icon is added both here and in `NAV_ICONS`; a test fails when a listed
 * name has no component here.
 */
const ICONS: Record<string, LucideIcon> = {
  Accessibility,
  Award,
  Baby,
  Bed,
  Bell,
  Book,
  BookOpen,
  Bookmark,
  Building2,
  Bus,
  Calendar,
  CalendarDays,
  Camera,
  Car,
  CircleHelp,
  ClipboardList,
  Clock,
  Compass,
  Download,
  Feather,
  FileText,
  Flag,
  Flame,
  Flower2,
  Gift,
  Globe,
  GraduationCap,
  HandCoins,
  Handshake,
  Headphones,
  Heart,
  HeartHandshake,
  House,
  Image,
  Info,
  Languages,
  Leaf,
  Library,
  Lightbulb,
  Mail,
  MapPin,
  MessageCircle,
  Mic,
  Music,
  Newspaper,
  Phone,
  PiggyBank,
  Play,
  Presentation,
  Quote,
  Receipt,
  Route,
  Scroll,
  Search,
  Shield,
  ShoppingBag,
  Soup,
  Sparkles,
  Sprout,
  Star,
  Store,
  Sun,
  Sunrise,
  Target,
  Tent,
  Ticket,
  TreePine,
  Users,
  Utensils,
  Video,
  Wallet,
}

/** Exported for the test that binds this map to NAV_ICONS. */
export const getNavIconNames = (): string[] => Object.keys(ICONS)

/**
 * A navigation row's icon: an uploaded image if one is set, otherwise the
 * named lucide glyph, otherwise nothing.
 */
export function NavIcon({
  className,
  icon,
  iconMedia,
}: {
  className?: string
  icon?: null | string
  iconMedia?: MediaType | null | number | string
}) {
  /*
    Media wins over the picker when both are set. An uploaded icon is the
    more specific statement (somebody made an asset), and silently preferring
    the generic lucide glyph would look like the upload failed.
  */
  if (iconMedia && typeof iconMedia === 'object') {
    return (
      <Media
        className={cn('size-5 shrink-0', className)}
        imgClassName="size-5 object-contain"
        resource={iconMedia}
        size="20px"
      />
    )
  }

  if (!icon) return null

  const Glyph = ICONS[icon]

  /*
    An unknown name renders nothing rather than throwing. The stored value is
    a string in the database: it survives an icon being removed from the
    curated list, and a lucide upgrade that renames one. A missing glyph is a
    cosmetic problem; a thrown error in the header breaks every page of the
    site.
  */
  if (!Glyph) return null

  return <Glyph aria-hidden className={cn('size-5 shrink-0', className)} />
}
