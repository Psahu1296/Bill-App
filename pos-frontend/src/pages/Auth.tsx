import React, { useEffect } from "react";
import Login from "../components/auth/Login";

const restaurant = "https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?q=80&w=1200&auto=format&fit=crop";
const logo = "/dhaba_logo.webp";

const Auth: React.FC = () => {
  useEffect(() => { document.title = "Dhaba POS | Sign in"; }, []);

  return (
    <div className="flex min-h-screen w-full bg-dhaba-bg">
      <div className="relative hidden w-1/2 overflow-hidden md:block">
        <img className="h-full w-full object-cover" src={restaurant} alt="" />
        <div className="absolute inset-0 bg-gradient-to-t from-dhaba-bg via-dhaba-bg/50 to-transparent" />
        <figure className="absolute bottom-12 left-10 right-10">
          <blockquote className="max-w-md text-lg leading-relaxed text-dhaba-text">
            "Serve customers the best food with love and they'll keep coming back."
          </blockquote>
          <figcaption className="mt-3 text-sm font-semibold text-dhaba-accent">— Dhaba Founder</figcaption>
        </figure>
      </div>

      <main className="flex min-h-screen flex-1 flex-col justify-center p-6">
        <div className="mx-auto w-full max-w-sm space-y-6">
          <div className="flex flex-col items-center gap-3">
            <img src={logo} alt="" className="h-16 w-16 object-contain" />
            <h1 className="font-display text-2xl font-bold text-dhaba-text">
              Dhaba <span className="text-dhaba-accent">POS</span>
            </h1>
          </div>
          <div className="surface rounded-2xl p-6">
            <Login />
          </div>
          <p className="text-center text-sm text-dhaba-muted">Ask the owner for an account.</p>
        </div>
      </main>
    </div>
  );
};

export default Auth;
