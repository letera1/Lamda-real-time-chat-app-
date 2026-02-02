import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MessageCircle, Mail, Lock, User, Loader2 } from 'lucide-react';
import { useAuthStore } from '../../stores';
import toast from 'react-hot-toast';

const Register: React.FC = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);
  const { register, isLoading, error, clearError } = useAuthStore();
  const navigate = useNavigate();

  const isPasswordValid = password.length >= 6;
  const isFormValid = name.trim().length >= 2 && email.includes('@') && isPasswordValid && agreeTerms;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    
    if (!isFormValid) return;

    try {
      await register(email.trim().toLowerCase(), password, name.trim());
      navigate('/chat');
    } catch {
      toast.error(error || 'Registration failed');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-3 xs:p-4 sm:p-6 md:p-8 bg-base-200" data-theme="dark">
      <div className="border border-primary/25 flex flex-col lg:flex-row w-full max-w-5xl mx-auto bg-base-100 rounded-xl sm:rounded-2xl shadow-lg overflow-hidden">
        {/* Register Form */}
        <div className="w-full lg:w-1/2 p-4 sm:p-6 md:p-8 flex flex-col justify-center">
          {/* Logo */}
          <div className="mb-3 sm:mb-4 flex items-center justify-start gap-2">
            <MessageCircle className="h-7 w-7 sm:h-9 sm:w-9 text-primary" />
            <span className="text-2xl sm:text-3xl font-bold font-mono bg-clip-text text-transparent bg-gradient-to-r from-primary to-secondary tracking-wider">
              ChatApp
            </span>
          </div>

          {/* Error Message */}
          {error && (
            <div className="alert alert-error mb-3 sm:mb-4 text-sm">
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex-1 flex flex-col justify-center">
            <div className="space-y-3 sm:space-y-4">
              <div>
                <h2 className="text-lg sm:text-xl font-semibold">Create an Account</h2>
                <p className="text-xs sm:text-sm opacity-70">
                  Join ChatApp and start connecting with friends!
                </p>
              </div>

              <div className="space-y-2 sm:space-y-3">
                {/* Full Name */}
                <div className="form-control w-full">
                  <label className="label py-1">
                    <span className="label-text text-xs sm:text-sm">Full Name</span>
                  </label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-base-content/40" />
                    <input
                      type="text"
                      placeholder="John Doe"
                      className="input input-sm sm:input-md input-bordered w-full pl-9 sm:pl-10 text-sm"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                </div>

                {/* Email */}
                <div className="form-control w-full">
                  <label className="label py-1">
                    <span className="label-text text-xs sm:text-sm">Email</span>
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-base-content/40" />
                    <input
                      type="email"
                      placeholder="john@example.com"
                      className="input input-sm sm:input-md input-bordered w-full pl-9 sm:pl-10 text-sm"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                </div>

                {/* Password */}
                <div className="form-control w-full">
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
                  {password && (
                    <div className="mt-1.5 sm:mt-2">
                      <div className="flex gap-1">
                        {[1, 2, 3, 4].map((i) => (
                          <div
                            key={i}
                            className={`h-1 flex-1 rounded-full ${
                              password.length >= i * 2
                                ? password.length >= 8
                                  ? 'bg-success'
                                  : password.length >= 6
                                  ? 'bg-warning'
                                  : 'bg-error'
                                : 'bg-base-300'
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-[10px] sm:text-xs mt-1 opacity-70">
                        {password.length < 6 ? 'Password must be at least 6 characters' : 'Password strength: Good'}
                      </p>
                    </div>
                  )}
                </div>

                {/* Terms */}
                <div className="form-control">
                  <label className="label cursor-pointer justify-start gap-2 py-1">
                    <input
                      type="checkbox"
                      className="checkbox checkbox-xs sm:checkbox-sm checkbox-primary"
                      checked={agreeTerms}
                      onChange={(e) => setAgreeTerms(e.target.checked)}
                    />
                    <span className="text-[10px] sm:text-xs leading-tight">
                      I agree to the{' '}
                      <span className="text-primary hover:underline cursor-pointer">terms of service</span>{' '}
                      and{' '}
                      <span className="text-primary hover:underline cursor-pointer">privacy policy</span>
                    </span>
                  </label>
                </div>
              </div>

              {/* Submit Button */}
              <button
                className="btn btn-sm sm:btn-md btn-primary w-full mt-1 sm:mt-2"
                type="submit"
                disabled={!isFormValid || isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 sm:h-5 sm:w-5 animate-spin" />
                    <span className="text-sm">Creating account...</span>
                  </>
                ) : (
                  <span className="text-sm sm:text-base">Create Account</span>
                )}
              </button>

              {/* Login Link */}
              <div className="text-center mt-3 sm:mt-4">
                <p className="text-xs sm:text-sm">
                  Already have an account?{' '}
                  <Link to="/login" className="text-primary hover:underline">
                    Sign in
                  </Link>
                </p>
              </div>
            </div>
          </form>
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

export default Register;
