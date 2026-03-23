import React from 'react';
import {
  Linkedin,
  Github,
  Facebook,
  PhoneCall,
  Mail,
  Building2,
  ExternalLink
} from 'lucide-react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import authorAvatar from "@/assets/author-avatar.jpg";

interface AuthorSignatureProps {
  className?: string;
}

export const AuthorSignature: React.FC<AuthorSignatureProps> = ({ className }) => {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={cn(
            "group h-9 px-4 rounded-full bg-slate-50/50 dark:bg-zinc-900/40 border border-slate-200/50 dark:border-zinc-800/50 hover:border-purple-300 dark:hover:border-purple-700 hover:shadow-lg hover:shadow-purple-500/10 transition-all duration-300 backdrop-blur-sm",
            className
          )}
        >
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded-full border border-purple-200 dark:border-purple-800 overflow-hidden shadow-sm flex-shrink-0 group-hover:scale-110 transition-transform duration-300">
              <img src={authorAvatar} alt="Narindra" className="w-full h-full object-cover" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-500 dark:text-zinc-400 group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors">
              <span className="opacity-50"></span> Developed by
            </span>
            <div className="w-1.5 h-1.5 rounded-full bg-green-500 group-hover:shadow-[0_0_8px_rgba(34,197,94,0.6)] transition-all" />
          </div>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[320px] p-0 overflow-hidden border-none shadow-2xl rounded-2xl">
        <div className="bg-white dark:bg-zinc-950 p-6 space-y-4">
          <div className="flex gap-4 items-start">
            {/* Avatar */}
            <div className="relative">
              <div className="w-20 h-20 rounded-full border-2 border-purple-100 dark:border-purple-900/30 overflow-hidden bg-slate-100 flex-shrink-0">
                <img
                  src={authorAvatar}
                  alt="Narindra Rackoto"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="absolute -bottom-1 -right-1 bg-green-500 w-4 h-4 rounded-full border-2 border-white dark:border-zinc-950 shadow-sm" title="Online" />
            </div>

            {/* Main Info */}
            <div className="space-y-1">
              <h3 className="text-xl font-extrabold text-[#1e3a5f] dark:text-zinc-100 leading-tight">
                Narindra Rackoto
              </h3>
              <p className="text-sm font-semibold text-blue-600 dark:text-blue-400">
                Web Developer & AI Engineer
              </p>
            </div>
          </div>

          <div className="grid gap-2 text-sm pt-2 border-t border-slate-50 dark:border-zinc-900">
            <div className="flex items-center gap-3 text-slate-600 dark:text-zinc-400">
              <div className="w-8 h-8 rounded-lg bg-pink-50 dark:bg-pink-900/20 flex items-center justify-center flex-shrink-0">
                <PhoneCall className="w-4 h-4 text-pink-500" />
              </div>
              <span className="font-medium">+261 32 96 761 12</span>
            </div>

            <div className="flex items-center gap-3 text-slate-600 dark:text-zinc-400">
              <div className="w-8 h-8 rounded-lg bg-purple-50 dark:bg-purple-900/20 flex items-center justify-center flex-shrink-0">
                <Mail className="w-4 h-4 text-purple-500" />
              </div>
              <span className="font-medium">rackoto786@gmail.com</span>
            </div>

            <div className="flex items-center gap-3 text-slate-600 dark:text-zinc-400">
              <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center flex-shrink-0">
                <Building2 className="w-4 h-4 text-blue-500" />
              </div>
              <span className="font-medium">Madagascar</span>
            </div>
          </div>

          {/* Social Icons Row */}
          <div className="flex items-center gap-3 pt-4 border-t border-slate-50 dark:border-zinc-900">
            <a 
              href="https://www.linkedin.com/in/narindra-rackoto-98222a3a6/" 
              target="_blank" 
              rel="noopener noreferrer" 
              className="w-10 h-10 rounded-full bg-slate-50 dark:bg-zinc-900 flex items-center justify-center hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors group"
            >
              <Linkedin className="w-5 h-5 text-slate-400 group-hover:text-blue-600" />
            </a>
            <a 
              href="https://github.com/rackoto786" 
              target="_blank" 
              rel="noopener noreferrer" 
              className="w-10 h-10 rounded-full bg-slate-50 dark:bg-zinc-900 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-zinc-800 transition-colors group"
            >
              <Github className="w-5 h-5 text-slate-400 group-hover:text-black dark:group-hover:text-white" />
            </a>
            <a 
              href="https://www.facebook.com/narindra.tmy" 
              target="_blank" 
              rel="noopener noreferrer" 
              className="w-10 h-10 rounded-full bg-slate-50 dark:bg-zinc-900 flex items-center justify-center hover:bg-blue-50 dark:hover:bg-blue-900/10 transition-colors group"
            >
              <Facebook className="w-5 h-5 text-slate-400 group-hover:text-blue-500" />
            </a>

            <div className="ml-auto">
              <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full opacity-30 hover:opacity-100">
                <ExternalLink className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Footer Accent Decoration */}
        <div className="h-1.5 w-full bg-gradient-to-r from-purple-500 via-pink-500 to-blue-500" />
      </PopoverContent>
    </Popover>
  );
};
