import React, { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { friendsApi } from '../../api/friends';

interface NotificationBellProps {
  onViewRequests: () => void;
}

const NotificationBell: React.FC<NotificationBellProps> = ({ onViewRequests }) => {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const fetchCount = async () => {
      try {
        const data = await friendsApi.listRequests();
        setCount(data.requests?.length || 0);
      } catch (error) {
        console.error('Failed to fetch notifications:', error);
      }
    };

    fetchCount();
    const interval = setInterval(fetchCount, 30000); // Poll every 30 seconds

    return () => clearInterval(interval);
  }, []);

  return (
    <button className="btn btn-ghost btn-circle btn-sm relative" onClick={onViewRequests}>
      <Bell className="h-4 w-4" />
      {count > 0 && (
        <span className="absolute -top-0.5 -right-0.5 sm:-top-1 sm:-right-1 bg-error text-error-content text-[10px] sm:text-xs rounded-full h-4 w-4 sm:h-5 sm:w-5 flex items-center justify-center font-bold animate-pulse">
          {count > 9 ? '9+' : count}
        </span>
      )}
    </button>
  );
};

export default NotificationBell;
