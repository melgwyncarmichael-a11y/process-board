import {
  Building2,
  CircleCheck,
  Clipboard,
  FileText,
  House,
  Image,
  Inbox,
  Info,
  Key,
  Layers,
  List,
  Lock,
  type LucideIcon,
  Mail,
  Map as MapIcon,
  MessageSquare,
  MessagesSquare,
  Mic,
  Pen,
  Plus,
  Search,
  Shield,
  Stamp,
  Ticket,
  TriangleAlert,
  Upload,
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
  pushBack: TriangleAlert,
  gap: Info,
  accessRequest: Key,
  consent: Pen,
  restricted: Lock,
  upload: Upload,
  paste: Clipboard,
  chat: MessagesSquare,
  email: Mail,
  document: FileText,
  screenshot: Image,
  audio: Mic,
  tickets: Ticket,
  map: MapIcon,
  stepsList: List,
  outside: Building2,
} satisfies Record<string, LucideIcon>;

/** Sizes in pixels. */
export const ICON_SIZE = { menu: 20, button: 18, label: 16, chip: 14 };
