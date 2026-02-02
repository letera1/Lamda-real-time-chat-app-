import React, { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './stores';
import { useThemeStore } from './stores/themeStore';
import Login from './components/Auth/Login';
import Register from './components/Auth/Register';
import ChatLayout from './components/Chat/ChatLayout';
import LandingPage from './components/Landing/LandingPage';
import PageLoader from './components/PageLoader';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, token, isLoading } = useAuthStore();

  if (isLoading) {
    return <PageLoader />;
  }

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

// Redirect to chat if already logged in
const PublicRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, token } = useAuthStore();

  if (token && user) {
    return <Navigate to="/chat" replace />;
  }

  return <>{children}</>;
};

const App: React.FC = () => {
  const { checkAuth, token, isLoading } = useAuthStore();
  const { theme } = useThemeStore();

  useEffect(() => {
    if (token) {
      checkAuth();
    }
  }, []);

  if (isLoading && token) {
    return <PageLoader />;
  }

  return (
    <div data-theme={theme}>
      <Routes>
        <Route path="/" element={<PublicRoute><LandingPage /></PublicRoute>} />
        <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
        <Route
          path="/chat"
          element={
            <ProtectedRoute>
              <ChatLayout />
            </ProtectedRoute>
          }
        />
        <Route
          path="/chat/:conversationId"
          element={
            <ProtectedRoute>
              <ChatLayout />
            </ProtectedRoute>
          }
        />
        {/* Redirect old routes */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
};

export default App;
