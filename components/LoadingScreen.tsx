import React from 'react';
import { Loader2, Sparkles } from 'lucide-react';

interface LoadingScreenProps {
  message?: string;
}

const LoadingScreen: React.FC<LoadingScreenProps> = ({ message = "Generative AI is writing your article..." }) => {
  return (
    <div className="fixed inset-0 bg-white/90 backdrop-blur-sm z-50 flex flex-col items-center justify-center p-4">
      <div className="relative">
        <div className="absolute inset-0 bg-indigo-100 rounded-full animate-ping opacity-75"></div>
        <div className="relative bg-white p-4 rounded-full shadow-xl border border-indigo-100">
           <Sparkles className="w-10 h-10 text-indigo-600 animate-pulse" />
        </div>
      </div>
      <h3 className="mt-8 text-xl font-semibold text-slate-800 text-center animate-pulse">
        {message}
      </h3>
      <p className="mt-2 text-slate-500 text-sm text-center max-w-xs">
        Crafting tailored content, translations, and quizzes just for you.
      </p>
      <Loader2 className="w-6 h-6 text-indigo-400 animate-spin mt-6" />
    </div>
  );
};

export default LoadingScreen;