import { useState } from 'react';
import { User } from '@/types';
import { cn } from '@/lib/utils';

interface UserAvatarProps {
  user: User;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showStatus?: boolean;
  className?: string;
  onClick?: () => void;
}

const sizeClasses = {
  sm: 'w-6 h-6 text-[10px]',
  md: 'w-8 h-8 text-xs',
  lg: 'w-10 h-10 text-sm',
  xl: 'w-12 h-12 text-base',
};

const statusColors = {
  active: 'bg-green-500',
  idle: 'bg-yellow-500',
  away: 'bg-orange-500',
  offline: 'bg-gray-500',
};

export function UserAvatar({ 
  user, 
  size = 'md', 
  showStatus = false, 
  className,
  onClick 
}: UserAvatarProps) {
  const [imageError, setImageError] = useState(false);
  
  const initials = user.name
    ? user.name.split(' ').map(n => n.charAt(0)).join('').toUpperCase().slice(0, 2)
    : '?';

  const shouldShowImage = user.avatar && !imageError;

  return (
    <div 
      className={cn(
        "relative inline-flex items-center justify-center rounded-full border-2 border-background font-medium",
        sizeClasses[size],
        onClick && "cursor-pointer hover:opacity-80 transition-opacity",
        className
      )}
      style={{ 
        backgroundColor: shouldShowImage ? 'transparent' : user.color,
        color: shouldShowImage ? 'transparent' : '#fff'
      }}
      title={`${user.name}${user.status ? ` (${user.status})` : ''}`}
      onClick={onClick}
    >
      {shouldShowImage ? (
        <img
          src={user.avatar}
          alt={user.name}
          className="w-full h-full rounded-full object-cover"
          onError={() => setImageError(true)}
        />
      ) : (
        <span className="select-none">{initials}</span>
      )}
      
      {showStatus && user.status && user.status !== 'offline' && (
        <div
          className={cn(
            "absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-background",
            statusColors[user.status]
          )}
        />
      )}
    </div>
  );
}

export default UserAvatar;
