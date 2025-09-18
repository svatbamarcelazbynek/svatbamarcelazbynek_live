import { cn } from "@/lib/utils";
import heartsGif from "@assets/hearts_1757535860282.gif";

interface LoadingSpinnerProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

export default function LoadingSpinner({ size = "md", className }: LoadingSpinnerProps) {
  const sizeClasses = {
    sm: "w-8 h-8",
    md: "w-12 h-12", 
    lg: "w-16 h-16"
  };

  return (
    <img 
      src={heartsGif} 
      alt="Loading..." 
      className={cn("object-contain", sizeClasses[size], className)} 
    />
  );
}