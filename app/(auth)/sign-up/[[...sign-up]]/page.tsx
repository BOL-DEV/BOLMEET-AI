import { SignUp } from "@clerk/nextjs";
import { Video } from "lucide-react";

export default function SignUpPage() {
  return (
    <div className="min-h-screen bg-[#07070a] text-zinc-100 flex flex-col items-center justify-center p-4 relative font-sans">
      {/* Background radial highlight */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-indigo-500/10 rounded-full blur-[100px] pointer-events-none" />

      <div className="w-full max-w-md flex flex-col items-center mb-8 z-10 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 shadow-lg mb-4">
          <Video className="h-6 w-6 text-white" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-white mb-1">
          Create your BOLMEET AI account
        </h2>
        <p className="text-sm text-zinc-400">
          Get started with an automated AI-powered meeting workspace
        </p>
      </div>

      <div className="z-10 shadow-2xl rounded-2xl border border-zinc-900 bg-zinc-950/60 p-1.5 backdrop-blur-xl animate-in fade-in zoom-in-95 duration-200">
        <SignUp
          appearance={{
            elements: {
              card: "border-none bg-transparent shadow-none p-6",
              socialButtonsBlockButton: "border-zinc-800 bg-zinc-900/60 hover:bg-zinc-800 text-zinc-200",
              formButtonPrimary: "bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg",
              footerActionLink: "text-indigo-400 hover:text-indigo-300",
              dividerLine: "bg-zinc-850",
              dividerText: "text-zinc-500",
              formFieldLabel: "text-zinc-400 text-xs font-semibold uppercase tracking-wider",
              formFieldInput: "border-zinc-800 focus:border-indigo-500 bg-zinc-900/40 text-zinc-200",
            },
          }}
          signInUrl="/sign-in"
          fallbackRedirectUrl="/dashboard"
        />
      </div>
    </div>
  );
}
