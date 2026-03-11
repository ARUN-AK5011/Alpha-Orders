import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { toast } from 'sonner@2.0.3';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../utils/firebase/config';
import { Coffee, Lock, Mail, Loader2, ArrowRight } from 'lucide-react';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLogin: () => void;
}

export function LoginModal({ isOpen, onClose, onLogin }: LoginModalProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      toast.error('Please enter your email and password');
      return;
    }
    setIsLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      onLogin();
      setEmail('');
      setPassword('');
      toast.success('Welcome back!');
    } catch (error: any) {
      const code = error?.code || '';
      if (code === 'auth/user-not-found' || code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        toast.error('Invalid email or password');
      } else if (code === 'auth/too-many-requests') {
        toast.error('Too many attempts. Please try again later.');
      } else {
        toast.error(error.message || 'Login failed');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={open => !open && onClose()}>
      <DialogContent className="sm:max-w-[380px] p-0 overflow-hidden border-stone-100">
        {/* Top accent bar */}
        <div className="h-1.5 bg-gradient-to-r from-orange-500 via-orange-400 to-amber-400" />

        <div className="p-6">
          <DialogHeader className="mb-6">
            <div className="flex items-center gap-3 mb-3">
              <div className="size-10 rounded-xl bg-gradient-to-br from-orange-500 to-orange-700 flex items-center justify-center shadow-md shadow-orange-200">
                <Coffee className="size-5 text-white" />
              </div>
              <DialogTitle className="text-stone-900">Staff Access</DialogTitle>
            </div>
            <DialogDescription className="text-stone-500 text-sm">
              Sign in with your credentials to access the Alpha Order dashboard.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Email */}
            <div className="space-y-1.5">
              <Label htmlFor="login-email" className="text-stone-600 text-sm flex items-center gap-1.5">
                <Mail className="size-3.5" /> Email
              </Label>
              <Input
                id="login-email"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="admin@alphaorder.com"
                onKeyDown={e => e.key === 'Enter' && handleLogin()}
                disabled={isLoading}
                className="bg-stone-50 border-stone-200 rounded-xl h-10"
              />
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <Label htmlFor="login-password" className="text-stone-600 text-sm flex items-center gap-1.5">
                <Lock className="size-3.5" /> Password
              </Label>
              <Input
                id="login-password"
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                onKeyDown={e => e.key === 'Enter' && handleLogin()}
                disabled={isLoading}
                className="bg-stone-50 border-stone-200 rounded-xl h-10"
              />
            </div>

            {/* Buttons */}
            <div className="flex gap-2 pt-2">
              <button
                onClick={onClose}
                disabled={isLoading}
                className="flex-1 py-2.5 rounded-xl border border-stone-200 text-stone-600 hover:bg-stone-50 transition-colors font-medium"
              >
                Cancel
              </button>
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={handleLogin}
                disabled={isLoading}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl font-medium transition-all ${
                  !isLoading
                    ? 'bg-orange-600 hover:bg-orange-700 text-white shadow-md shadow-orange-100'
                    : 'bg-orange-200 text-orange-400 cursor-not-allowed'
                }`}
              >
                {isLoading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <>
                    Login <ArrowRight className="size-4" />
                  </>
                )}
              </motion.button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
