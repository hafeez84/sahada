import {
  Banknote, Bell, Calendar, Camera, Check, ChevronLeft, ChevronRight, Clock, Coffee, Compass, Copy, CreditCard, DoorOpen, EllipsisVertical,
  File, Flag, Footprints, Gamepad2, Gift, Heart, ImagePlus, Info, List, ListFilter, MessageCircle, Send, Lock, LogOut, Map, MapPin, Mic, Minus, Phone, Play, Plus, QrCode, Repeat, RotateCcw, Pencil, Search, Sparkles, Square,
  Share, ShieldCheck, Shirt, ShowerHead, SlidersHorizontal, SquareParking, Star, Trash2, TrendingUp, Trophy, User, Users, Video, Wifi, X,
} from 'lucide-react-native';
import { colors } from '@/theme/tokens';

const ICONS = {
  banknote: Banknote, bell: Bell, calendar: Calendar, camera: Camera, check: Check, back: ChevronLeft, chevron: ChevronRight,
  clock: Clock, compass: Compass, copy: Copy, card: CreditCard, more: EllipsisVertical, doc: File, flag: Flag, gamepad: Gamepad2, gift: Gift, heart: Heart, image: ImagePlus, info: Info, chat: MessageCircle, send: Send,
  lock: Lock, logout: LogOut, list: List, map: Map, pin: MapPin, mic: Mic, minus: Minus, phone: Phone, play: Play, plus: Plus, qr: QrCode, repeat: Repeat,
  refund: RotateCcw, pencil: Pencil, search: Search, sparkles: Sparkles, stop: Square, share: Share, shield: ShieldCheck, shirt: Shirt, filter: ListFilter, settings: SlidersHorizontal, star: Star, trash: Trash2, trending: TrendingUp, trophy: Trophy,
  user: User, users: Users, x: X,
  // Pitch facilities (0051).
  shower: ShowerHead, locker: DoorOpen, parking: SquareParking, cafe: Coffee, boots: Footprints, wifi: Wifi, video: Video,
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 20, color = colors.text, strokeWidth = 2, filled = false }: {
  name: IconName; size?: number; color?: string; strokeWidth?: number; filled?: boolean;
}) {
  const C = ICONS[name];
  return <C size={size} color={color} strokeWidth={filled ? 0 : strokeWidth} fill={filled ? color : 'none'} />;
}
