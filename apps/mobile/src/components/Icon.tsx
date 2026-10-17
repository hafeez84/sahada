import {
  Banknote, Bell, Calendar, Camera, Check, ChevronLeft, ChevronRight, Clock, Compass, Copy, CreditCard, EllipsisVertical,
  File, Flag, Gamepad2, Gift, Heart, ImagePlus, Info, ListFilter, MessageCircle, Send, Lock, LogOut, Map, MapPin, Minus, Phone, Play, Plus, QrCode, Repeat, RotateCcw, Search,
  Share, ShieldCheck, Shirt, SlidersHorizontal, Star, Trash2, TrendingUp, Trophy, User, Users, X,
} from 'lucide-react-native';
import { colors } from '@/theme/tokens';

const ICONS = {
  banknote: Banknote, bell: Bell, calendar: Calendar, camera: Camera, check: Check, back: ChevronLeft, chevron: ChevronRight,
  clock: Clock, compass: Compass, copy: Copy, card: CreditCard, more: EllipsisVertical, doc: File, flag: Flag, gamepad: Gamepad2, gift: Gift, heart: Heart, image: ImagePlus, info: Info, chat: MessageCircle, send: Send,
  lock: Lock, logout: LogOut, map: Map, pin: MapPin, minus: Minus, phone: Phone, play: Play, plus: Plus, qr: QrCode, repeat: Repeat,
  refund: RotateCcw, search: Search, share: Share, shield: ShieldCheck, shirt: Shirt, filter: ListFilter, settings: SlidersHorizontal, star: Star, trash: Trash2, trending: TrendingUp, trophy: Trophy,
  user: User, users: Users, x: X,
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 20, color = colors.text, strokeWidth = 2, filled = false }: {
  name: IconName; size?: number; color?: string; strokeWidth?: number; filled?: boolean;
}) {
  const C = ICONS[name];
  return <C size={size} color={color} strokeWidth={filled ? 0 : strokeWidth} fill={filled ? color : 'none'} />;
}
