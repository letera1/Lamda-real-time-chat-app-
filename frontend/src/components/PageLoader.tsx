import React from 'react';
import { MessageCircle } from 'lucide-react';

const PageLoader: React.FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-base-100">
      <div className="flex flex-col items-center gap-4">
        <div className="relative">
          <MessageCircle className="h-12 w-12 text-primary animate-pulse" />
        </div>
        <span className="loading loading-dots loading-lg text-primary"></span>
      </div>
    </div>
  );
};

export default PageLoader;
