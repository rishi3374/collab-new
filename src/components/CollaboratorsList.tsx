import { useState } from 'react';
import { User } from '@/types';
import { UserAvatar } from './UserAvatar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  Users, 
  ChevronDown, 
  ChevronUp, 
  Clock,
  Wifi,
  WifiOff 
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface CollaboratorsListProps {
  users: User[];
  totalCount: number;
  className?: string;
  compact?: boolean;
}

export function CollaboratorsList({ 
  users, 
  totalCount, 
  className,
  compact = false 
}: CollaboratorsListProps) {
  const [isExpanded, setIsExpanded] = useState(!compact);
  
  const activeUsers = users.filter(u => u.status === 'active' || !u.status);
  const idleUsers = users.filter(u => u.status === 'idle');
  const awayUsers = users.filter(u => u.status === 'away');

  const getStatusIcon = (status?: string) => {
    switch (status) {
      case 'active':
        return <Wifi className="w-3 h-3 text-green-500" />;
      case 'idle':
        return <Clock className="w-3 h-3 text-yellow-500" />;
      case 'away':
        return <WifiOff className="w-3 h-3 text-orange-500" />;
      default:
        return <Wifi className="w-3 h-3 text-green-500" />;
    }
  };

  const getStatusText = (status?: string) => {
    switch (status) {
      case 'active':
        return 'Active';
      case 'idle':
        return 'Idle';
      case 'away':
        return 'Away';
      default:
        return 'Active';
    }
  };

  if (compact) {
    return (
      <div className={cn("flex items-center gap-2", className)}>
        <div className="flex -space-x-2">
          {users.slice(0, 3).map((user) => (
            <UserAvatar
              key={user.id}
              user={user}
              size="sm"
              showStatus={true}
            />
          ))}
          {users.length > 3 && (
            <div className="w-6 h-6 rounded-full bg-muted border-2 border-background flex items-center justify-center text-[10px] font-medium text-muted-foreground">
              +{users.length - 3}
            </div>
          )}
        </div>
        <span className="text-xs text-muted-foreground">
          {totalCount} online
        </span>
      </div>
    );
  }

  return (
    <Card className={cn("w-full", className)}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm flex items-center gap-2">
            <Users className="w-4 h-4" />
            Collaborators ({totalCount})
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsExpanded(!isExpanded)}
            className="h-6 w-6 p-0"
          >
            {isExpanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </Button>
        </div>
      </CardHeader>
      
      {isExpanded && (
        <CardContent className="pt-0 space-y-3">
          {activeUsers.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-2 h-2 bg-green-500 rounded-full" />
                <span className="text-xs font-medium text-muted-foreground">
                  Active ({activeUsers.length})
                </span>
              </div>
              <div className="space-y-2">
                {activeUsers.map((user) => (
                  <div key={user.id} className="flex items-center gap-3">
                    <UserAvatar user={user} size="md" />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-foreground truncate">
                        {user.name}
                      </div>
                      {user.email && (
                        <div className="text-xs text-muted-foreground truncate">
                          {user.email}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {getStatusIcon(user.status)}
                      <Badge variant="outline" className="text-xs">
                        {getStatusText(user.status)}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {idleUsers.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-2 h-2 bg-yellow-500 rounded-full" />
                <span className="text-xs font-medium text-muted-foreground">
                  Idle ({idleUsers.length})
                </span>
              </div>
              <div className="space-y-2">
                {idleUsers.map((user) => (
                  <div key={user.id} className="flex items-center gap-3 opacity-75">
                    <UserAvatar user={user} size="md" showStatus />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-foreground truncate">
                        {user.name}
                      </div>
                      {user.lastSeen && (
                        <div className="text-xs text-muted-foreground">
                          Last seen {user.lastSeen}
                        </div>
                      )}
                    </div>
                    <Badge variant="outline" className="text-xs">
                      {getStatusText(user.status)}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}

          {awayUsers.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-2 h-2 bg-orange-500 rounded-full" />
                <span className="text-xs font-medium text-muted-foreground">
                  Away ({awayUsers.length})
                </span>
              </div>
              <div className="space-y-2">
                {awayUsers.map((user) => (
                  <div key={user.id} className="flex items-center gap-3 opacity-60">
                    <UserAvatar user={user} size="md" showStatus />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-foreground truncate">
                        {user.name}
                      </div>
                      {user.lastSeen && (
                        <div className="text-xs text-muted-foreground">
                          Last seen {user.lastSeen}
                        </div>
                      )}
                    </div>
                    <Badge variant="outline" className="text-xs">
                      {getStatusText(user.status)}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}

          {users.length === 0 && (
            <div className="text-center py-4">
              <Users className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">
                No collaborators online
              </p>
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}

export default CollaboratorsList;
