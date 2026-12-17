import {
  ArrowDownUp, Banknote, Smile, Receipt, HandCoins, Check, Wallet, BedDouble, Bell, Calendar, Car, ChartColumn, ChevronDown, ChevronLeft, ChevronRight, Circle, Clock, FileText,
  FlagTriangleRight, LocateFixed, MapPin, Martini, MessageCircle, Minus, Navigation, Plane, Plus, SendHorizontal,
  Share, Sun, Trophy, Cloud, CloudFog, CloudLightning, CloudRain, CloudSun, CloudSunRain, X, User, Users, UtensilsCrossed, type LucideIcon,
} from 'lucide-react'

/** One outline icon set (Lucide) for the whole app, looked up by a short name. */
const icons: Record<string, LucideIcon> = {
  calendar: Calendar,
  money: Banknote,
  smile: Smile,
  receipt: Receipt,
  coins: HandCoins,
  check: Check,
  wallet: Wallet,
  swap: ArrowDownUp,
  chat: MessageCircle,
  flag: FlagTriangleRight,
  trophy: Trophy,
  pin: MapPin,
  user: User,
  users: Users,
  send: SendHorizontal,
  locate: LocateFixed,
  minus: Minus,
  plus: Plus,
  left: ChevronLeft,
  right: ChevronRight,
  down: ChevronDown,
  directions: Navigation,
  plane: Plane,
  doc: FileText,
  poll: ChartColumn,
  share: Share,
  bed: BedDouble,
  drink: Martini,
  meal: UtensilsCrossed,
  car: Car,
  sun: Sun,
  clock: Clock,
  bell: Bell,
  dot: Circle,
  close: X,
  cloud: Cloud,
  cloudsun: CloudSun,
  fog: CloudFog,
  rain: CloudRain,
  storm: CloudLightning,
  mixed: CloudSunRain,
}

export function Icon({ name, size = 22, strokeWidth = 1.9 }: { name: string; size?: number; strokeWidth?: number }) {
  const C = icons[name] ?? Circle
  return <C size={size} strokeWidth={strokeWidth} aria-hidden="true" />
}
