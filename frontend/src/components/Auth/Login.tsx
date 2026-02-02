import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MessageCircle, Mail, Lock, Loader2 } from 'lucide-react';
import { useAuthStore } from '../../stores';
import toast from 'react-hot-toast';

const Login: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { login, isLoading, error, clearError } = useAuthStore();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    
    try {
      await login(email, password);
      navigate('/chat');
    } catch {
      toast.error(error || 'Login failed');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-3 xs:p-4 sm:p-6 md:p-8 bg-base-200" data-theme="dark">
      <div className="border border-primary/25 flex flex-col lg:flex-row w-full max-w-5xl mx-auto bg-base-100 rounded-xl sm:rounded-2xl shadow-lg overflow-hidden">
        {/* Login Form */}
        <div className="w-full lg:w-1/2 p-4 sm:p-6 md:p-8 flex flex-col">
          {/* Logo */}
          <div className="mb-4 sm:mb-6 flex items-center justify-start gap-2">
            <MessageCircle className="h-7 w-7 sm:h-9 sm:w-9 text-primary" />
            <span className="text-2xl sm:text-3xl font-bold font-mono bg-clip-text text-transparent bg-gradient-to-r from-primary to-secondary tracking-wider">
              ChatApp
            </span>
          </div>

          {/* Error Message */}
          {error && (
            <div className="alert alert-error mb-4 text-sm">
              <span>{error}</span>
            </div>
          )}

          <div className="w-full">
            <form onSubmit={handleSubmit}>
              <div className="space-y-3 sm:space-y-4">
                <div>
                  <h2 className="text-lg sm:text-xl font-semibold">Welcome Back</h2>
                  <p className="text-xs sm:text-sm opacity-70">
                    Sign in to continue chatting with your friends
                  </p>
                </div>

                <div className="flex flex-col gap-2.5 sm:gap-3">
                  <div className="form-control w-full space-y-1.5 sm:space-y-2">
                    <label className="label py-1">
                      <span className="label-text text-xs sm:text-sm">Email</span>
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-base-content/40" />
                      <input
                        type="email"
                        placeholder="hello@example.com"
                        className="input input-sm sm:input-md input-bordered w-full pl-9 sm:pl-10 text-sm"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="form-control w-full space-y-1.5 sm:space-y-2">
                    <label className="label py-1">
                      <span className="label-text text-xs sm:text-sm">Password</span>
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-base-content/40" />
                      <input
                        type="password"
                        placeholder="••••••••"
                        className="input input-sm sm:input-md input-bordered w-full pl-9 sm:pl-10 text-sm"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <button type="submit" className="btn btn-sm sm:btn-md btn-primary w-full mt-2" disabled={isLoading}>
                    {isLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 sm:h-5 sm:w-5 animate-spin" />
                        <span className="text-sm">Signing in...</span>
                      </>
                    ) : (
                      <span className="text-sm sm:text-base">Sign In</span>
                    )}
                  </button>

                  <div className="text-center mt-3 sm:mt-4">
                    <p className="text-xs sm:text-sm">
                      Don't have an account?{' '}
                      <Link to="/register" className="text-primary hover:underline">
                        Create one
                      </Link>
                    </p>
                  </div>
                </div>
              </div>
            </form>
          </div>
        </div>

        {/* Image Section */}
        <div className="hidden lg:flex w-full lg:w-1/2 bg-primary/10 items-center justify-center">
          <div className="max-w-md p-8 text-center">
            <div className="relative aspect-square max-w-sm mx-auto mb-6">
              <div className="w-full h-full flex items-center justify-center">
                <MessageCircle className="h-48 w-48 text-primary/30" />
              </div>
            </div>
            <h2 className="text-xl font-semibold mb-3">Connect with friends instantly</h2>
            <p className="opacity-70">
              Send messages, share files, and stay connected with the people who matter most
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
