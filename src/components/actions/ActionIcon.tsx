import { MessageSquare, Image, Mail, Globe, Activity, Smile } from 'lucide-react';
import { Action } from '../../types/action';

interface ActionIconProps {
  type: Action['type'];
}

export function ActionIcon({ type }: ActionIconProps) {
  switch (type) {
    case 'MEDIA':
      return <Image className="h-5 w-5 text-blue-500" />;
    case 'CHATWORK':
      return <MessageSquare className="h-5 w-5 text-green-500" />;
    case 'EMAIL':
      return <Mail className="h-5 w-5 text-purple-500" />;
    case 'WEBHOOK':
      return <Globe className="h-5 w-5 text-orange-500" />;
    case 'URL':
      return <Globe className="h-5 w-5 text-cyan-500" />;
    case 'MOTION':
      return <Activity className="h-5 w-5 text-pink-500" />;
    case 'EXPRESSION':
      return <Smile className="h-5 w-5 text-yellow-500" />;
    default:
      return null;
  }
}