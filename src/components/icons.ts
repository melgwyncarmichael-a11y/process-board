import {
  CircleCheck,
  House,
  Inbox,
  Key,
  Layers,
  List,
  Lock,
  type LucideIcon,
  MessageSquare,
  Pen,
  Plus,
  Search,
  Shield,
  Stamp,
} from 'lucide-react';

/**
 * One icon per meaning, from Lucide. Always put the word beside it.
 * Lucide hides icons from screen readers by itself, and they take the text colour.
 */
export const ICONS = {
  home: House,
  processes: List,
  areas: Layers,
  sources: Inbox,
  settings: Shield,
  search: Search,
  add: Plus,
  verify: CircleCheck,
  approve: Stamp,
  answer: MessageSquare,
  accessRequest: Key,
  consent: Pen,
  restricted: Lock,
} satisfies Record<string, LucideIcon>;

/** Sizes in pixels. */
export const ICON_SIZE = { menu: 20, button: 18, label: 16, chip: 14 };
